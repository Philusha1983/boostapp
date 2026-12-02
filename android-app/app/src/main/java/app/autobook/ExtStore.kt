package app.autobook

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * The extension's chrome.storage.local, as one JSON file in the app's private
 * storage. Same keys and shapes (bsab_*), so the extension's Export file
 * imports here unchanged and the other way round.
 */
object ExtStore {
    private const val FILE = "ext-storage.json"
    private var cache: JSONObject? = null
    private val lock = Any()

    private fun load(ctx: Context): JSONObject {
        cache?.let { return it }
        val f = File(ctx.filesDir, FILE)
        val o = runCatching { JSONObject(f.readText()) }.getOrNull() ?: JSONObject()
        cache = o
        return o
    }

    private fun save(ctx: Context, o: JSONObject) {
        val f = File(ctx.filesDir, FILE)
        val tmp = File(ctx.filesDir, "$FILE.tmp")
        tmp.writeText(o.toString())
        if (!tmp.renameTo(f)) { f.writeText(o.toString()); tmp.delete() }
    }

    fun all(ctx: Context): String = synchronized(lock) { load(ctx).toString() }

    fun get(ctx: Context, key: String): Any? = synchronized(lock) { load(ctx).opt(key) }

    fun set(ctx: Context, patchJson: String) = synchronized(lock) {
        val o = load(ctx)
        val p = JSONObject(patchJson)
        p.keys().forEach { k -> o.put(k, p.get(k)) }
        save(ctx, o)
    }

    fun remove(ctx: Context, keysJson: String) = synchronized(lock) {
        val o = load(ctx)
        val a = JSONArray(keysJson)
        for (i in 0 until a.length()) o.remove(a.getString(i))
        save(ctx, o)
    }

    fun clear(ctx: Context) = synchronized(lock) { cache = JSONObject(); save(ctx, cache!!) }
}
