package app.autobook.sessiontest

import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Short foreground service started by the exact alarm, the same alarm-then-service path a
 * real booking would take. Runs one check (normally a few seconds, at most ~40 s with a
 * rescue) and stops. Android 14+ gives a shortService about 3 minutes.
 */
class CheckService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val running = AtomicBoolean(false)

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val n = NotificationCompat.Builder(this, App.CH_CHECK)
            .setSmallIcon(android.R.drawable.stat_notify_sync)
            .setContentTitle("Checking BoostApp…")
            .setContentText("A few seconds")
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setOngoing(true)
            .build()
        val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE else 0
        ServiceCompat.startForeground(this, 1, n, type)

        val kind = intent?.getStringExtra(EXTRA_KIND) ?: "manual"
        val scheduled = intent?.getLongExtra(Scheduler.EXTRA_SCHEDULED, 0) ?: 0
        if (!running.compareAndSet(false, true)) {
            RunLog.append(this, JSONObject().put("kind", kind).put("scheduled", scheduled).put("note", "skipped, a check was already running"))
            return START_NOT_STICKY
        }
        scope.launch {
            try {
                Checker.run(applicationContext, kind, scheduled)
            } catch (e: Exception) {
                RunLog.append(applicationContext, JSONObject().put("kind", kind).put("scheduled", scheduled)
                    .put("error", e.javaClass.simpleName + ": " + (e.message ?: "")))
            } finally {
                running.set(false)
                sendBroadcast(Intent(ACTION_DONE).setPackage(packageName))
                stopForegroundCompat()
                stopSelf()
            }
        }
        return START_NOT_STICKY
    }

    private fun stopForegroundCompat() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    }

    // Android 14+: the shortService time limit was reached.
    override fun onTimeout(startId: Int) {
        RunLog.append(this, JSONObject().put("kind", "timeout").put("note", "Android stopped the check after its time limit"))
        stopForegroundCompat()
        stopSelf()
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }

    companion object {
        const val EXTRA_KIND = "kind"
        const val ACTION_DONE = "app.autobook.sessiontest.CHECK_DONE"
    }
}
