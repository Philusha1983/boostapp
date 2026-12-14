package app.autobook

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.view.HapticFeedbackConstants
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import org.json.JSONObject

/**
 * Quick log (signed 15 Dec 2026): the small sheet that slides up over whatever
 * app is on screen when you tap the after-lesson notification. A see-through
 * window with its own task, so Back or a tap outside returns to that app.
 * No "display over other apps" permission: it is an ordinary activity.
 * The sheet itself is assets/ui/quick.html + quick.js.
 */
class QuickActivity : Activity() {
    private lateinit var web: WebView
    private var key = ""
    private var closing = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Engine.ensure(this)
        key = intent?.getStringExtra(Notifier.EXTRA_REVIEW) ?: ""
        if (key.isEmpty()) { finish(); return }
        web = WebView(this)
        web.setBackgroundColor(Color.TRANSPARENT)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.textZoom = 100
        web.overScrollMode = View.OVER_SCROLL_NEVER
        web.addJavascriptInterface(Bridge(), "AutoBookUi")
        web.webChromeClient = JsLogClient("quick")
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? =
                Assets.serve(this@QuickActivity, req.url.toString(), MainActivity.ORIGIN)
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean =
                !req.url.toString().startsWith(MainActivity.ORIGIN)
        }
        setContentView(web)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.TRANSPARENT
        web.loadUrl(MainActivity.ORIGIN + "ui/quick.html#" + android.net.Uri.encode(key))
        if (android.os.Build.VERSION.SDK_INT >= 33) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                OnBackInvokedCallback { slideAway() })
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val k = intent.getStringExtra(Notifier.EXTRA_REVIEW) ?: return
        if (k != key) { key = k; web.evaluateJavascript("window.__qlOpen&&__qlOpen(${JSONObject.quote(k)})", null) }
    }

    /** Let the sheet slide down, then close (the page calls close() when done). */
    private fun slideAway() {
        if (closing) return
        closing = true
        web.evaluateJavascript("window.__qlClose?(__qlClose(),true):false") { r -> if (r != "true") finishQuiet() }
        web.postDelayed({ finishQuiet() }, 600)
    }
    private fun finishQuiet() {
        if (isFinishing) return
        finish()
        @Suppress("DEPRECATION") overridePendingTransition(0, 0)
    }

    @Deprecated("Android 12 and older")
    override fun onBackPressed() = slideAway()

    private inner class Bridge {
        @JavascriptInterface fun send(id: String, msgJson: String) {
            Engine.send(msgJson) { r -> web.post { web.evaluateJavascript("__abReply(${JSONObject.quote(id)},${JSONObject.quote(r)})", null) } }
        }
        @JavascriptInterface fun close() = runOnUiThread { finishQuiet() }
        /** "Open full review": the app opens on today's review; this sheet goes away. */
        @JavascriptInterface fun openFull(k: String) = runOnUiThread {
            startActivity(Intent(this@QuickActivity, MainActivity::class.java).putExtra(Notifier.EXTRA_REVIEW, k)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP))
            finishQuiet()
        }
        @JavascriptInterface fun clearNote(id: String) = Notifier.clear(this@QuickActivity, id)
        @JavascriptInterface fun haptic() = runOnUiThread { web.performHapticFeedback(HapticFeedbackConstants.CONFIRM) }
        /** Dark when the phone is (the see-through window's theme can't tell the page). */
        @JavascriptInterface fun night(): Boolean =
            (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES
        /** Height of the gesture / button bar under the sheet, in CSS pixels. */
        @JavascriptInterface fun bottomInset(): Int {
            val ins = window.decorView.rootWindowInsets ?: return 0
            val px = if (android.os.Build.VERSION.SDK_INT >= 30) ins.getInsets(android.view.WindowInsets.Type.navigationBars()).bottom
                     else @Suppress("DEPRECATION") ins.systemWindowInsetBottom
            return (px / resources.displayMetrics.density).toInt()
        }
        @JavascriptInterface fun appInfo(): String = JSONObject()
            .put("build", BuildConfig.BUILD_NUMBER).put("fontScale", resources.configuration.fontScale.toDouble()).toString()
    }
}
