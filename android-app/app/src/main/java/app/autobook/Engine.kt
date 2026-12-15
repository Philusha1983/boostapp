package app.autobook

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * Runs the Chrome extension's own background code (background.js, plans.js,
 * fitbit.js, classtypes.js) in a WebView that nobody sees, at
 * https://app.boostapp.co.il/__autobook/engine/ (served from the APK, never from
 * BoostApp). Every screen and background job talks to it with the same
 * {cmd: ...} messages the extension's popup sends.
 *
 * Hidden BoostApp pages ("tabs") are more WebViews on the real site; content.js
 * runs in them as it does in Chrome.
 */
@SuppressLint("StaticFieldLeak", "SetJavaScriptEnabled")
object Engine {
    const val SITE = "https://app.boostapp.co.il"
    const val BASE = "$SITE/__autobook/"
    private const val TAG = "AutoBook"

    private val main = Handler(Looper.getMainLooper())
    private lateinit var app: Context
    private var web: WebView? = null
    @Volatile private var ready = false
    private val queue = ArrayList<() -> Unit>()
    private val callbacks = ConcurrentHashMap<String, (String) -> Unit>()
    private val seq = AtomicInteger(0)

    /** The visible screen's listener for engine storage writes (keys as a JSON array). */
    @Volatile var onStorageChanged: ((String) -> Unit)? = null

    /** Where hidden pages are attached while the app is on screen (helps pages that wait to be visible). */
    private var host: FrameLayout? = null

    fun init(ctx: Context) {
        if (!::app.isInitialized) app = ctx.applicationContext
    }

    fun attachHost(h: FrameLayout?) {
        main.post {
            host = h
            val all = listOfNotNull(web) + tabs.values.mapNotNull { it.web }
            all.forEach { v ->
                (v.parent as? ViewGroup)?.removeView(v)
                h?.addView(v, FrameLayout.LayoutParams(360.dp, 640.dp))
            }
        }
    }

    private val Int.dp: Int get() = (this * app.resources.displayMetrics.density).toInt()

