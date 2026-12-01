package app.autobook.sessiontest

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import org.json.JSONObject

/** Lane B: WorkManager every ~60 min. No network: it only records when Android let it run. */
class HeartbeatWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        val ctx = applicationContext
        RunLog.append(ctx, JSONObject().put("kind", "heartbeat").put("phone", PhoneState.snapshot(ctx)))
        Scheduler.ensure(ctx, "heartbeat")
        return Result.success()
    }
}
