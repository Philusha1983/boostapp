package app.autobook.sessiontest

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import org.json.JSONObject

/** One hourly check: calendar, two sign-in signals, cookie bookkeeping, rescue if needed, one log line. */
object Checker {

    const val ON_TIME_MS = 60_000L

    suspend fun run(ctx: Context, kind: String, scheduledAt: Long) {
        val store = Store(ctx)
        val firedAt = System.currentTimeMillis()
        val e = JSONObject().put("kind", kind).put("at", firedAt)
        if (scheduledAt > 0) {
            val delay = firedAt - scheduledAt
            e.put("scheduled", scheduledAt).put("delayMs", delay)
                .put("timing", if (delay <= ON_TIME_MS) "on_time" else "late")
        }
        e.put("phone", PhoneState.snapshot(ctx))

        val client = BoostClient(ctx)

        // 1. Calendar (the extension's poll call).
        val (cal, classes) = client.calendar(store.getUrl)
        e.put("calendar", cal.summary().put("classes", classes ?: JSONObject.NULL))

        if (store.signedInAt == 0L) {
            e.put("signedIn", JSONObject.NULL).put("note", "not signed in yet")
            RunLog.append(ctx, e.put("cookies", Cookies.diffAndSave(ctx)))
            store.lastCheckAt = firedAt
            return
        }

        // 2. Sign-in signals.
        val (hist, auth) = client.historyProbe(store.getUrl)
        e.put("history", hist.summary().put("auth", auth.name).put("page", client.pageHints(hist.body)))
        val (act, apiOk, remaining) = client.clientActivities(store.companyNum, store.clientId)
        e.put("activities", act.summary().put("ok", apiOk).put("remaining", remaining ?: JSONObject.NULL))

        var signedIn: Boolean
        var how: String
        when {
            auth == BoostClient.Auth.IN || apiOk -> { signedIn = true; how = "native" }
            auth == BoostClient.Auth.OUT -> { signedIn = false; how = "native" }
            cal.code == -1 && hist.code == -1 -> { signedIn = false; how = "offline" }
            else -> { signedIn = false; how = "unclear" }
        }

        // 3. Rescue through the real page when the native calls say signed out.
        if (!signedIn && how != "offline") {
            val r = Rescue.run(ctx, store.getUrl)
            e.put("rescue", JSONObject().put("signedIn", r.signedIn).put("ms", r.ms).put("finalUrl", r.finalUrl ?: JSONObject.NULL))
            if (r.signedIn) {
                signedIn = true; how = "rescued"
                // Did the page bring the native calls back too?
                val (_, auth2) = client.historyProbe(store.getUrl)
                e.put("afterRescueNative", auth2.name)
            }
        }

        e.put("signedIn", signedIn).put("how", how)
        e.put("cookies", Cookies.diffAndSave(ctx))
        RunLog.append(ctx, e)

        store.lastCheckAt = firedAt
        if (how == "offline") return          // no verdict without a network
        store.lastSignedIn = if (signedIn) 1 else 0
        if (!signedIn && store.signedOutAt == 0L) {
            store.signedOutAt = firedAt
            notifySignedOut(ctx, firedAt - store.signedInAt)
        }
    }

    fun durationText(ms: Long): String {
        val h = ms / 3_600_000
        val d = h / 24
        return when {
            d > 0 -> "$d day${if (d == 1L) "" else "s"} ${h % 24} h"
            h > 0 -> "$h h ${(ms / 60_000) % 60} min"
            else -> "${ms / 60_000} min"
        }
    }

    private fun notifySignedOut(ctx: Context, afterMs: Long) {
        val open = PendingIntent.getActivity(
            ctx, 1, Intent(ctx, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val n = NotificationCompat.Builder(ctx, App.CH_ALERT)
            .setSmallIcon(android.R.drawable.stat_notify_error)
            .setContentTitle("Signed out after ${durationText(afterMs)}")
            .setContentText("Tap to see what changed, or sign in again.")
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        runCatching { ctx.getSystemService(NotificationManager::class.java).notify(2, n) }
    }
}
