package app.autobook.sessiontest

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/**
 * Lane A: one exact alarm at every full hour (the booking-style timer).
 * Lane B: a WorkManager job every 60 min that only records that it woke up (the poll-style timer).
 */
object Scheduler {
    private const val HOUR = 3_600_000L
    /** An hourly alarm that has not fired this long after its time counts as missed. */
    const val MISSED_AFTER_MS = 30 * 60_000L
    private const val WORK_NAME = "heartbeat"
    const val EXTRA_SCHEDULED = "scheduledAt"

    fun nextFullHour(now: Long = System.currentTimeMillis()): Long {
        val cal = java.util.Calendar.getInstance().apply {
            timeInMillis = now
            set(java.util.Calendar.MINUTE, 0); set(java.util.Calendar.SECOND, 0); set(java.util.Calendar.MILLISECOND, 0)
            add(java.util.Calendar.HOUR_OF_DAY, 1)
        }
        return cal.timeInMillis
    }

    private fun alarmIntent(ctx: Context, at: Long): PendingIntent =
        PendingIntent.getBroadcast(
            ctx, 0,
            Intent(ctx, AlarmReceiver::class.java).putExtra(EXTRA_SCHEDULED, at),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

    /** Sets the alarm for [at] (replacing any pending one) and remembers it. */
    fun setAlarm(ctx: Context, at: Long) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        val pi = alarmIntent(ctx, at)
        if (PhoneState.exactAlarmsAllowed(ctx)) {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        } else {
            // Permission off: fall back to an inexact alarm so the log still shows what happens.
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        }
        Store(ctx).nextScheduledAt = at
    }

    fun start(ctx: Context) {
        val s = Store(ctx)
        s.started = true
        if (s.startedAt == 0L) s.startedAt = System.currentTimeMillis()
        setAlarm(ctx, nextFullHour())
        val req = PeriodicWorkRequestBuilder<HeartbeatWorker>(60, TimeUnit.MINUTES).build()
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(WORK_NAME, ExistingPeriodicWorkPolicy.KEEP, req)
        RunLog.append(ctx, JSONObject().put("kind", "start").put("device", PhoneState.device()).put("phone", PhoneState.snapshot(ctx)))
    }

    fun stop(ctx: Context) {
        val s = Store(ctx)
        s.started = false
        s.nextScheduledAt = 0
        ctx.getSystemService(AlarmManager::class.java).cancel(alarmIntent(ctx, 0))
        WorkManager.getInstance(ctx).cancelUniqueWork(WORK_NAME)
        RunLog.append(ctx, JSONObject().put("kind", "stop"))
    }

    /**
     * Called on app open, boot, time change, permission change and every heartbeat.
     * If the pending alarm is long overdue, Android dropped it: log each missed hour and re-arm.
     */
    fun ensure(ctx: Context, reason: String) {
        val s = Store(ctx)
        if (!s.started) return
        val now = System.currentTimeMillis()
        val pending = s.nextScheduledAt
        if (pending == 0L) {
            setAlarm(ctx, nextFullHour(now)); return
        }
        if (now - pending > MISSED_AFTER_MS) {
            var slot = pending
            while (now - slot > MISSED_AFTER_MS) {
                RunLog.append(ctx, JSONObject().put("kind", "missed").put("scheduled", slot).put("noticedBy", reason)
                    .put("at", slot).put("noticedAt", now))
                slot += HOUR
            }
            setAlarm(ctx, nextFullHour(now))
        } else {
            // Re-arm every time: alarms are wiped on reboot, may shift on clock changes, and one set
            // before "Alarms & reminders" was allowed is only inexact. Setting it again is harmless.
            setAlarm(ctx, if (pending > now) pending else nextFullHour(now))
        }
    }
}
