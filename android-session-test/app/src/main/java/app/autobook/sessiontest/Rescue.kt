package app.autobook.sessiontest

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import android.webkit.WebView
import android.webkit.WebViewClient
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Loads Home.php in an invisible WebView that shares the app's cookies and waits up to
 * 25 s for #clientHeaderId. Same idea as the extension's hidden tab: BoostApp's own page
 * JavaScript may restore an idle session that a plain request cannot (KB 07 I-5).
 */
object Rescue {
    data class Result(val signedIn: Boolean, val ms: Long, val finalUrl: String?)

    @SuppressLint("SetJavaScriptEnabled")
    suspend fun run(ctx: Context, getUrl: String, timeoutMs: Long = 25_000): Result {
        val started = System.currentTimeMillis()
        val done = CompletableDeferred<Result>()
        var web: WebView? = null
        val main = Handler(Looper.getMainLooper())
        withContext(Dispatchers.Main) {
            val w = WebView(ctx.applicationContext)
            web = w
            w.settings.javaScriptEnabled = true
            w.settings.domStorageEnabled = true
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(w, true)
            w.webViewClient = object : WebViewClient() {}
            val poll = object : Runnable {
                override fun run() {
                    if (done.isCompleted) return
                    w.evaluateJavascript(
                        "(function(){var h=document.getElementById('clientHeaderId');return !!(h&&h.dataset&&h.dataset.id);})()"
                    ) { v ->
                        if (v == "true") done.complete(Result(true, System.currentTimeMillis() - started, w.url))
                        else main.postDelayed(this, 1000)
                    }
                }
            }
            val q = if (getUrl.isNotEmpty()) "?GetUrl=$getUrl" else ""
            w.loadUrl(Cookies.SITE + "/Home.php" + q)
            main.postDelayed(poll, 1500)
        }
        val res = withTimeoutOrNull(timeoutMs) { done.await() }
        val finalUrl = withContext(Dispatchers.Main) {
            val u = web?.url
            done.complete(Result(false, System.currentTimeMillis() - started, u)) // stops the poll loop
            main.removeCallbacksAndMessages(null)
            web?.stopLoading()
            web?.destroy()
            u
        }
        CookieManager.getInstance().flush()
        return res ?: Result(false, System.currentTimeMillis() - started, finalUrl)
    }
}
