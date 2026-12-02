package app.autobook

import android.content.Context
import android.content.Intent
import android.net.Uri

object Links {
    /** BoostApp's sign-in pages open the app's own sign-in screen; everything else the browser. */
    fun open(ctx: Context, url: String) {
        val isLogin = Regex("^https://app\\.boostapp\\.co\\.il/(indexnew|index|Home)\\.php.*").matches(url)
        val intent = if (isLogin) Intent(ctx, LoginActivity::class.java)
                     else Intent(Intent.ACTION_VIEW, Uri.parse(url))
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { ctx.startActivity(intent) }
    }
}
