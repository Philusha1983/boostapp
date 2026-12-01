package app.autobook.sessiontest

import android.Manifest
import android.app.Activity
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var content: LinearLayout

    private val doneReceiver = object : BroadcastReceiver() {
        override fun onReceive(c: Context?, i: Intent?) { render() }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        content = Ui.column(this, 12)
        val scroll = ScrollView(this).apply { setBackgroundColor(Ui.BG); fitsSystemWindows = true; addView(content) }
        setContentView(scroll)
    }

    override fun onResume() {
        super.onResume()
        ContextCompat.registerReceiver(this, doneReceiver, IntentFilter(CheckService.ACTION_DONE), ContextCompat.RECEIVER_NOT_EXPORTED)
        Scheduler.ensure(this, "app_open")
        render()
    }

    override fun onPause() {
        unregisterReceiver(doneReceiver)
        super.onPause()
    }

    private data class Stats(
        val alarms: Int, val onTime: Int, val late: Int, val missed: Int,
        val heartbeats: Int, val expectedHours: Long, val cookieChanges: Int,
        val rescued: Int, val longestGapMs: Long, val checks: Int
    )

    private fun stats(log: List<JSONObject>, startedAt: Long): Stats {
        val alarms = log.filter { it.optString("kind") == "alarm" && it.has("timing") }
        val onTime = alarms.count { it.optString("timing") == "on_time" }
        val missed = log.count { it.optString("kind") == "missed" }
        val hb = log.count { it.optString("kind") == "heartbeat" }
        val cookieChanges = log.count { it.optJSONObject("cookies")?.optString("changed").orEmpty().isNotEmpty() }
        val rescued = log.count { it.optString("how") == "rescued" }
        val times = alarms.map { it.optLong("at") }.sorted()
        var gap = 0L
        for (i in 1 until times.size) gap = maxOf(gap, times[i] - times[i - 1])
        if (times.isNotEmpty()) gap = maxOf(gap, System.currentTimeMillis() - times.last())
        val expected = if (startedAt > 0) (System.currentTimeMillis() - startedAt) / 3_600_000 else 0
        val checks = log.count { it.has("signedIn") }
        return Stats(alarms.size, onTime, alarms.size - onTime, missed, hb, expected, cookieChanges, rescued, gap, checks)
    }

    private fun render() {
        val s = Store(this)
        val log = RunLog.readAll(this)
        val st = stats(log, s.startedAt)
        content.removeAllViews()

        // Status card
        val status = Ui.card(this)
        when {
            s.signedInAt == 0L -> {
                status.addView(Ui.text(this, "Not signed in yet", 20f, Ui.INK, true))
                status.addView(Ui.text(this, "Set up the phone below, then sign in once with your phone number and code.", 13f, Ui.MUTED))
            }
            s.signedOutAt > 0 -> {
                status.addView(Ui.text(this, "● Signed out after ${Checker.durationText(s.signedOutAt - s.signedInAt)}", 20f, Ui.RED, true))
                status.addView(Ui.text(this, "Signed in ${Ui.time(s.signedInAt)} · gone at ${Ui.time(s.signedOutAt)}", 13f, Ui.MUTED))
            }
            else -> {
                status.addView(Ui.text(this, "● Still signed in", 20f, Ui.GREEN, true))
                status.addView(Ui.text(this, "Signed in ${Ui.time(s.signedInAt)} · ${Checker.durationText(System.currentTimeMillis() - s.signedInAt)} ago", 13f, Ui.MUTED))
            }
        }
        status.addView(Ui.text(this,
            "Last check ${Ui.clock(s.lastCheckAt, true)} · next check ${if (s.started) Ui.clock(s.nextScheduledAt) else "off"}",
            13f, Ui.MUTED))
        val pct = if (st.alarms + st.missed > 0) 100 * st.onTime / (st.alarms + st.missed) else 0
        status.addView(Ui.row(this, "Checks", "${st.checks}"))
        status.addView(Ui.row(this, "Alarm on time (≤ 1 min)", if (st.alarms + st.missed > 0) "$pct %" else "–",
            if (pct >= 98) Ui.GREEN else if (pct >= 90) Ui.AMBER else Ui.RED))
        status.addView(Ui.row(this, "Cookie changes", "${st.cookieChanges}"))
        if (st.rescued > 0) status.addView(Ui.row(this, "Rescued by page reload", "${st.rescued}", Ui.AMBER))
        content.addView(status)

        // Timers
        content.addView(Ui.header(this, "Timers"))
        val timers = Ui.card(this)
        timers.addView(Ui.row(this, "Exact alarm: on time / late / missed", "${st.onTime} / ${st.late} / ${st.missed}",
            if (st.missed == 0 && st.late == 0) Ui.GREEN else Ui.AMBER))
        timers.addView(Ui.row(this, "WorkManager: ran / hours", "${st.heartbeats} / ${st.expectedHours}",
            if (st.expectedHours == 0L || st.heartbeats >= st.expectedHours * 9 / 10) Ui.GREEN else Ui.AMBER))
        timers.addView(Ui.row(this, "Longest gap between alarms", if (st.alarms > 0) Checker.durationText(st.longestGapMs) else "–",
            if (st.longestGapMs > 2 * 3_600_000L) Ui.RED else Ui.INK))
        content.addView(timers)

        // Phone setup
        content.addView(Ui.header(this, "Phone setup"))
        val setup = Ui.card(this)
        setup.addView(Ui.text(this, "These switches decide whether Android lets the app wake up every hour. Tap a line to open its settings.", 13f, Ui.MUTED))
        fun line(label: String, ok: Boolean, action: () -> Unit) =
            setup.addView(Ui.row(this, label, if (ok) "✓ Done" else "Open ›", if (ok) Ui.GREEN else Ui.AMBER, action))
        line("Notifications", PhoneState.notificationsAllowed(this)) { askNotifications() }
        line("Alarms & reminders", PhoneState.exactAlarmsAllowed(this)) { openExactAlarmSettings() }
        line("Battery: Unrestricted", PhoneState.batteryUnrestricted(this)) { openBatterySettings() }
        if (PhoneState.isSamsung()) {
            setup.addView(Ui.row(this, "Samsung: Never sleeping apps", "How ›", Ui.AMBER) { samsungHelp() })
        }
        setup.addView(Ui.text(this,
            "Test plan: week 1 with everything switched on, phone used normally. Week 2: set Battery back to Optimised to see what an ordinary member would get.",
            12f, Ui.MUTED).apply { setPadding(0, Ui.dp(this@MainActivity, 8), 0, 0) })
        content.addView(setup)

        // Actions
        content.addView(Ui.pair(this,
            Ui.button(this, "Check now") { checkNow() },
            Ui.button(this, "Log", primary = false) { startActivity(Intent(this, LogActivity::class.java)) }))
        content.addView(Ui.pair(this,
            Ui.button(this, "Export log", primary = false) { export() },
            Ui.button(this, if (s.signedInAt == 0L) "Sign in" else "Sign in again", primary = s.signedInAt == 0L) {
                startActivity(Intent(this, LoginActivity::class.java))
            }))
        content.addView(Ui.pair(this,
            Ui.button(this, if (s.started) "Pause hourly checks" else "Start hourly checks", primary = false) {
                if (Store(this).started) Scheduler.stop(this) else Scheduler.start(this); render()
            },
            Ui.button(this, "About", primary = false) { about() }))
        content.addView(Ui.text(this, "${PhoneState.device()} · app ${BuildConfigShim.versionName(this)}", 11f, Ui.MUTED).apply {
            setPadding(Ui.dp(this@MainActivity, 4), Ui.dp(this@MainActivity, 14), 0, Ui.dp(this@MainActivity, 20))
        })
    }

    private fun checkNow() {
        ContextCompat.startForegroundService(this,
            Intent(this, CheckService::class.java).putExtra(CheckService.EXTRA_KIND, "manual"))
        Toast.makeText(this, "Checking…", Toast.LENGTH_SHORT).show()
    }

    private fun askNotifications() {
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        else openAppSettings()
    }

    private fun openExactAlarmSettings() {
        if (Build.VERSION.SDK_INT >= 31) {
            runCatching {
                startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$packageName")))
            }.onFailure { openAppSettings() }
        } else Toast.makeText(this, "Always allowed on this Android version.", Toast.LENGTH_SHORT).show()
    }

    @android.annotation.SuppressLint("BatteryLife")
    private fun openBatterySettings() {
        runCatching {
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        }.onFailure { openAppSettings() }
    }

    private fun openAppSettings() {
        startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName")))
    }

    private fun samsungHelp() {
        android.app.AlertDialog.Builder(this)
            .setTitle("Samsung: keep the app awake")
            .setMessage("1. Settings › Battery › Background usage limits.\n" +
                "2. Turn off \"Put unused apps to sleep\", or open \"Never sleeping apps\" and add Session Test.\n" +
                "3. In this app's settings (next button) › Battery, choose Unrestricted.")
            .setPositiveButton("Open app settings") { _, _ -> openAppSettings() }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun export() {
        val f = RunLog.exportFile(this)
        val uri = FileProvider.getUriForFile(this, "$packageName.files", f)
        val send = Intent(Intent.ACTION_SEND)
            .setType("text/plain")
            .putExtra(Intent.EXTRA_STREAM, uri)
            .putExtra(Intent.EXTRA_SUBJECT, "Session Test log")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        startActivity(Intent.createChooser(send, "Send the log"))
    }

    private fun about() {
        android.app.AlertDialog.Builder(this)
            .setTitle("About this test")
            .setMessage("Every full hour an alarm wakes the app. It fetches your studio's calendar the way the Auto-Book " +
                "extension does, then checks you are still signed in. It only reads; it never books or cancels.\n\n" +
                "A second timer (WorkManager) only notes when Android let it run.\n\n" +
                "Nothing leaves the phone except what you send with Export. Cookie values, your phone number " +
                "and codes are never logged.")
            .setPositiveButton("OK", null)
            .show()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        render()
    }
}
