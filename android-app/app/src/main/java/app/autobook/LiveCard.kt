package app.autobook

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Bundle
import org.json.JSONObject

/**
 * The live lesson card (signed 15 Dec 2026): one ongoing notification that
 * follows the lesson's parts like a delivery tracker. The engine
 * (assets/engine/live-engine.js) decides what it says; this draws it.
 *
 * Android 16+ (API 36): a Live Update. Requested through the extras the
 * platform reads ("android.requestPromotedOngoing"), drawn with
 * Notification.ProgressStyle (coloured segment per part, a point at each part
 * change, the kettlebell as tracker). ProgressStyle and setShortCriticalText are
 * reached by reflection so the app keeps compiling against API 35, the same
 * framework-only build as the rest of the app. Rules Android sets for
 * promotion: ongoing, a title, no custom views, not colorized, channel above MIN.
 * Older phones: the same card as an ordinary pinned notification with a plain bar.
 *
 * Payload: { title, text, sub, chip, chronoTo, progress, max,
 *            segments:[{len,color}], points:[{pos,color}], actions:[{id,label}], key, alert }
 */
object LiveCard {
    // "live" (build 79-80) had no vibration; channels can't be changed after creation.
    const val CHANNEL = "lesson_live"
    private const val ID = 0x11FE
    private const val EXTRA_PROMOTE = "android.requestPromotedOngoing"
    private const val EXTRA_CHIP = "android.shortCriticalText"

