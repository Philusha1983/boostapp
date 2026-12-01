package app.autobook.sessiontest

import android.content.Context
import org.json.JSONObject
import java.io.File

/**
 * Append-only log, one JSON object per line, in app-private storage.
 * Never holds cookie values, phone numbers or codes.
 */
object RunLog {
    private const val FILE = "log.jsonl"
    private val lock = Any()

    private fun file(ctx: Context) = File(ctx.applicationContext.filesDir, FILE)

    fun append(ctx: Context, e: JSONObject) {
        if (!e.has("at")) e.put("at", System.currentTimeMillis())
        e.put("v", BuildConfigShim.versionName(ctx))
        synchronized(lock) { file(ctx).appendText(e.toString() + "\n") }
    }

    fun readAll(ctx: Context): List<JSONObject> = synchronized(lock) {
        val f = file(ctx)
        if (!f.exists()) return emptyList()
        f.readLines().mapNotNull { line -> runCatching { JSONObject(line) }.getOrNull() }
    }

    fun exportFile(ctx: Context): File = synchronized(lock) {
        val dir = File(ctx.cacheDir, "export").apply { mkdirs() }
        val out = File(dir, "session-test-log.jsonl")
        val src = file(ctx)
        if (src.exists()) src.copyTo(out, overwrite = true) else out.writeText("")
        out
    }
}

/** Version name without relying on generated BuildConfig. */
object BuildConfigShim {
    @Volatile private var cached: String? = null
    fun versionName(ctx: Context): String = cached ?: runCatching {
        ctx.packageManager.getPackageInfo(ctx.packageName, 0).versionName ?: "?"
    }.getOrDefault("?").also { cached = it }
}
