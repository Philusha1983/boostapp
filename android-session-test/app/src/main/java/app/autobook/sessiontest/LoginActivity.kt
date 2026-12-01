package app.autobook.sessiontest

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.Toast
import org.json.JSONObject

/**
 * BoostApp's real sign-in page (indexnew.php, the studio-agnostic landing) in a WebView.
 * Sign-in is detected exactly like the extension's content.js: #clientHeaderId with data-id.
 */
class LoginActivity : Activity() {
    private lateinit var web: WebView
    private val main = Handler(Looper.getMainLooper())
    private var finished = false

    private val detectJs = """
        (function(){
          var h=document.getElementById('clientHeaderId');
          if(!h||!h.dataset||!h.dataset.id) return null;
          var g=null; try{ g=new URLSearchParams(location.search).get('GetUrl'); }catch(e){}
          var lg=null; try{ var a=document.querySelector('a[href*="GetUrl="]'); if(a) lg=new URL(a.href,location.origin).searchParams.get('GetUrl'); }catch(e){}
          return JSON.stringify({id:h.dataset.id, company:h.dataset.companynum||h.dataset.companyNum||'', getUrl:g||'', linkGetUrl:lg||''});
        })()
    """.trimIndent()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = Ui.column(this).apply { fitsSystemWindows = true }
        val banner = Ui.text(this,
            "Sign in as you normally do. The app saves your sign-in as soon as it sees your BoostApp home page.",
            13f, Color.parseColor("#0B5E46")).apply {
            setBackgroundColor(Color.parseColor("#E3F6EF"))
            val p = Ui.dp(this@LoginActivity, 12); setPadding(p, p, p, p)
        }
        root.addView(banner)
        web = WebView(this)
        root.addView(web, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) { check() }
        }
        web.loadUrl(Cookies.SITE + "/indexnew.php")
        main.postDelayed(poller, 2000)
    }

    // The page renders the header after its own scripts run, so look every 2 s as well.
    private val poller = object : Runnable {
        override fun run() {
            if (finished) return
            check()
            main.postDelayed(this, 2000)
        }
    }

    private fun check() {
        if (finished) return
        web.evaluateJavascript(detectJs) { raw ->
            if (finished || raw == null || raw == "null") return@evaluateJavascript
            // evaluateJavascript returns the string JSON-encoded once more.
            val obj = runCatching { JSONObject(JSONObject("{\"v\":$raw}").getString("v")) }.getOrNull()
                ?: return@evaluateJavascript
            onSignedIn(obj)
        }
    }

    private fun onSignedIn(o: JSONObject) {
        finished = true
        main.removeCallbacks(poller)
        CookieManager.getInstance().flush()
        val store = Store(this)
        val pageUrlToken = web.url?.let { runCatching { Uri.parse(it).getQueryParameter("GetUrl") }.getOrNull() }
        val token = listOf(o.optString("getUrl"), pageUrlToken ?: "", o.optString("linkGetUrl"))
            .firstOrNull { it.isNotBlank() } ?: store.getUrl
        store.clientId = o.optString("id")
        store.companyNum = o.optString("company")
        store.getUrl = token
        store.signedInAt = System.currentTimeMillis()
        store.signedOutAt = 0
        store.lastSignedIn = 1
        val cookies = Cookies.diffAndSave(this)
        RunLog.append(this, JSONObject().put("kind", "signin")
            .put("clientId", store.clientId).put("companyNum", store.companyNum)
            .put("hasGetUrl", token.isNotBlank()).put("cookies", cookies)
            .put("device", PhoneState.device()))
        if (!store.started) Scheduler.start(this)
        val count = cookies.optString("names").split(",").count { it.isNotBlank() }
        Toast.makeText(this,
            "Signed in as client ${store.clientId}. Saved $count cookies. First check at ${Ui.clock(Store(this).nextScheduledAt)}.",
            Toast.LENGTH_LONG).show()
        finish()
    }

    override fun onDestroy() {
        finished = true
        main.removeCallbacks(poller)
        web.destroy()
        super.onDestroy()
    }
}