    fun channel(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Live lesson",
            NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "The lesson's parts while you train, and logging a part in a break"
            setShowBadge(false)
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 180, 120, 180)   // one short double buzz when a part ends
        })
        runCatching { nm.deleteNotificationChannel("live") }
    }

    fun show(ctx: Context, json: String) {
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return
        val p = runCatching { JSONObject(json) }.getOrNull() ?: return
        channel(ctx)
        val key = p.optString("key")
        val open = PendingIntent.getActivity(ctx, ID,
            Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val text = p.optString("text")
        // Lesson over: an ordinary card that goes away by itself before the after-lesson question.
        val final = p.optBoolean("final")
        val b = Notification.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(p.optString("title"))
            .setContentText(text.lineSequence().firstOrNull() ?: "")
            .setSubText(p.optString("sub").ifBlank { null })
            .setContentIntent(open)
            .setOngoing(!final)
            .setOnlyAlertOnce(!p.optBoolean("alert"))
            .setCategory(Notification.CATEGORY_WORKOUT)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setColor(Color.parseColor("#19C99C"))
        // The countdown to the end of this part ticks by itself (also in the status bar chip).
        val to = p.optLong("chronoTo")
        if (to > System.currentTimeMillis()) {
            b.setWhen(to).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
        } else b.setShowWhen(false)

        if (final) b.setAutoCancel(true).setTimeoutAfter(15 * 60_000L)
        val extras = Bundle().apply { if (!final) putBoolean(EXTRA_PROMOTE, true) }
        val chip = p.optString("chip")
        val progressed = !final && Build.VERSION.SDK_INT >= 36 && runCatching { progressStyle(ctx, b, p) }.getOrDefault(false)
        if (!progressed) {
            b.setStyle(Notification.BigTextStyle().bigText(text))
            val max = p.optInt("max")
            if (max > 0 && !final) b.setProgress(max, p.optInt("progress"), false)
        }
        if (chip.isNotBlank()) {
            if (Build.VERSION.SDK_INT >= 36) {
                val ok = runCatching { b.javaClass.getMethod("setShortCriticalText", String::class.java).invoke(b, chip); true }.getOrDefault(false)
                if (!ok) extras.putString(EXTRA_CHIP, chip)
            } else extras.putString(EXTRA_CHIP, chip)
        }
        b.addExtras(extras)

        val acts = p.optJSONArray("actions")
        if (acts != null) for (i in 0 until minOf(3, acts.length())) {
            val a = acts.optJSONObject(i) ?: continue
            val id = a.optString("id"); val label = a.optString("label")
            val pi = if (id.startsWith("live:change:")) {
                // Change: the small sheet over any app, just this part.
                PendingIntent.getActivity(ctx, ID + 10 + i,
                    Intent(ctx, QuickActivity::class.java).putExtra(Notifier.EXTRA_REVIEW, key + "|part=" + id.removePrefix("live:change:"))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
                    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            } else PendingIntent.getBroadcast(ctx, ID + 10 + i,
                Intent(ctx, LiveActionReceiver::class.java).putExtra("action", id),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            @Suppress("DEPRECATION") b.addAction(Notification.Action.Builder(null, label, pi).build())
        }
        runCatching { nm.notify(ID, b.build()) }
    }

    /** Android 16's progress layout, by reflection (see the class comment). */
    private fun progressStyle(ctx: Context, b: Notification.Builder, p: JSONObject): Boolean {
        val ps = Class.forName("android.app.Notification\$ProgressStyle")
        val segC = Class.forName("android.app.Notification\$ProgressStyle\$Segment")
        val ptC = Class.forName("android.app.Notification\$ProgressStyle\$Point")
        val style = ps.getConstructor().newInstance()
        val segs = ArrayList<Any>()
        val sa = p.optJSONArray("segments")
        if (sa != null) for (i in 0 until sa.length()) {
            val s = sa.getJSONObject(i)
            val seg = segC.getConstructor(Int::class.javaPrimitiveType).newInstance(maxOf(1, s.optInt("len")))
            segC.getMethod("setColor", Int::class.javaPrimitiveType).invoke(seg, Color.parseColor(s.optString("color", "#19C99C")))
            segs.add(seg)
        }
        val pts = ArrayList<Any>()
        val pa = p.optJSONArray("points")
        if (pa != null) for (i in 0 until pa.length()) {
            val o = pa.getJSONObject(i)
            val pt = ptC.getConstructor(Int::class.javaPrimitiveType).newInstance(maxOf(1, o.optInt("pos")))
            ptC.getMethod("setColor", Int::class.javaPrimitiveType).invoke(pt, Color.parseColor(o.optString("color", "#E8F2EE")))
            pts.add(pt)
        }
        ps.getMethod("setStyledByProgress", Boolean::class.javaPrimitiveType).invoke(style, true)
        ps.getMethod("setProgressSegments", List::class.java).invoke(style, segs)
        if (pts.isNotEmpty()) ps.getMethod("setProgressPoints", List::class.java).invoke(style, pts)
        ps.getMethod("setProgress", Int::class.javaPrimitiveType).invoke(style, p.optInt("progress"))
        ps.getMethod("setProgressTrackerIcon", Icon::class.java).invoke(style, Icon.createWithResource(ctx, R.drawable.ic_kb))
        b.setStyle(style as Notification.Style)
        return true
    }

    fun clear(ctx: Context) { ctx.getSystemService(NotificationManager::class.java)?.cancel(ID) }

    /** True when Android lets this app show Live Updates (Android 16+; false before or when switched off). */
    fun promotedAllowed(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < 36) return false
        val nm = ctx.getSystemService(NotificationManager::class.java) ?: return false
        return runCatching { nm.javaClass.getMethod("canPostPromotedNotifications").invoke(nm) as Boolean }.getOrDefault(false)
    }
}

/** The live card's buttons (✓ as planned, Next part, Stop, Start on the reminder): the engine answers, the app stays closed. */
class LiveActionReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val action = intent.getStringExtra("action") ?: return
        val pending = goAsync()
        val main = android.os.Handler(android.os.Looper.getMainLooper())
        var done = false
        val finish = { if (!done) { done = true; runCatching { pending.finish() } } }
        main.postDelayed({ finish() }, 9_000)
        Engine.ensure(ctx)
        val msg = JSONObject().put("cmd", "workoutAction").put("key", "").put("action", action)
        Engine.send(msg.toString()) { finish() }
    }
}

/**
 * QA only: starts a squeezed demo lesson (live-engine.js liveDemo) from a computer:
 *   adb shell am broadcast -n app.autobook.android/app.autobook.LiveDemoReceiver --ei min 8
 * Guarded by android.permission.DUMP, which only the ADB shell and the system hold,
 * so no app on the phone can trigger it.
 */
class LiveDemoReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val pending = goAsync()
        val main = android.os.Handler(android.os.Looper.getMainLooper())
        var done = false
        val finish = { if (!done) { done = true; runCatching { pending.finish() } } }
        main.postDelayed({ finish() }, 9_000)
        Engine.ensure(ctx)
        Engine.send(JSONObject().put("cmd", "liveDemo").put("min", intent.getIntExtra("min", 8)).toString()) { finish() }
    }
}
