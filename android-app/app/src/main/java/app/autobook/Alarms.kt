package app.autobook

import android.app.AlarmManager
import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject

/**
 * chrome.alarms for the engine, run by Android's JobScheduler.
 *
 * - "snipe:*" alarms (booking at the second registration opens) use an exact
 *   AlarmManager alarm that starts a short foreground service, the path the
 *   session test proved on Philip's Pixel (94 of 94 on time, Doze at most
 *   +4.3 s, 2-6 Dec 2026). Everything else runs as JobScheduler jobs.
 * - the extension's 1-minute "poll" becomes hourly: it is the keep-alive
 *    fetch that kept Philip's BoostApp session alive for months, and the time
 *    the phone refreshes lessons, subscription and the timetable.
 * Re-creating an alarm with the same name and period keeps its next run time
 * (the extension re-creates "poll" every time the popup opens; on a phone
 * that would push it back for ever).
 */
object Alarms {
    private const val PREFS = "alarms"
    private const val KEY = "all"
    const val POLL_MIN = 60.0
    private const val JOB_NEXT = 41
    private const val JOB_HOURLY = 42
    private val lock = Any()

    private fun read(ctx: Context): JSONObject = runCatching {
        JSONObject(ctx.getSharedPreferences(PREFS, 0).getString(KEY, "{}")!!)
    }.getOrDefault(JSONObject())

    private fun write(ctx: Context, o: JSONObject) {
        ctx.getSharedPreferences(PREFS, 0).edit().putString(KEY, o.toString()).apply()
    }

    fun create(ctx: Context, name: String, whenMs: Long, periodMinIn: Double) {
        val periodMin = if (name == "poll") maxOf(periodMinIn, POLL_MIN) else periodMinIn
        synchronized(lock) {
            val all = read(ctx)
            val prev = all.optJSONObject(name)
            var at = if (name == "poll") maxOf(whenMs, System.currentTimeMillis() + 60_000) else whenMs
            if (prev != null && periodMin > 0 && prev.optDouble("periodInMinutes", 0.0) == periodMin &&
                prev.optLong("scheduledTime") > System.currentTimeMillis()) {
                at = prev.optLong("scheduledTime")
            }
            val a = JSONObject().put("name", name).put("scheduledTime", at)
            if (periodMin > 0) a.put("periodInMinutes", periodMin)
            all.put(name, a)
            write(ctx, all)
        }
        schedule(ctx)
    }

    fun clear(ctx: Context, name: String): Boolean {
        val had = synchronized(lock) { val all = read(ctx); val h = all.has(name); all.remove(name); write(ctx, all); h }
        schedule(ctx)
        return had
    }

    fun clearAll(ctx: Context): Boolean { synchronized(lock) { write(ctx, JSONObject()) }; schedule(ctx); return true }

    fun all(ctx: Context): JSONArray = synchronized(lock) {
        val all = read(ctx); JSONArray(all.keys().asSequence().map { all.getJSONObject(it) }.toList())
    }

    /** Take the alarms due now and move each to its next run (or drop a one-shot). */
    // "exact:*" (the 5-minute lesson reminder) takes the same on-time path.
    private fun isSnipe(name: String) = name.startsWith("snipe:") || name.startsWith("exact:")

    /** [snipes] true: only booking alarms, false: only the rest, null: all. */
    private fun takeDue(ctx: Context, snipes: Boolean?): List<JSONObject> = synchronized(lock) {
        val now = System.currentTimeMillis()
        val all = read(ctx)
        val due = ArrayList<JSONObject>()
        all.keys().asSequence().toList().forEach { k ->
            val a = all.getJSONObject(k)
            if (snipes != null && isSnipe(k) != snipes) return@forEach
            // Booking alarms are set 20 s early on purpose; never run them sooner than that.
            val early = if (isSnipe(k)) 3_000 else 30_000
            if (a.optLong("scheduledTime") <= now + early) {
                due.add(JSONObject(a.toString()))
                val p = a.optDouble("periodInMinutes", 0.0)
                if (p > 0) a.put("scheduledTime", now + (p * 60_000).toLong()) else all.remove(k)
            }
        }
        write(ctx, all)
        // Same order the extension would see them in: earliest first.
        due.sortedBy { it.optLong("scheduledTime") }
    }

    /** True when the next exact alarm is a reminder, not a booking (for the service's notice). */
    fun nextExactIsReminder(ctx: Context): Boolean = nextExactName(ctx)?.startsWith("exact:") == true

