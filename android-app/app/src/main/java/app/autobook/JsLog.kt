package app.autobook

import android.util.Log
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient

/**
 * Page errors and warnings of the app's own pages (screens and engine) go to
 * logcat under "AutoBookJS", so a QA run over ADB (android-app/qa) can tell a
 * screen that threw from one that worked. Log lines only: nothing is stored.
 */
open class JsLogClient(private val page: String) : WebChromeClient() {
    override fun onConsoleMessage(m: ConsoleMessage): Boolean {
        val level = m.messageLevel()
        if (level == ConsoleMessage.MessageLevel.ERROR || level == ConsoleMessage.MessageLevel.WARNING) {
            val line = "$page ${level.name}: ${m.message()} (${m.sourceId().substringAfterLast('/')}:${m.lineNumber()})"
            if (level == ConsoleMessage.MessageLevel.ERROR) Log.e(TAG, line) else Log.w(TAG, line)
        }
        return true
    }
    companion object { const val TAG = "AutoBookJS" }
}
