package app.autobook.sessiontest

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView

/** Tiny view helpers so the screens can be built in code without layout files. */
object Ui {
    val GREEN = Color.parseColor("#00A87A")
    val INK = Color.parseColor("#1D2330")
    val MUTED = Color.parseColor("#6B7280")
    val RED = Color.parseColor("#C0392B")
    val AMBER = Color.parseColor("#B07000")
    val BG = Color.parseColor("#F4F5F7")

    fun dp(ctx: Context, v: Int) = (v * ctx.resources.displayMetrics.density).toInt()

    fun column(ctx: Context, padDp: Int = 0) = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        val p = dp(ctx, padDp); setPadding(p, p, p, p)
    }

    fun card(ctx: Context) = column(ctx, 14).apply {
        background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(ctx, 14).toFloat() }
        layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(ctx, 10) }
    }

    fun text(ctx: Context, s: CharSequence, sizeSp: Float = 14f, color: Int = INK, bold: Boolean = false) =
        TextView(ctx).apply {
            text = s; textSize = sizeSp; setTextColor(color)
            if (bold) typeface = Typeface.DEFAULT_BOLD
            setLineSpacing(0f, 1.15f)
        }

    fun header(ctx: Context, s: String) = text(ctx, s.uppercase(), 11f, MUTED, true).apply {
        setPadding(dp(ctx, 4), dp(ctx, 16), 0, 0)
    }

    /** Label on the left, value on the right. */
    fun row(ctx: Context, label: String, value: CharSequence, valueColor: Int = INK, onClick: (() -> Unit)? = null): View =
        LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(ctx, 7), 0, dp(ctx, 7))
            addView(text(ctx, label, 14f), LinearLayout.LayoutParams(0, -2, 1f))
            addView(text(ctx, value, 14f, valueColor, true))
            if (onClick != null) setOnClickListener { onClick() }
        }

    fun button(ctx: Context, label: String, primary: Boolean = true, onClick: () -> Unit) = Button(ctx).apply {
        text = label
        isAllCaps = false
        textSize = 14f
        setTextColor(if (primary) Color.WHITE else GREEN)
        background = GradientDrawable().apply {
            setColor(if (primary) GREEN else Color.WHITE)
            cornerRadius = dp(ctx, 22).toFloat()
            if (!primary) setStroke(dp(ctx, 2), GREEN)
        }
        setOnClickListener { onClick() }
    }

    /** Two buttons side by side. */
    fun pair(ctx: Context, a: Button, b: Button) = LinearLayout(ctx).apply {
        orientation = LinearLayout.HORIZONTAL
        layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(ctx, 10) }
        addView(a, LinearLayout.LayoutParams(0, dp(ctx, 46), 1f).apply { marginEnd = dp(ctx, 5) })
        addView(b, LinearLayout.LayoutParams(0, dp(ctx, 46), 1f).apply { marginStart = dp(ctx, 5) })
    }

    fun time(ms: Long): String =
        if (ms <= 0) "–" else java.text.SimpleDateFormat("d MMM, HH:mm", java.util.Locale.UK).format(java.util.Date(ms))

    fun clock(ms: Long, seconds: Boolean = false): String =
        if (ms <= 0) "–" else java.text.SimpleDateFormat(if (seconds) "HH:mm:ss" else "HH:mm", java.util.Locale.UK).format(java.util.Date(ms))
}
