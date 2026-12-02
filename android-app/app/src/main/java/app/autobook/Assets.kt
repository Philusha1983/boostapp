package app.autobook

import android.content.Context
import android.webkit.WebResourceResponse
import java.io.ByteArrayInputStream

/** Serves files packed in the APK to the app's WebViews under a fixed URL prefix. */
object Assets {
    private val types = mapOf(
        "html" to "text/html", "js" to "text/javascript", "css" to "text/css", "json" to "application/json",
        "png" to "image/png", "svg" to "image/svg+xml", "webp" to "image/webp", "woff2" to "font/woff2"
    )

    /** [url] under [base] maps to the same path inside assets/. Anything else returns null (normal network). */
    fun serve(ctx: Context, url: String, base: String): WebResourceResponse? {
        if (!url.startsWith(base)) return null
        val path = url.removePrefix(base).substringBefore('?').substringBefore('#')
        if (path.contains("..")) return notFound()
        val ext = path.substringAfterLast('.', "").lowercase()
        val mime = types[ext] ?: "application/octet-stream"
        return try {
            val stream = ctx.assets.open(path)
            WebResourceResponse(mime, if (mime.startsWith("text") || ext == "json") "utf-8" else null, stream).apply {
                responseHeaders = mapOf("Cache-Control" to "no-cache", "Access-Control-Allow-Origin" to "*")
            }
        } catch (e: Exception) { notFound() }
    }

    private fun notFound() = WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(),
        ByteArrayInputStream(ByteArray(0)))

    fun text(ctx: Context, path: String): String? =
        runCatching { ctx.assets.open(path).bufferedReader().use { it.readText() } }.getOrNull()
}
