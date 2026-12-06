package app.autobook

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Notifier.channels(this)
        Engine.init(this)
        Alarms.schedule(this)
    }
}

/** After a reboot, an app update, a clock change or the alarm permission changing, put the jobs and alarms back. */
class SystemReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Alarms.schedule(context.applicationContext)
    }
}
