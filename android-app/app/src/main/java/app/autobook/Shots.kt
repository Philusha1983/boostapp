package app.autobook

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File

/**
 * Screenshots for Settings › Help › Send feedback (signed 8 Dec 2026).
 * Picked with Android's photo picker (no storage permission), shrunk to a
 * 1600 px JPEG in the app's cache, then posted to Forminit (free plan: files
 * up to 25 MB per submission; the developer's address stays hidden behind the
 * form ID). Web3Forms' free plan sends text only. Chosen by Philip 9 Dec 2026
 * after FormSubmit stayed unreachable.
 * Framework only (HttpURLConnection, ImageDecoder).
 */
object Shots {
    const val MAX_SIDE = 1600
    private const val THUMB_SIDE = 240
    private fun dir(c: Context) = File(c.cacheDir, "shots").apply { mkdirs() }

    fun pickIntent(max: Int): Intent {
        val photoPicker = Build.VERSION.SDK_INT >= 33 ||
            (Build.VERSION.SDK_INT >= 30 && android.os.ext.SdkExtensions.getExtensionVersion(Build.VERSION_CODES.R) >= 2)
        return if (photoPicker) {
            Intent(MediaStore.ACTION_PICK_IMAGES).setType("image/*").apply {
                if (max > 1) putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, minOf(max, MediaStore.getPickImagesMaxLimit()))
            }
        } else {
            Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
                .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, max > 1)
        }
    }

    /** Result of [pickIntent] → JSON array of {id, thumb}, or null when nothing could be read. */
    fun fromResult(c: Context, data: Intent?, max: Int): String? {
        val uris = mutableListOf<Uri>()
        data?.clipData?.let { cd -> for (i in 0 until cd.itemCount) uris.add(cd.getItemAt(i).uri) }
        if (uris.isEmpty()) data?.data?.let { uris.add(it) }
        if (uris.isEmpty()) return "[]"
        val out = JSONArray()
        for (u in uris.take(max)) {
            val bmp = runCatching { decode(c, u) }.getOrNull() ?: continue
            val id = "shot-${System.currentTimeMillis()}-${out.length()}.jpg"
            runCatching {
                File(dir(c), id).outputStream().use { bmp.compress(Bitmap.CompressFormat.JPEG, 82, it) }
                val thumb = scale(bmp, THUMB_SIDE)
                val bo = ByteArrayOutputStream(); thumb.compress(Bitmap.CompressFormat.JPEG, 70, bo)
                out.put(JSONObject().put("id", id)
                    .put("thumb", "data:image/jpeg;base64," + Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP)))
            }
        }
        return if (out.length() == 0) null else out.toString()
    }

    private fun decode(c: Context, u: Uri): Bitmap {
        val full = if (Build.VERSION.SDK_INT >= 28) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(c.contentResolver, u)) { dec, info, _ ->
                val w = info.size.width; val h = info.size.height; val m = maxOf(w, h)
                if (m > MAX_SIDE) dec.setTargetSize(w * MAX_SIDE / m, h * MAX_SIDE / m)
                dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            }
        } else {
            val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            c.contentResolver.openInputStream(u)!!.use { BitmapFactory.decodeStream(it, null, o) }
            var s = 1; while (maxOf(o.outWidth, o.outHeight) / (s * 2) >= MAX_SIDE) s *= 2
            c.contentResolver.openInputStream(u)!!.use { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = s }) }!!
        }
        return scale(full, MAX_SIDE)
    }

    private fun scale(b: Bitmap, side: Int): Bitmap {
        val m = maxOf(b.width, b.height); if (m <= side) return b
        return Bitmap.createScaledBitmap(b, b.width * side / m, b.height * side / m, true)
    }

    /**
     * Posts a report with screenshots to Forminit (https://forminit.com/f/<formId>)
     * as multipart form data; [fileField] is the repeated file block name, e.g.
     * "fi-file-screenshots[]". Blocking: call off the UI thread.
     */
    fun post(c: Context, endpoint: String, fieldsJson: String, fileField: String, idsJson: String): Boolean = runCatching {
        if (!endpoint.startsWith("https://forminit.com/f/")) return false
        val fields = JSONObject(fieldsJson)
        val ids = JSONArray(idsJson)
        val boundary = "----autobook" + System.nanoTime()
        val con = (java.net.URL(endpoint).openConnection() as java.net.HttpURLConnection).apply {
            requestMethod = "POST"; doOutput = true; connectTimeout = 20000; readTimeout = 60000
            setRequestProperty("Content-Type", "multipart/form-data; boundary=$boundary")
            setRequestProperty("Accept", "application/json")
        }
        con.outputStream.buffered().use { o ->
            fun w(t: String) = o.write(t.toByteArray(Charsets.UTF_8))
            for (k in fields.keys()) {
                w("--$boundary\r\nContent-Disposition: form-data; name=\"$k\"\r\n\r\n${fields.optString(k)}\r\n")
            }
            var n = 0
            for (i in 0 until ids.length()) {
                val id = ids.optString(i)
                val f = File(dir(c), id)
                if (!id.matches(Regex("shot-[0-9-]+\\.jpg")) || !f.exists()) continue
                n++
                w("--$boundary\r\nContent-Disposition: form-data; name=\"$fileField\"; filename=\"screenshot-$n.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n")
                f.inputStream().use { it.copyTo(o) }
                w("\r\n")
            }
            w("--$boundary--\r\n")
        }
        val code = con.responseCode
        val body = (if (code in 200..299) con.inputStream else con.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
        con.disconnect()
        code in 200..299 && JSONObject(body).optBoolean("success", false)
    }.getOrDefault(false)

    fun clear(c: Context) { dir(c).listFiles()?.forEach { it.delete() } }
}
