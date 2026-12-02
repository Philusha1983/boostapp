package app.autobook

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import org.json.JSONObject

/**
 * BoostApp's real sign-in page (indexnew.php, the studio-agnostic landing) in a
 * WebView, unchanged. Sign-in is detected the way the extension's content.js
 * does it: #clientHeaderId with data-id. The session cookie stays in Android's
 * WebView cookie store on this phone.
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
          var n=h.querySelector('span')||document.querySelector('.userNameBox span');
          var p=document.querySelector('.imgBox img[alt="user"]')||document.querySelector('.iconsCon .imgBox img');
          return JSON.stringify({id:h.dataset.id, company:h.dataset.companynum||h.dataset.companyNum||'', getUrl:g||'',
            linkGetUrl:lg||'', name:n?n.textContent.trim():'', photo:p?p.src:''});
        })()
    """.trimIndent()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val dp = resources.displayMetrics.density
        val dark = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
            android.content.res.Configuration.UI_MODE_NIGHT_YES
        val bg = if (dark) Color.parseColor("#12201b") else Color.WHITE
        val fg = if (dark) Color.parseColor("#e6efe9") else Color.parseColor("#1f2a17")

        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; fitsSystemWindows = true; setBackgroundColor(bg) }
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setPadding((4 * dp).toInt(), 0, (12 * dp).toInt(), 0)
        }
        val close = ImageButton(this).apply {
            setImageResource(R.drawable.ic_close); background = null
            contentDescription = intent.getStringExtra("closeLabel") ?: "Close"
            setColorFilter(fg)
            setOnClickListener { finish() }
        }
        bar.addView(close, LinearLayout.LayoutParams((48 * dp).toInt(), (48 * dp).toInt()))
        val lock = TextView(this).apply { text = "🔒  app.boostapp.co.il"; textSize = 14f; setTextColor(fg) }
        bar.addView(lock, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        val spin = ProgressBar(this).apply { isIndeterminate = true }
        bar.addView(spin, LinearLayout.LayoutParams((22 * dp).toInt(), (22 * dp).toInt()))
        root.addView(bar)

        val banner = TextView(this).apply {
            text = intent.getStringExtra("banner")
                ?: "This is BoostApp's own sign-in page. Auto-Book keeps your sign-in on this phone only."
            textSize = 13f
            setTextColor(if (dark) Color.parseColor("#f3dca0") else Color.parseColor("#4d3a00"))
            setBackgroundColor(if (dark) Color.parseColor("#3a2f10") else Color.parseColor("#fff6e6"))
            val p = (12 * dp).toInt(); setPadding((16 * dp).toInt(), p, (16 * dp).toInt(), p)
            typeface = Typeface.DEFAULT
        }
        root.addView(banner)

        web = WebView(this)
        root.addView(web, LinearLayout.LayoutParams(-1, 0, 1f))
        setContentView(root)
        if (intent.getStringExtra("dir") == "rtl") root.layoutDirection = View.LAYOUT_DIRECTION_RTL

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true)
        web.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: android.graphics.Bitmap?) { spin.visibility = View.VISIBLE }
            override fun onPageFinished(view: WebView?, url: String?) { spin.visibility = View.INVISIBLE; check() }
        }
        web.loadUrl(Engine.SITE + "/indexnew.php")
        main.postDelayed(poller, 2000)
    }

    // BoostApp renders its header after its own scripts run, so look every 2 s too.
    private val poller = object : Runnable {
        override fun run() { if (finished) return; check(); main.postDelayed(this, 2000) }
    }

    private fun check() {
        if (finished) return
        web.evaluateJavascript(detectJs) { raw ->
            if (finished || raw == null || raw == "null") return@evaluateJavascript
            val obj = runCatching { JSONObject(JSONObject("{\"v\":$raw}").getString("v")) }.getOrNull()
                ?: return@evaluateJavascript
            onSignedIn(obj)
        }
    }

    private fun onSignedIn(o: JSONObject) {
        finished = true
        main.removeCallbacks(poller)
        CookieManager.getInstance().flush()
        val pageToken = web.url?.let { runCatching { Uri.parse(it).getQueryParameter("GetUrl") }.getOrNull() } ?: ""
        val token = listOf(o.optString("getUrl"), pageToken, o.optString("linkGetUrl")).firstOrNull { it.isNotBlank() } ?: ""
        val msg = JSONObject().put("cmd", "signedIn")
            .put("clientId", o.optString("id")).put("companyNum", o.optString("company"))
            .put("getUrl", token).put("name", o.optString("name")).put("photo", o.optString("photo"))
        Engine.ensure(this)
        Engine.send(msg.toString()) { _ ->
            getSharedPreferences("app", 0).edit().putLong("signedInAt", System.currentTimeMillis()).apply()
            setResult(RESULT_OK)
            finish()
        }
    }

    override fun onDestroy() {
        finished = true
        main.removeCallbacks(poller)
        web.destroy()
        super.onDestroy()
    }
}
