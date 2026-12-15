package app.autobook

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object Notifier {
    const val CHANNEL = "lessons"
    const val CHANNEL_WORK = "booking"
    const val CHANNEL_REVIEW = "review"
    const val EXTRA_REVIEW = "review"

    fun channels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Lessons and bookings",
            NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "Booked, waiting list, signed out, timetable changes"
        })
        nm.createNotificationChannel(NotificationChannel(CHANNEL_WORK, "Booking in progress",
            NotificationManager.IMPORTANCE_LOW).apply {
            description = "Shown for a minute while Auto-Book books at the moment registration opens"
        })
        nm.createNotificationChannel(NotificationChannel(CHANNEL_REVIEW, "After-lesson review",
            NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "How did your lesson go? Asked about 75 minutes after a booked lesson starts"
        })
        LiveCard.channel(ctx)
    }

    /** Shows one notification; the same [id] replaces the previous one. Returns the id used. */
    fun show(ctx: Context, id: String, title: String, message: String): String {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return id
        val key = id.ifBlank { "n" + System.currentTimeMillis() }
        val open = PendingIntent.getActivity(ctx, 0,
            Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val n = Notification.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title)
            .setContentText(message.lineSequence().firstOrNull() ?: "")
            .setStyle(Notification.BigTextStyle().bigText(message))
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        runCatching { nm.notify(key.hashCode(), n) }
        return key
    }

    /**
     * The after-lesson question. Quick log (signed 15 Dec 2026): tapping it, or
     * its "sheet" / "open" button, opens the small sheet over whatever app is on
     * screen ([QuickActivity]); "log" (the weekly repeat's See plan) opens the app.
     * Every other button (asPlanned, effort:N, undoQuick, later, absent) is
     * answered by [ReviewActionReceiver] without opening anything, also on a
     * locked phone. The engine updates the same notification for the next step.
     */
    fun showReview(ctx: Context, id: String, title: String, message: String, key: String, actionsJson: String): String {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return id
        val code = id.hashCode()
        val toApp = key.startsWith("plan:")
        fun openApp(req: Int) = PendingIntent.getActivity(ctx, req,
            Intent(ctx, MainActivity::class.java).putExtra(EXTRA_REVIEW, key)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        fun openSheet(req: Int) = PendingIntent.getActivity(ctx, req,
            Intent(ctx, QuickActivity::class.java).putExtra(EXTRA_REVIEW, key)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val actions = runCatching { org.json.JSONArray(actionsJson) }.getOrDefault(org.json.JSONArray())
        var result = false
        for (i in 0 until actions.length()) if (actions.optJSONObject(i)?.optString("id") == "undoQuick") result = true
        val b = Notification.Builder(ctx, CHANNEL_REVIEW)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title)
            .setContentText(message.lineSequence().firstOrNull() ?: "")
            .setStyle(Notification.BigTextStyle().bigText(message))
            .setContentIntent(if (toApp) openApp(code) else openSheet(code))
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)                 // the next step replaces it quietly
            .setCategory(Notification.CATEGORY_REMINDER)
        if (result) b.setTimeoutAfter(30 * 60_000L)  // "7 of 9 logged" goes away by itself
        for (i in 0 until actions.length()) {
            val a = actions.optJSONObject(i) ?: continue
            val act = a.optString("id"); val label = a.optString("label")
            val pi = when (act) {
                "log" -> openApp(code + 1)
                "sheet", "open" -> openSheet(code + 1)
                else -> PendingIntent.getBroadcast(ctx, code + 2 + i,
                    Intent(ctx, ReviewActionReceiver::class.java).putExtra("key", key).putExtra("action", act).putExtra("nid", id),
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            }
            @Suppress("DEPRECATION") b.addAction(Notification.Action.Builder(null, label, pi).build())
        }
        runCatching { nm.notify(code, b.build()) }
        return id
    }

    fun clear(ctx: Context, id: String) {
        ctx.getSystemService(NotificationManager::class.java)?.cancel(id.hashCode())
    }
}

/** The after-lesson notification's answers (Did it as planned, effort, Undo, Later, I wasn't there): answered by the engine, app stays closed. */
class ReviewActionReceiver : android.content.BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val key = intent.getStringExtra("key") ?: return
        val action = intent.getStringExtra("action") ?: return
        // Quick-log steps replace the notification themselves; the others close it.
        val quick = action == "asPlanned" || action == "undoQuick" || action.startsWith("effort:")
        if (!quick) Notifier.clear(ctx, intent.getStringExtra("nid") ?: "")
        val pending = goAsync()
        val main = android.os.Handler(android.os.Looper.getMainLooper())
        var done = false
        val finish = { if (!done) { done = true; runCatching { pending.finish() } } }
        main.postDelayed({ finish() }, 9_000)          // a receiver gets about 10 s
        Engine.ensure(ctx)
        val msg = org.json.JSONObject().put("cmd", "workoutAction").put("key", key).put("action", action)
        Engine.send(msg.toString()) { finish() }
    }
}
