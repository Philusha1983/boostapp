package app.autobook.sessiontest

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(
            NotificationChannel(CH_CHECK, "Hourly check (brief)", NotificationManager.IMPORTANCE_MIN).apply {
                description = "Shown for a few seconds while a check runs. Android requires it."
            }
        )
        nm.createNotificationChannel(
            NotificationChannel(CH_ALERT, "Signed out alerts", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "Tells you once when the BoostApp session is gone."
            }
        )
    }

    companion object {
        const val CH_CHECK = "check"
        const val CH_ALERT = "alert"
    }
}
