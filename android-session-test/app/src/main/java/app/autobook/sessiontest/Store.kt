package app.autobook.sessiontest

import android.content.Context
import android.content.SharedPreferences

/** Small key-value state. Everything the app remembers between runs, except the log and the cookies. */
class Store(ctx: Context) {
    private val p: SharedPreferences = ctx.applicationContext.getSharedPreferences("state", Context.MODE_PRIVATE)

    var clientId: String
        get() = p.getString("clientId", "") ?: ""
        set(v) = p.edit().putString("clientId", v).apply()
    var companyNum: String
        get() = p.getString("companyNum", "") ?: ""
        set(v) = p.edit().putString("companyNum", v).apply()
    var getUrl: String
        get() = p.getString("getUrl", "") ?: ""
        set(v) = p.edit().putString("getUrl", v).apply()

    /** When the user signed in inside the app (ms), 0 = never. */
    var signedInAt: Long
        get() = p.getLong("signedInAt", 0)
        set(v) = p.edit().putLong("signedInAt", v).apply()
    /** First check that found the session gone (ms), 0 = still signed in. */
    var signedOutAt: Long
        get() = p.getLong("signedOutAt", 0)
        set(v) = p.edit().putLong("signedOutAt", v).apply()
    /** Result of the last check: 1 signed in, 0 signed out, -1 unknown. */
    var lastSignedIn: Int
        get() = p.getInt("lastSignedIn", -1)
        set(v) = p.edit().putInt("lastSignedIn", v).apply()
    var lastCheckAt: Long
        get() = p.getLong("lastCheckAt", 0)
        set(v) = p.edit().putLong("lastCheckAt", v).apply()

    /** Hourly checks switched on. */
    var started: Boolean
        get() = p.getBoolean("started", false)
        set(v) = p.edit().putBoolean("started", v).apply()
    /** When hourly checks were switched on (ms). */
    var startedAt: Long
        get() = p.getLong("startedAt", 0)
        set(v) = p.edit().putLong("startedAt", v).apply()
    /** The full hour the pending alarm is set for (ms), 0 = none. */
    var nextScheduledAt: Long
        get() = p.getLong("nextScheduledAt", 0)
        set(v) = p.edit().putLong("nextScheduledAt", v).commit().let { }

    /** name -> short fingerprint of each BoostApp cookie value, as JSON. */
    var cookieFingerprints: String
        get() = p.getString("cookieFp", "{}") ?: "{}"
        set(v) = p.edit().putString("cookieFp", v).apply()

    fun clearSession() {
        p.edit().remove("signedInAt").remove("signedOutAt").remove("lastSignedIn").apply()
    }
}
