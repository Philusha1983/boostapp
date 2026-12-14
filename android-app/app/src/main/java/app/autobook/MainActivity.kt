package app.autobook

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.BackEvent
import android.window.OnBackAnimationCallback
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import org.json.JSONObject

/**
 * The app's one screen: the phone UI (assets/ui/) in a full-screen WebView.
 * Every action goes to the engine as the extension's own {cmd} messages.
 */
class MainActivity : Activity() {
    companion object {
        const val ORIGIN = "https://appassets.androidplatform.net/"
        private const val PICK_IMPORT = 11
        private const val CREATE_EXPORT = 12
        private const val PICK_SHOTS = 13
    }

    private lateinit var web: WebView
    private lateinit var hidden: FrameLayout
    private var pendingExport: ByteArray? = null
    private var shotsMax = 3
    private var backCallback: Any? = null
    private var dark = false
    private val storageListener: (String) -> Unit = { keys -> web.evaluateJavascript("window.__abEvent&&__abEvent('changed',$keys)", null) }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Engine.ensure(this)
        val root = FrameLayout(this)
        // Hidden BoostApp pages sit behind the UI while the app is open, so a
        // page that waits until it is "visible" still renders.
        hidden = FrameLayout(this).apply { alpha = 0.01f; importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS }
        root.addView(hidden, FrameLayout.LayoutParams(1, 1))
        web = WebView(this)
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION

        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.textZoom = 100
        // Exercise demos (YouTube mini-player) start playing as soon as they open.
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.setBackgroundColor(Color.parseColor("#f5f7f6"))
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.addJavascriptInterface(UiBridge(), "AutoBookUi")
        web.webChromeClient = JsLogClient("ui")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? =
                Assets.serve(this@MainActivity, req.url.toString(), ORIGIN)
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url.toString()
                if (u.startsWith(ORIGIN)) return false
                // The YouTube mini-player's frame navigates inside itself.
                if (!req.isForMainFrame && (req.url.host ?: "").endsWith("youtube-nocookie.com")) return false
                Links.open(this@MainActivity, u); return true
            }
            override fun onPageFinished(view: WebView, url: String) { pushInsets() }
        }
        root.setOnApplyWindowInsetsListener { v, insets -> lastInsets = insets; pushInsets(); insets }
        web.loadUrl(ORIGIN + "ui/index.html")
        // A booking or sync in the background rewrote data: let the open screen redraw.
        Engine.onStorageChanged = storageListener
        takeReview(intent)
        takeInvite(intent)
    }

    // ------------------------------------------------------------------ after-lesson review
    // The notification opens the app with the review's key; the UI asks for it
    // (takeOpenReview) once its main screen is up, and again on every resume.
    @Volatile private var openReview: String? = null
    private fun takeReview(i: Intent?) {
        val k = i?.getStringExtra(Notifier.EXTRA_REVIEW) ?: return
        openReview = k
        i.removeExtra(Notifier.EXTRA_REVIEW)
    }
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        takeReview(intent)
        if (takeInvite(intent)) js("window.__abEvent&&__abEvent('invite')")
    }

    // ------------------------------------------------------------------ invite a friend
    // autobook://join/v1.<payload>: keep only the payload (strictly checked
    // again by invite.js); the UI asks for it with takeInvite().
    @Volatile private var openInvite: String? = null
    private fun takeInvite(i: Intent?): Boolean {
        val d = i?.data ?: return false
        if (i.action != Intent.ACTION_VIEW || d.scheme != "autobook" || d.host != "join") return false
        val m = Regex("v1\\.[A-Za-z0-9_-]{8,8000}").find(d.toString()) ?: return false
        openInvite = m.value
        i.data = null
        return true
    }

    private var lastInsets: WindowInsets? = null
    private fun pushInsets() {
        val i = lastInsets ?: return
        val d = resources.displayMetrics.density
        val (top, bottom) = if (Build.VERSION.SDK_INT >= 30) {
            val b = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            b.top to b.bottom
        } else {
            @Suppress("DEPRECATION") (i.systemWindowInsetTop to i.systemWindowInsetBottom)
        }
        web.evaluateJavascript("window.__abInsets&&__abInsets(${top / d},${bottom / d})", null)
    }

    override fun onResume() {
        super.onResume()
        Engine.attachHost(hidden)
        web.evaluateJavascript("window.__abEvent&&__abEvent('resume')", null)
    }

    override fun onDestroy() {
        if (Engine.onStorageChanged === storageListener) Engine.onStorageChanged = null
        super.onDestroy()
    }

    override fun onPause() {
        Engine.attachHost(null)
        super.onPause()
    }

    // ------------------------------------------------------------------ back
    // Android 14+: predictive back. The UI says when it has a sheet or a
    // drill-in screen open; only then does the app take the gesture, and the
    // screen follows your finger (__abBackProgress) before it closes.
    private fun setCanGoBack(can: Boolean) {
        if (Build.VERSION.SDK_INT < 33) return
        val disp = onBackInvokedDispatcher
        if (can && backCallback == null) {
            val cb: OnBackInvokedCallback = if (Build.VERSION.SDK_INT >= 34) object : OnBackAnimationCallback {
                override fun onBackStarted(e: BackEvent) { js("__abBackProgress&&__abBackProgress(0,${e.swipeEdge})") }
                override fun onBackProgressed(e: BackEvent) { js("__abBackProgress&&__abBackProgress(${e.progress},${e.swipeEdge})") }
                override fun onBackCancelled() { js("__abBackCancel&&__abBackCancel()") }
                override fun onBackInvoked() { js("__abBack&&__abBack()") }
            } else OnBackInvokedCallback { js("__abBack&&__abBack()") }
            disp.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb)
            backCallback = cb
        } else if (!can && backCallback != null) {
            disp.unregisterOnBackInvokedCallback(backCallback as OnBackInvokedCallback)
            backCallback = null
        }
    }

    @Deprecated("Android 12 and older")
    override fun onBackPressed() {
        web.evaluateJavascript("window.__abBack?__abBack():false") { r ->
            if (r != "true") @Suppress("DEPRECATION") super.onBackPressed()
        }
    }

    private fun js(code: String) = runOnUiThread { web.evaluateJavascript(code, null) }

    // ------------------------------------------------------------------ files
    @Deprecated("Activity results")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
        val uri = data?.data
        if (requestCode == PICK_IMPORT) {
            if (resultCode != RESULT_OK || uri == null) { js("__abImported&&__abImported(null)"); return }
            val text = runCatching { contentResolver.openInputStream(uri)!!.bufferedReader().use { it.readText() } }.getOrNull()
            js("__abImported&&__abImported(${if (text == null) "null" else JSONObject.quote(text)})")
        } else if (requestCode == CREATE_EXPORT) {
            val ok = resultCode == RESULT_OK && uri != null && runCatching {
                contentResolver.openOutputStream(uri, "wt")!!.use { it.write(pendingExport ?: ByteArray(0)) }
            }.isSuccess
            pendingExport = null
            js("__abExported&&__abExported($ok)")
        } else if (requestCode == PICK_SHOTS) {
            if (resultCode != RESULT_OK) { js("window.__abPicked&&__abPicked([])"); return }
            Thread {
                val list = Shots.fromResult(this, data, shotsMax)
                js("window.__abPicked&&__abPicked(${list ?: "null"})")
            }.start()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        js("window.__abEvent&&__abEvent('resume')")
    }

    // ------------------------------------------------------------------ bridge
    private inner class UiBridge {
        @JavascriptInterface fun send(id: String, msgJson: String) {
            Engine.send(msgJson) { r -> web.evaluateJavascript("__abReply(${JSONObject.quote(id)},${JSONObject.quote(r)})", null) }
        }

        @JavascriptInterface fun appInfo(): String = JSONObject()
            .put("build", BuildConfig.BUILD_NUMBER).put("version", BuildConfig.VERSION_NAME)
            .put("channel", BuildConfig.CHANNEL).put("beta", BuildConfig.BETA)
            .put("device", "${Build.MANUFACTURER} ${Build.MODEL}").put("android", Build.VERSION.RELEASE)
            .put("animationsOff", runCatching {
                Settings.Global.getFloat(contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
            }.getOrDefault(false))
            .put("signedInAt", getSharedPreferences("app", 0).getLong("signedInAt", 0))
            .put("fontScale", resources.configuration.fontScale.toDouble())
            .toString()

        @JavascriptInterface fun takeOpenReview(): String { val k = openReview ?: ""; openReview = null; return k }
        @JavascriptInterface fun takeInvite(): String { val k = openInvite ?: ""; openInvite = null; return k }

        /** Android's own share sheet (WhatsApp, Telegram, SMS, ...). */
        @JavascriptInterface fun shareText(text: String, subject: String) = runOnUiThread {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain")
                .putExtra(Intent.EXTRA_TEXT, text).putExtra(Intent.EXTRA_SUBJECT, subject)
            startActivity(Intent.createChooser(send, null))
        }
        @JavascriptInterface fun copyText(text: String) = runOnUiThread {
            val cm = getSystemService(android.content.ClipboardManager::class.java)
            cm?.setPrimaryClip(android.content.ClipData.newPlainText("Auto-Book", text))
        }

        @JavascriptInterface fun phoneSetup(): String = PhoneSetup.state(this@MainActivity).toString()
        @JavascriptInterface fun fix(which: String) = runOnUiThread { PhoneSetup.fix(this@MainActivity, which) }

        @JavascriptInterface fun signIn(banner: String, closeLabel: String, dir: String, smsCopied: String) = runOnUiThread {
            startActivity(Intent(this@MainActivity, LoginActivity::class.java)
                .putExtra("banner", banner).putExtra("closeLabel", closeLabel).putExtra("dir", dir)
                .putExtra("smsCopied", smsCopied))
        }

        @JavascriptInterface fun openUrl(url: String) = runOnUiThread { Links.open(this@MainActivity, url) }

        @JavascriptInterface fun importFile() = runOnUiThread {
            @Suppress("DEPRECATION")
            startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*"), PICK_IMPORT)
        }

        /** Send feedback: screenshots (photo picker) and the Forminit upload. See Shots.kt. */
        @JavascriptInterface fun pickImages(max: Int) = runOnUiThread {
            shotsMax = max.coerceIn(1, 3)
            @Suppress("DEPRECATION")
            runCatching { startActivityForResult(Shots.pickIntent(shotsMax), PICK_SHOTS) }
                .onFailure { js("window.__abPicked&&__abPicked(null)") }
        }
        @JavascriptInterface fun postReport(endpoint: String, fieldsJson: String, fileField: String, idsJson: String) {
            Thread {
                val ok = Shots.post(this@MainActivity, endpoint, fieldsJson, fileField, idsJson)
                js("window.__abPosted&&__abPosted($ok)")
            }.start()
        }
        @JavascriptInterface fun clearShots() { Shots.clear(this@MainActivity) }

        @JavascriptInterface fun exportFile(name: String, text: String) = save(name, "application/json", text.toByteArray())
        /** Files the History page downloads (CSV, share image): base64 from a blob URL. */
        @JavascriptInterface fun saveFile(name: String, mime: String, base64: String) =
            save(name, mime.ifEmpty { "application/octet-stream" }, android.util.Base64.decode(base64, android.util.Base64.DEFAULT))
        private fun save(name: String, mime: String, bytes: ByteArray) = runOnUiThread {
            pendingExport = bytes
            @Suppress("DEPRECATION")
            startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime).putExtra(Intent.EXTRA_TITLE, name), CREATE_EXPORT)
        }

        @JavascriptInterface fun reloadEngineStorage() = Engine.reloadStorage()

        @JavascriptInterface fun installUpdate(url: String, build: Int) = runOnUiThread {
            Updater.install(this@MainActivity, url, build)
        }

        @JavascriptInterface fun canGoBack(can: Boolean) = runOnUiThread { setCanGoBack(can) }

        @JavascriptInterface fun haptic() = runOnUiThread { web.performHapticFeedback(HapticFeedbackConstants.CONTEXT_CLICK) }
        // Seasonal themes: the booking jingle stays quiet when the phone is on silent or vibrate.
        @JavascriptInterface fun ringerSilent(): Boolean = runCatching {
            (getSystemService(AUDIO_SERVICE) as android.media.AudioManager).ringerMode != android.media.AudioManager.RINGER_MODE_NORMAL
        }.getOrDefault(true)

        @JavascriptInterface fun theme(isDark: Boolean, bg: String) = runOnUiThread {
            dark = isDark
            runCatching { web.setBackgroundColor(Color.parseColor(bg)) }
            if (Build.VERSION.SDK_INT >= 30) {
                val flags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
                window.insetsController?.setSystemBarsAppearance(if (isDark) 0 else flags, flags)
            }
        }

        /** Status bar text colour for the screen showing now (light header vs. dark). */
        @JavascriptInterface fun statusBarLight(light: Boolean) = runOnUiThread {
            if (Build.VERSION.SDK_INT >= 30) {
                val f = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                window.insetsController?.setSystemBarsAppearance(if (light) f else 0, f)
            }
        }
    }
}
