package app.autobook.sessiontest

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat
import org.json.JSONObject

/** The hourly exact alarm. Re-arms the next hour first, then starts the short foreground service. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val scheduled = intent.getLongExtra(Scheduler.EXTRA_SCHEDULED, 0)
        val store = Store(ctx)
        if (!store.started) return
        Scheduler.setAlarm(ctx, Scheduler.nextFullHour())
        val svc = Intent(ctx, CheckService::class.java)
            .putExtra(CheckService.EXTRA_KIND, "alarm")
            .putExtra(Scheduler.EXTRA_SCHEDULED, scheduled)
        try {
            ContextCompat.startForegroundService(ctx, svc)
        } catch (e: Exception) {
            // Android refused to start the service: that is a result worth logging.
            RunLog.append(ctx, JSONObject().put("kind", "alarm").put("scheduled", scheduled)
                .put("delayMs", System.currentTimeMillis() - scheduled)
                .put("error", "service start refused: " + e.javaClass.simpleName + " " + (e.message ?: ""))
                .put("phone", PhoneState.snapshot(ctx)))
        }
    }
}

/** Boot, app update, clock and permission changes: make sure the hourly alarm is still set. */
class SystemReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val reason = when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED -> "boot"
            Intent.ACTION_MY_PACKAGE_REPLACED -> "update"
            Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> "time"
            else -> "permission"
        }
        if (!Store(ctx).started) return
        RunLog.append(ctx, JSONObject().put("kind", reason).put("phone", PhoneState.snapshot(ctx)))
        Scheduler.ensure(ctx, reason)
    }
}