    /** The live lesson card's part change ("exact:live:"), for the service's notice. */
    fun nextExactIsLive(ctx: Context): Boolean = nextExactName(ctx)?.startsWith("exact:live:") == true

    private fun nextExactName(ctx: Context): String? = synchronized(lock) {
        val all = read(ctx)
        all.keys().asSequence().filter { isSnipe(it) }.minByOrNull { all.getJSONObject(it).optLong("scheduledTime") }
    }

    fun nextDue(ctx: Context, snipes: Boolean): Long? = synchronized(lock) {
        val all = read(ctx)
        all.keys().asSequence().filter { isSnipe(it) == snipes }.map { all.getJSONObject(it).optLong("scheduledTime") }.minOrNull()
    }

    private fun snipeIntent(ctx: Context): PendingIntent = PendingIntent.getBroadcast(ctx, 0,
        Intent(ctx, SnipeReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    /** One exact alarm for the next booking alarm (replacing any earlier one). */
    private fun scheduleSnipe(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java) ?: return
        val pi = snipeIntent(ctx)
        val next = nextDue(ctx, true)
        if (next == null) { am.cancel(pi); return }
        val at = maxOf(next, System.currentTimeMillis() + 1_000)
        if (PhoneSetup.exactAlarmsOn(ctx)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)   // permission off: late, but not lost
    }

    /** One job for the next due alarm, plus an hourly backstop job that needs a network. */
    fun schedule(ctx: Context) {
        val js = ctx.getSystemService(JobScheduler::class.java) ?: return
        val comp = ComponentName(ctx, AlarmJob::class.java)
        if (js.getPendingJob(JOB_HOURLY) == null) {
            js.schedule(JobInfo.Builder(JOB_HOURLY, comp)
                .setPeriodic(60 * 60_000L, 15 * 60_000L)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true).build())
        }
        scheduleSnipe(ctx)
        val next = nextDue(ctx, false)
        if (next == null) { js.cancel(JOB_NEXT); return }
        val delay = maxOf(0L, next - System.currentTimeMillis())
        js.schedule(JobInfo.Builder(JOB_NEXT, comp)
            .setMinimumLatency(delay)
            .setOverrideDeadline(delay + 15 * 60_000L)
            .setPersisted(true).build())
    }

    /** Run every due alarm in the engine, one after another, then reschedule. */
    fun runDue(ctx: Context, snipes: Boolean? = false, maxMs: Long = 9 * 60_000L, done: () -> Unit) {
        val due = takeDue(ctx, snipes)
        if (due.isEmpty()) { schedule(ctx); done(); return }
        Engine.ensure(ctx)
        val main = Handler(Looper.getMainLooper())
        var finished = false
        val finish = { if (!finished) { finished = true; schedule(ctx); done() } }
        main.postDelayed({ finish() }, maxMs)  // JobScheduler allows 10 minutes, a short service about 3
        fun step(i: Int) {
            if (i >= due.size) { finish(); return }
            Engine.fireAlarm(due[i]) { step(i + 1) }
        }
        step(0)
    }
}

class AlarmJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        Alarms.runDue(applicationContext, false) { jobFinished(params, false) }
        return true
    }
    override fun onStopJob(params: JobParameters): Boolean = true
}

/** The exact booking alarm: start the short foreground service that runs it. */
class SnipeReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val svc = Intent(ctx, BookingService::class.java)
        runCatching { ctx.startForegroundService(svc) }.onFailure {
            // Android refused the service: run it as an expedited job instead (may be a little late).
            Alarms.runDue(ctx.applicationContext, true, 150_000L) {}
        }
    }
}

/**
 * Runs the due booking alarms (the extension's snipe loop: up to 90 s of
 * checks around the open second) while showing a quiet "Booking…" notice.
 * Android 14+ gives a shortService about 3 minutes; we stop at 2.5.
 */
class BookingService : Service() {
    @Volatile private var running = false
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val n = Notification.Builder(this, Notifier.CHANNEL_WORK)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(getString(when {
                Alarms.nextExactIsLive(this) -> R.string.live_updating
                Alarms.nextExactIsReminder(this) -> R.string.getting_ready
                else -> R.string.booking_now }))
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE)
        else startForeground(7, n)
        if (running) return START_NOT_STICKY
        running = true
        Alarms.runDue(applicationContext, true, 150_000L) {
            running = false
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onTimeout(startId: Int) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf() }
}
