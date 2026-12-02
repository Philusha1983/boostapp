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

/** After a reboot or an app update, put the jobs back. */
class SystemReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Alarms.schedule(context.applicationContext)
    }
}
