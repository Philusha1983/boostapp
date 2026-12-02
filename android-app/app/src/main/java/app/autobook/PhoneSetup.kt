package app.autobook

import android.app.Activity
import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import org.json.JSONObject

/** The three phone settings on-time booking needs, and the pages that change them. */
object PhoneSetup {
    fun notificationsOn(ctx: Context): Boolean =
        ctx.getSystemService(NotificationManager::class.java)?.areNotificationsEnabled() ?: false

    fun exactAlarmsOn(ctx: Context): Boolean =
        Build.VERSION.SDK_INT < 31 || ctx.getSystemService(AlarmManager::class.java)!!.canScheduleExactAlarms()

    fun batteryUnrestricted(ctx: Context): Boolean =
        ctx.getSystemService(PowerManager::class.java)!!.isIgnoringBatteryOptimizations(ctx.packageName)

    fun state(ctx: Context): JSONObject = JSONObject()
        .put("notifications", notificationsOn(ctx))
        .put("alarms", exactAlarmsOn(ctx))
        .put("battery", batteryUnrestricted(ctx))
        .put("device", "${Build.MANUFACTURER} ${Build.MODEL}, Android ${Build.VERSION.RELEASE}")

    fun fix(a: Activity, which: String) {
        val pkg = Uri.parse("package:" + a.packageName)
        when (which) {
            "notifications" -> {
                if (Build.VERSION.SDK_INT >= 33 && a.checkSelfPermission("android.permission.POST_NOTIFICATIONS") !=
                    android.content.pm.PackageManager.PERMISSION_GRANTED &&
                    !a.getSharedPreferences("setup", 0).getBoolean("askedNotif", false)) {
                    a.getSharedPreferences("setup", 0).edit().putBoolean("askedNotif", true).apply()
                    a.requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 7)
                } else {
                    a.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, a.packageName))
                }
            }
            "alarms" -> if (Build.VERSION.SDK_INT >= 31)
                runCatching { a.startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkg)) }
            "battery" -> runCatching {
                @Suppress("BatteryLife")
                a.startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, pkg))
            }.onFailure { a.startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
            "app" -> a.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg))
        }
    }
}
