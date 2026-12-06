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

    fun clear(ctx: Context, id: String) {
        ctx.getSystemService(NotificationManager::class.java)?.cancel(id.hashCode())
    }
}
