package app.autobook.sessiontest

import android.content.Context
import android.webkit.WebSettings
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate

/**
 * Native HTTP calls to BoostApp, the same three the extension relies on.
 * Redirects are never followed, so a sign-out shows up as a redirect to indexnew.php
 * instead of a quiet 200 (KB 07 I-2). Every Set-Cookie is written back at once.
 */
class BoostClient(private val ctx: Context) {

    data class Reply(
        val code: Int,
        val ms: Long,
        val location: String?,
        val setCookies: List<String>,
        val body: String,
        val error: String? = null
    ) {
        fun summary(): JSONObject = JSONObject()
            .put("code", code).put("ms", ms)
            .put("location", location ?: JSONObject.NULL)
            .put("setCookie", setCookies.size)
            .put("setCookieNames", Cookies.describeSetCookies(setCookies))
            .put("bytes", body.length)
            .put("error", error ?: JSONObject.NULL)
    }

    private val userAgent: String by lazy {
        runCatching { WebSettings.getDefaultUserAgent(ctx) }.getOrDefault("Mozilla/5.0 (Linux; Android)")
    }

    private fun request(method: String, path: String, json: JSONObject? = null, referer: String? = null): Reply {
        val started = System.currentTimeMillis()
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(Cookies.SITE + path).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                instanceFollowRedirects = false
                connectTimeout = 15_000
                readTimeout = 20_000
                useCaches = false
                setRequestProperty("User-Agent", userAgent)
                setRequestProperty("Accept-Language", "he-IL,he;q=0.9,en;q=0.8")
                setRequestProperty("Referer", referer ?: (Cookies.SITE + "/Home.php"))
                Cookies.header()?.let { setRequestProperty("Cookie", it) }
                if (json != null) {
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Accept", "application/json, text/plain, */*")
                    setRequestProperty("Origin", Cookies.SITE)
                } else {
                    setRequestProperty("Accept", "text/html,application/xhtml+xml,*/*;q=0.8")
                }
            }
            if (json != null) conn.outputStream.use { it.write(json.toString().toByteArray()) }
            val code = conn.responseCode
            val setCookies = conn.headerFields.entries
                .filter { it.key != null && it.key.equals("Set-Cookie", ignoreCase = true) }
                .flatMap { it.value }
            Cookies.absorb(setCookies)
            val stream = if (code >= 400) conn.errorStream else conn.inputStream
            val body = stream?.bufferedReader()?.use { r ->
                val buf = CharArray(8192); val sb = StringBuilder()
                while (sb.length < 400_000) { val n = r.read(buf); if (n < 0) break; sb.append(buf, 0, n) }
                sb.toString()
            } ?: ""
            Reply(code, System.currentTimeMillis() - started, conn.getHeaderField("Location"), setCookies, body)
        } catch (e: Exception) {
            Reply(-1, System.currentTimeMillis() - started, null, emptyList(), "", e.javaClass.simpleName + ": " + (e.message ?: ""))
        } finally {
            conn?.disconnect()
        }
    }

    /** The extension's schedule call. Works signed out too, so it only proves the server is reachable. */
    fun calendar(getUrl: String): Pair<Reply, Int?> {
        val today = LocalDate.now()
        val body = JSONObject()
            .put("getUrl", getUrl)
            .put("action", "getClassesData")
            .put("start_date", today.toString())
            .put("end_date", today.plusDays(6).toString())
            .put("sessionRequire", false)
            .put("eventIds", JSONArray())
        val r = request("POST", "/controllerAction/OrderClasses.php", body, Cookies.SITE + "/lessons.php?GetUrl=" + getUrl)
        val count = runCatching { JSONObject(r.body).getJSONObject("data").getJSONArray("classes").length() }.getOrNull()
        return r to count
    }

    enum class Auth { IN, OUT, UNCLEAR }

    /** Harmless facts about an HTML page: its title and which sign-in markers it contains. No page text. */
    fun pageHints(body: String): JSONObject {
        val title = Regex("<title[^>]*>(.*?)</title>", setOf(RegexOption.IGNORE_CASE, RegexOption.DOT_MATCHES_ALL))
            .find(body)?.groupValues?.get(1)?.trim()?.take(80)
        return JSONObject()
            .put("title", title ?: JSONObject.NULL)
            .put("clientHeaderId", body.contains("clientHeaderId"))
            .put("contentBoxed", body.contains("content-boxed"))
            .put("mentionsIndexnew", body.contains("indexnew", true))
            .put("jsRedirect", Regex("location\\.(href|replace)|http-equiv=.refresh", RegexOption.IGNORE_CASE).containsMatchIn(body))
            .put("passwordOrPhoneForm", Regex("type=.(password|tel).", RegexOption.IGNORE_CASE).containsMatchIn(body))
    }

    /** ClassHistory.php: 200 with #clientHeaderId = signed in, redirect to indexnew.php = signed out. */
    fun historyProbe(getUrl: String = ""): Pair<Reply, Auth> {
        // Same URL form as the extension's history fetch (ClassHistory.php?NextMonth=…&GetDay=…&GetUrl=…).
        val ym = LocalDate.now().toString().substring(0, 7)
        val q = if (getUrl.isNotEmpty()) "?NextMonth=$ym&GetDay=$ym-01&GetUrl=$getUrl" else ""
        val r = request("GET", "/ClassHistory.php$q")
        val auth = when {
            r.code in 300..399 && r.location != null &&
                (r.location.contains("indexnew", true) || r.location.contains("login", true)) -> Auth.OUT
            r.code == 200 && r.body.contains("clientHeaderId") -> Auth.IN
            else -> Auth.UNCLEAR
        }
        return r to auth
    }

    /** The signed-in JSON API a booking would use. Returns the monthly lessons left when it answers. */
    fun clientActivities(companyNum: String, clientId: String): Triple<Reply, Boolean, Int?> {
        val body = JSONObject()
            .put("action", "getClientActivitiesForHomePage")
            .put("companyNum", companyNum.toLongOrNull() ?: 0)
            .put("clientId", clientId.toLongOrNull() ?: 0)
            .put("getAllSubscriptions", true)
        val r = request("POST", "/controllerAction/ClientActivity.php", body)
        val parsed = runCatching { JSONObject(r.body) }.getOrNull()
        val data = parsed?.optJSONArray("data")
        val ok = r.code == 200 && data != null
        var remaining: Int? = null
        if (data != null) for (i in 0 until data.length()) {
            val m = data.optJSONObject(i)?.optJSONObject("limits")?.optJSONObject("monthly") ?: continue
            if (m.has("remaining")) remaining = maxOf(remaining ?: Int.MIN_VALUE, m.optInt("remaining"))
        }
        return Triple(r, ok, remaining)
    }
}
