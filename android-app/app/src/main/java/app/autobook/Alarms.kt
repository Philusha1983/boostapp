package app.autobook

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject

/**
 * chrome.alarms for the engine, run by Android's JobScheduler.
 *
 * Stage 1 rules (booking waits for the 9 Dec session-test verdict):
 *  - "snipe:*" alarms (booking at the open second) are not kept at all;
 *  - the extension's 1-minute "poll" becomes hourly: it is the keep-alive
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
        if (name.startsWith("snipe:")) return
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
    private fun takeDue(ctx: Context): List<JSONObject> = synchronized(lock) {
        val now = System.currentTimeMillis()
        val all = read(ctx)
        val due = ArrayList<JSONObject>()
        all.keys().asSequence().toList().forEach { k ->
            val a = all.getJSONObject(k)
            if (a.optLong("scheduledTime") <= now + 30_000) {
                due.add(JSONObject(a.toString()))
                val p = a.optDouble("periodInMinutes", 0.0)
                if (p > 0) a.put("scheduledTime", now + (p * 60_000).toLong()) else all.remove(k)
            }
        }
        write(ctx, all)
        // Same order the extension would see them in: earliest first.
        due.sortedBy { it.optLong("scheduledTime") }
    }

    fun nextDue(ctx: Context): Long? = synchronized(lock) {
        val all = read(ctx)
        all.keys().asSequence().map { all.getJSONObject(it).optLong("scheduledTime") }.minOrNull()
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
        val next = nextDue(ctx)
        if (next == null) { js.cancel(JOB_NEXT); return }
        val delay = maxOf(0L, next - System.currentTimeMillis())
        js.schedule(JobInfo.Builder(JOB_NEXT, comp)
            .setMinimumLatency(delay)
            .setOverrideDeadline(delay + 15 * 60_000L)
            .setPersisted(true).build())
    }

    /** Run every due alarm in the engine, one after another, then reschedule. */
    fun runDue(ctx: Context, done: () -> Unit) {
        val due = takeDue(ctx)
        if (due.isEmpty()) { schedule(ctx); done(); return }
        Engine.ensure(ctx)
        val main = Handler(Looper.getMainLooper())
        var finished = false
        val finish = { if (!finished) { finished = true; schedule(ctx); done() } }
        main.postDelayed({ finish() }, 9 * 60_000L)  // JobScheduler allows 10 minutes
        fun step(i: Int) {
            if (i >= due.size) { finish(); return }
            Engine.fireAlarm(due[i]) { step(i + 1) }
        }
        step(0)
    }
}

class AlarmJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        Alarms.runDue(applicationContext) { jobFinished(params, false) }
        return true
    }
    override fun onStopJob(params: JobParameters): Boolean = true
}
