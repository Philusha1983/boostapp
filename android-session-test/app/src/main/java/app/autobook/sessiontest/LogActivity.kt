package app.autobook.sessiontest

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONObject

/** One row per event, newest first. Tap a row for the raw JSON. */
class LogActivity : Activity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val list = Ui.column(this, 12)
        val card = Ui.card(this)
        list.addView(card)
        setContentView(ScrollView(this).apply { setBackgroundColor(Ui.BG); fitsSystemWindows = true; addView(list) })

        val events = RunLog.readAll(this).sortedByDescending { it.optLong("at") }.take(600)
        if (events.isEmpty()) card.addView(Ui.text(this, "Nothing logged yet.", 14f, Ui.MUTED))
        events.forEach { card.addView(row(it)) }
    }

    private data class Chip(val label: String, val fg: Int, val bg: Int)

    private val ok = Chip("on time", Color.parseColor("#008A64"), Color.parseColor("#E3F6EF"))
    private val late = Chip("late", Color.parseColor("#9A6100"), Color.parseColor("#FDF1DC"))
    private val bad = Chip("missed", Ui.RED, Color.parseColor("#FBE4E1"))
    private val info = Chip("", Color.parseColor("#2F55B5"), Color.parseColor("#E8EEFC"))
    private val grey = Chip("", Ui.MUTED, Color.parseColor("#EEF0F3"))

    private fun describe(e: JSONObject): Triple<String, String, Chip> {
        val kind = e.optString("kind")
        val phone = e.optJSONObject("phone")
        val ph = if (phone == null) "" else listOfNotNull(
            if (phone.optBoolean("doze")) "Doze" else null,
            if (phone.optBoolean("saver")) "battery saver" else null,
            "${phone.optInt("battery")}%",
            if (phone.optBoolean("charging")) "charging" else null,
            phone.optString("net")
        ).joinToString(" · ")
        val delay = if (e.has("delayMs")) "alarm +${fmtDelay(e.optLong("delayMs"))}" else null
        val changed = e.optJSONObject("cookies")?.optString("changed").orEmpty()
        val classes = e.optJSONObject("calendar")?.opt("classes")
        val signed = when {
            !e.has("signedIn") || e.isNull("signedIn") -> null
            e.optString("how") == "rescued" -> "Signed in after page reload"
            e.optBoolean("signedIn") -> "Signed in"
            e.optString("how") == "offline" -> "No network"
            else -> "Signed out"
        }
        return when (kind) {
            "alarm", "manual" -> {
                val title = listOfNotNull(signed ?: e.optString("note").ifEmpty { e.optString("error").ifEmpty { null } },
                    if (classes is Int) "$classes classes" else null).joinToString(" · ")
                val sub = listOfNotNull(if (kind == "manual") "manual check" else delay,
                    if (changed.isNotEmpty()) "cookie refreshed: $changed" else null, ph.ifEmpty { null }).joinToString(" · ")
                val chip = when {
                    e.has("error") -> bad.copy(label = "error")
                    signed == "Signed out" -> bad.copy(label = "signed out")
                    e.optString("how") == "rescued" -> info.copy(label = "rescued")
                    changed.isNotEmpty() -> info.copy(label = "↻ cookie")
                    kind == "manual" -> grey.copy(label = "manual")
                    e.optString("timing") == "late" -> late
                    else -> ok
                }
                Triple(title.ifEmpty { "Check" }, sub, chip)
            }
            "missed" -> Triple("No run", "noticed by ${e.optString("noticedBy")} at ${Ui.clock(e.optLong("noticedAt"))}", bad)
            "heartbeat" -> Triple("WorkManager ran", ph, grey.copy(label = "heartbeat"))
            "signin" -> Triple("Signed in in the app", "cookies: ${e.optJSONObject("cookies")?.optString("names")}", info.copy(label = "sign-in"))
            "timeout" -> Triple("Check stopped by Android", e.optString("note"), bad.copy(label = "timeout"))
            else -> Triple(kind.replaceFirstChar { it.uppercase() }, ph, grey.copy(label = kind))
        }
    }

    private fun fmtDelay(ms: Long): String = when {
        ms < 0 -> "${ms / 1000} s"
        ms < 120_000 -> "${ms / 1000} s"
        ms < 7_200_000 -> "${ms / 60_000} min"
        else -> Checker.durationText(ms)
    }

    private fun row(e: JSONObject): LinearLayout {
        val (title, sub, chip) = describe(e)
        val at = if (e.optString("kind") == "missed") e.optLong("scheduled") else e.optLong("at")
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            val p = Ui.dp(this@LogActivity, 8); setPadding(0, p, 0, p)
            addView(Ui.column(this@LogActivity).apply {
                addView(Ui.text(this@LogActivity, Ui.clock(at), 14f, Ui.INK, true))
                addView(Ui.text(this@LogActivity, java.text.SimpleDateFormat("d MMM", java.util.Locale.UK).format(java.util.Date(at)), 11f, Ui.MUTED))
            }, LinearLayout.LayoutParams(Ui.dp(this@LogActivity, 58), -2))
            addView(Ui.column(this@LogActivity).apply {
                addView(Ui.text(this@LogActivity, title, 13.5f))
                if (sub.isNotEmpty()) addView(Ui.text(this@LogActivity, sub, 11.5f, Ui.MUTED))
            }, LinearLayout.LayoutParams(0, -2, 1f))
            addView(TextView(this@LogActivity).apply {
                text = chip.label; textSize = 11f; setTextColor(chip.fg)
                val px = Ui.dp(this@LogActivity, 8); setPadding(px, px / 3, px, px / 3)
                background = GradientDrawable().apply { setColor(chip.bg); cornerRadius = Ui.dp(this@LogActivity, 10).toFloat() }
            })
            setOnClickListener {
                AlertDialog.Builder(this@LogActivity).setMessage(e.toString(2)).setPositiveButton("Close", null).show()
            }
        }
    }
}