    /** Start the engine page if it isn't running. Safe to call from any thread. */
    fun ensure(ctx: Context) {
        init(ctx)
        main.post {
            if (web != null) return@post
            ready = false
            val w = WebView(app)
            w.settings.javaScriptEnabled = true
            w.settings.domStorageEnabled = true
            CookieManager.getInstance().setAcceptCookie(true)
            w.addJavascriptInterface(Bridge(), "AutoBookEngine")
            w.webChromeClient = JsLogClient("engine")
            w.webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? =
                    Assets.serve(app, req.url.toString(), BASE)
            }
            host?.addView(w, FrameLayout.LayoutParams(1, 1))
            w.loadUrl(BASE + "engine/engine.html")
            web = w
        }
    }

    /** Restart the engine (after Import or Sign-out rewrote storage from outside). */
    fun reloadStorage() = whenReady { web?.evaluateJavascript("window.__abReloadStorage&&__abReloadStorage()", null) }

    private fun whenReady(f: () -> Unit) {
        main.post {
            if (ready && web != null) f() else synchronized(queue) { queue.add(f) }
            ensure(app)
        }
    }

    /** One {cmd} message from a screen or hidden page; [reply] gets the JSON answer on the main thread. */
    fun send(msgJson: String, senderJson: String = "{}", reply: (String) -> Unit) {
        val id = "m" + seq.incrementAndGet()
        callbacks[id] = { r -> main.post { reply(r) } }
        whenReady {
            web?.evaluateJavascript("__abDispatch(${q(id)},${q(msgJson)},${q(senderJson)})", null)
        }
    }

    /** Fire one alarm; [done] runs when every listener has finished. */
    fun fireAlarm(alarm: JSONObject, done: () -> Unit) {
        val id = "a" + seq.incrementAndGet()
        callbacks[id] = { _ -> main.post(done) }
        whenReady { web?.evaluateJavascript("__abFireAlarm(${q(id)},${q(alarm.toString())})", null) }
    }

    fun js(code: String) = whenReady { web?.evaluateJavascript(code, null) }

    private fun q(s: String): String = JSONObject.quote(s)

    // ---------------------------------------------------------------- hidden pages
    private class Tab(val id: Int) {
        var web: WebView? = null          // created on the main thread
        @Volatile var url: String = ""
        @Volatile var status: String = "loading"
        fun json(): JSONObject = JSONObject().put("id", id).put("url", url).put("status", status)
            .put("active", false).put("discarded", false).put("windowId", 1)
    }
    private val tabs = ConcurrentHashMap<Int, Tab>()
    private val tabSeq = AtomicInteger(100)
    private val contentScriptPages = Regex("^https://app\\.boostapp\\.co\\.il/(Home\\.php|indexnew\\.php).*")

    private fun createTab(url: String): Tab {
        val id = tabSeq.incrementAndGet()
        val t = Tab(id)
        t.url = url
        tabs[id] = t
        main.post { buildTab(t, url) }
        return t
    }

    private fun buildTab(t: Tab, url: String) {
        if (!tabs.containsKey(t.id)) return
        val w = WebView(app)
        t.web = w
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true)
        w.addJavascriptInterface(TabBridge(t.id), "__abTab")
        w.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView, u: String, favicon: android.graphics.Bitmap?) {
                t.url = u; t.status = "loading"
                tabEvent("updated", t.id, JSONObject().put("status", "loading").put("url", u))
            }
            override fun onPageFinished(view: WebView, u: String) {
                t.url = u; t.status = "complete"
                if (contentScriptPages.matches(u)) injectContentScript(view, t.id)
                tabEvent("updated", t.id, JSONObject().put("status", "complete").put("url", u))
            }
        }
        host?.addView(w, FrameLayout.LayoutParams(360.dp, 640.dp))
        w.alpha = 0.01f
        w.loadUrl(url)
    }

    private fun injectContentScript(view: WebView, tabId: Int) {
        val src = Assets.text(app, "ext/inject/content.js") ?: return
        // content.js sees a `chrome` that only knows runtime.sendMessage.
        val shim = """
            (function(){
              if (window.__abInjected) return; window.__abInjected = true;
              var seq = 0, cbs = {};
              window.__abTabReply = function(id, json){ var f = cbs[id]; delete cbs[id]; if (f) f(json ? JSON.parse(json) : null); };
              var chrome = { runtime: { sendMessage: function(msg, cb){
                return new Promise(function(res){
                  var id = 't' + (++seq);
                  cbs[id] = function(v){ if (cb) cb(v); res(v); };
                  __abTab.send(id, JSON.stringify(msg));
                });
              } } };
        """.trimIndent() + "\n" + src + "\n})();"
        view.evaluateJavascript(shim, null)
    }

    private fun tabEvent(kind: String, id: Int, info: JSONObject) {
        whenReady { web?.evaluateJavascript("__abTabEvent(${q(kind)},$id,${q(info.toString())})", null) }
    }

    private fun removeTab(id: Int) {
        val t = tabs.remove(id) ?: return
        main.post {
            t.web?.let { (it.parent as? ViewGroup)?.removeView(it); it.destroy() }
            tabEvent("removed", id, JSONObject())
        }
    }

    /** Messages a BoostApp page may send. Anything else from the site is ignored. */
    private val tabCommands = setOf("syncFromPage", "bodyCheckDue", "profileSex")

    private class TabBridge(val tabId: Int) {
        @JavascriptInterface
        fun send(cbId: String, msgJson: String) {
            val cmd = runCatching { JSONObject(msgJson).optString("cmd") }.getOrDefault("")
            val t = tabs[tabId] ?: return
            if (cmd !in tabCommands) return
            val sender = JSONObject().put("tab", t.json()).toString()
            send(msgJson, sender) { r -> t.web?.evaluateJavascript("window.__abTabReply&&__abTabReply(${q(cbId)},${q(r)})", null) }
        }

        @JavascriptInterface
        fun execResult(callId: String, json: String) {
            whenReady { web?.evaluateJavascript("__abResolve(${q(callId)},${q(json)})", null) }
        }
    }

    // ---------------------------------------------------------------- the engine's bridge
    private class Bridge {
        @JavascriptInterface fun ready() { main.post {
            ready = true
            val q = synchronized(queue) { ArrayList(queue).also { queue.clear() } }
            q.forEach { it() }
        } }

        @JavascriptInterface fun reply(id: String, json: String?) { callbacks.remove(id)?.invoke(json ?: "null") }

        @JavascriptInterface fun manifest(): String = Assets.text(app, "ext/manifest.json") ?: "{\"version\":\"0\"}"
        @JavascriptInterface fun appBuild(): Int = BuildConfig.BUILD_NUMBER
        @JavascriptInterface fun appChannel(): String = BuildConfig.CHANNEL

        @JavascriptInterface fun storageAll(): String = ExtStore.all(app)
        @JavascriptInterface fun storageSet(patch: String) = ExtStore.set(app, patch)
        @JavascriptInterface fun storageRemove(keys: String) = ExtStore.remove(app, keys)
        @JavascriptInterface fun storageClear() = ExtStore.clear(app)
        @JavascriptInterface fun storageChanged(keys: String) { val f = onStorageChanged ?: return; main.post { f(keys) } }

        @JavascriptInterface fun alarmCreate(name: String, whenMs: Double, periodMin: Double) =
            Alarms.create(app, name, whenMs.toLong(), periodMin)
        @JavascriptInterface fun alarmClear(name: String): Boolean = Alarms.clear(app, name)
        @JavascriptInterface fun alarmClearAll(): Boolean = Alarms.clearAll(app)
        @JavascriptInterface fun alarmsAll(): String = Alarms.all(app).toString()

        @JavascriptInterface fun tabCreate(url: String, active: Boolean): String {
            if (active) {
                // A page you should see: BoostApp sign-in goes to the app's own
                // sign-in screen, anything else to the browser.
                main.post { Links.open(app, url) }
                return JSONObject().put("id", -1).put("url", url).put("status", "complete").toString()
            }
            return createTab(url).json().toString()
        }
        @JavascriptInterface fun tabGet(id: Int): String? = tabs[id]?.json()?.toString()
        @JavascriptInterface fun tabsAll(): String = JSONArray(tabs.values.map { it.json() }).toString()
        @JavascriptInterface fun tabRemove(id: Int) = removeTab(id)
        @JavascriptInterface fun tabNavigate(id: Int, url: String) { val t = tabs[id] ?: return; main.post { t.web?.loadUrl(url) } }
        @JavascriptInterface fun tabExec(id: Int, callId: String, funcSrc: String, argsJson: String) {
            val t = tabs[id]
            if (t == null) {
                whenReady { web?.evaluateJavascript("__abResolve(${q(callId)},${q("{\"error\":{\"message\":\"No tab with id: $id\"}}")})", null) }
                return
            }
            val code = """
                (async function(){
                  try { var r = await ($funcSrc).apply(null, $argsJson);
                        __abTab.execResult(${q(callId)}, JSON.stringify({result: r === undefined ? null : r})); }
                  catch (e) { __abTab.execResult(${q(callId)}, JSON.stringify({error: {message: String(e && e.message || e)}})); }
                })();
            """.trimIndent()
            main.post { t.web?.evaluateJavascript(code, null) }
        }

        @JavascriptInterface fun notify(id: String, title: String, message: String): String =
            Notifier.show(app, id, title, message)
        @JavascriptInterface fun notifyClear(id: String) = Notifier.clear(app, id)
        @JavascriptInterface fun notifyLive(json: String) = LiveCard.show(app, json)
        @JavascriptInterface fun notifyLiveClear() = LiveCard.clear(app)
        @JavascriptInterface fun notifyReview(id: String, title: String, message: String, key: String, actionsJson: String): String =
            Notifier.showReview(app, id, title, message, key, actionsJson)

        @JavascriptInterface fun cookieGet(url: String, name: String): String? {
            val all = CookieManager.getInstance().getCookie(url) ?: return null
            return all.split(";").map { it.trim() }.firstOrNull { it.startsWith("$name=") }?.substringAfter("=")
        }

        /**
         * Sign out: expire every BoostApp cookie in the app's WebViews, so the next
         * Sign in shows BoostApp's phone + SMS code page again instead of quietly
         * reusing the old session. Other sites' cookies are left alone.
         */
        @JavascriptInterface fun cookiesClearBoostApp(): Int {
            val cm = CookieManager.getInstance()
            val names = (cm.getCookie(SITE) ?: "").split(";").map { it.trim().substringBefore("=") }.filter { it.isNotEmpty() }.distinct()
            for (n in names) for (dom in listOf("", "; Domain=app.boostapp.co.il", "; Domain=.boostapp.co.il"))
                cm.setCookie(SITE, "$n=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/$dom")
            cm.flush()
            return names.size - ((cm.getCookie(SITE) ?: "").split(";").count { it.isNotBlank() })
        }

        @JavascriptInterface fun oauthRedirect(): String = OAuthLoopback.REDIRECT
        @JavascriptInterface fun authFlow(id: String, url: String, interactive: Boolean) {
            OAuthLoopback.start(app, url) { result ->
                whenReady { web?.evaluateJavascript("__abResolve(${q(id)},${q(result.toString())})", null) }
            }
        }

        @JavascriptInterface fun log(s: String) { Log.i(TAG, s) }
    }
}
