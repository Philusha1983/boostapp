package app.autobook

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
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
import android.widget.Toast
import com.google.android.gms.auth.api.phone.SmsRetriever
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.android.gms.common.api.Status
import org.json.JSONObject

/**
 * BoostApp's real sign-in page (indexnew.php, the studio-agnostic landing) in a
 * WebView, unchanged. Sign-in is detected the way the extension's content.js
 * does it: #clientHeaderId with data-id. The session cookie stays in Android's
 * WebView cookie store on this phone.
 *
 * The SMS code: while this screen is open, Android's SMS User Consent listens
 * for the next text with a code in it and asks "Allow Auto-Book to read this
 * message?" for that one message. On Allow the code goes into BoostApp's code
 * box (see SmsCode). No SMS permission; a declined prompt just means typing it.
 */
class LoginActivity : Activity() {
    private lateinit var web: WebView
    private val main = Handler(Looper.getMainLooper())
    private var finished = false
    private var smsReceiver: BroadcastReceiver? = null
    private var smsStarts = 0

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
        listenForSmsCode()
    }

    // ------------------------------------------------------------ SMS code (User Consent)
    private fun listenForSmsCode() {
        val r = object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                if (i.action != SmsRetriever.SMS_RETRIEVED_ACTION) return
                val x = i.extras ?: return
                val status = if (Build.VERSION.SDK_INT >= 33) x.getParcelable(SmsRetriever.EXTRA_STATUS, Status::class.java)
                    else @Suppress("DEPRECATION") x.getParcelable<Status>(SmsRetriever.EXTRA_STATUS)
                when (status?.statusCode) {
                    CommonStatusCodes.SUCCESS -> {
                        val consent = if (Build.VERSION.SDK_INT >= 33) x.getParcelable(SmsRetriever.EXTRA_CONSENT_INTENT, Intent::class.java)
                            else @Suppress("DEPRECATION") x.getParcelable<Intent>(SmsRetriever.EXTRA_CONSENT_INTENT)
                        askConsent(consent)
                    }
                    CommonStatusCodes.TIMEOUT -> startSmsListener() // 5 minutes passed with no code: keep listening
                }
            }
        }
        // Google Play services sends this broadcast, so the receiver is exported,
        // guarded by Play services' SEND permission.
        runCatching {
            val f = IntentFilter(SmsRetriever.SMS_RETRIEVED_ACTION)
            if (Build.VERSION.SDK_INT >= 33) registerReceiver(r, f, SmsRetriever.SEND_PERMISSION, null, Context.RECEIVER_EXPORTED)
            else registerReceiver(r, f, SmsRetriever.SEND_PERMISSION, null)
            smsReceiver = r
        }.onFailure { Log.w(TAG, "SMS code: receiver not registered: ${it.message}") }
        startSmsListener()
    }

    /** One listen lasts 5 minutes and ends at the first matching SMS. Capped at an hour on this screen. */
    private fun startSmsListener() {
        if (finished || smsReceiver == null || smsStarts >= 12) return
        smsStarts++
        runCatching {
            SmsRetriever.getClient(this).startSmsUserConsent(null)
                .addOnFailureListener { Log.w(TAG, "SMS code: not listening (${it.message})") }
        }.onFailure { Log.w(TAG, "SMS code: Play services unavailable (${it.message})") }
    }

    private fun askConsent(consent: Intent?) {
        if (finished || consent == null) return
        // Only launch Google Play services' own prompt, and never pass on URI grants.
        val target = consent.resolveActivity(packageManager)
        val grants = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
        if (target?.packageName != "com.google.android.gms" || consent.flags and grants != 0) {
            Log.w(TAG, "SMS code: unexpected consent target ${target?.packageName}"); startSmsListener(); return
        }
        try {
            @Suppress("DEPRECATION") startActivityForResult(consent, REQ_SMS_CONSENT)
        } catch (e: ActivityNotFoundException) { startSmsListener() }
    }

    @Deprecated("Activity result API of the framework Activity")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_SMS_CONSENT) return
        val code = if (resultCode == RESULT_OK) SmsCode.extract(data?.getStringExtra(SmsRetriever.EXTRA_SMS_MESSAGE)) else null
        if (code != null && !finished) fillCode(code)
        startSmsListener() // ready for "Send the code again"
    }

    private fun fillCode(code: String) {
        web.evaluateJavascript(SmsCode.fillJs(code)) { res ->
            if (res?.contains("none") != false) {
                // No code box found on the page: hand the code over the clipboard instead.
                getSystemService(android.content.ClipboardManager::class.java)
                    ?.setPrimaryClip(android.content.ClipData.newPlainText("BoostApp code", code))
                Toast.makeText(this, SmsCode.copiedNote(intent.getStringExtra("smsCopied"), code), Toast.LENGTH_LONG).show()
            }
            main.postDelayed({ check() }, 1500)
        }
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
        smsReceiver?.let { runCatching { unregisterReceiver(it) } }
        smsReceiver = null
        web.destroy()
        super.onDestroy()
    }

    companion object {
        private const val TAG = "AutoBookLogin"
        private const val REQ_SMS_CONSENT = 41
    }
}
