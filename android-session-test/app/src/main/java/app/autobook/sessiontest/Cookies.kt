package app.autobook.sessiontest

import android.content.Context
import android.webkit.CookieManager
import org.json.JSONObject
import java.security.MessageDigest

/**
 * One cookie owner: the WebView's CookieManager. Native requests read their Cookie header
 * from it and write every Set-Cookie straight back, so the sign-in page, the rescue WebView
 * and the hourly requests always share a single copy.
 */
object Cookies {
    const val SITE = "https://app.boostapp.co.il"

    fun header(): String? = CookieManager.getInstance().getCookie(SITE)

    fun absorb(setCookies: List<String>) {
        if (setCookies.isEmpty()) return
        val cm = CookieManager.getInstance()
        setCookies.forEach { cm.setCookie(SITE, it) }
        cm.flush()
    }

    /** "name (expires …; max-age …)" for each Set-Cookie header. Never includes the value. */
    fun describeSetCookies(setCookies: List<String>): String = setCookies.joinToString(" | ") { h ->
        val parts = h.split(";").map { it.trim() }
        val name = parts.firstOrNull()?.substringBefore("=").orEmpty()
        val attrs = parts.drop(1).filter {
            it.startsWith("expires", true) || it.startsWith("max-age", true)
        }
        if (attrs.isEmpty()) "$name (browser session)" else "$name (${attrs.joinToString("; ")})"
    }

    fun clearAll() {
        val cm = CookieManager.getInstance()
        cm.removeAllCookies(null)
        cm.flush()
    }

    /** name -> first 8 hex chars of SHA-256(value). Values themselves are never stored or logged. */
    fun fingerprints(): Map<String, String> {
        val h = header() ?: return emptyMap()
        return h.split(";").mapNotNull { part ->
            val i = part.indexOf('=')
            if (i <= 0) null else part.substring(0, i).trim() to fp(part.substring(i + 1).trim())
        }.toMap()
    }

    private fun fp(v: String): String {
        val d = MessageDigest.getInstance("SHA-256").digest(v.toByteArray())
        return d.take(4).joinToString("") { "%02x".format(it) }
    }

    /** Compares with the last saved fingerprints, saves the new ones, returns changed/added/removed names. */
    fun diffAndSave(ctx: Context): JSONObject {
        val store = Store(ctx)
        val old = runCatching { JSONObject(store.cookieFingerprints) }.getOrDefault(JSONObject())
        val now = fingerprints()
        val changed = mutableListOf<String>()
        val added = mutableListOf<String>()
        now.forEach { (k, v) ->
            if (!old.has(k)) added += k else if (old.optString(k) != v) changed += k
        }
        val removed = old.keys().asSequence().filter { it !in now.keys }.toList()
        store.cookieFingerprints = JSONObject(now as Map<*, *>).toString()
        return JSONObject()
            .put("names", now.keys.sorted().joinToString(","))
            .put("changed", changed.joinToString(","))
            .put("added", added.joinToString(","))
            .put("removed", removed.joinToString(","))
    }
}
