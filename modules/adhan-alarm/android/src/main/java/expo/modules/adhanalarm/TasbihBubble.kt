package expo.modules.adhanalarm

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.provider.Settings
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject
import kotlin.math.abs

/**
 * The beads, small, over every other app: the black-and-gold ring counter
 * — the dhikr's words and the count on its screen, the big gold button
 * counts one more. Dragged anywhere by its body; × at the top right (or
 * the small button) puts it away, «فتح» at the top left goes back to the
 * tasbih in the app.
 *
 * Left on «تلقائي» in the app, it counts by itself at the same pace; the big
 * button then stops it and starts it again, as a tap does in the app.
 *
 * The count is kept on disk with every bead, so it is never lost: the app
 * takes it back (and the bubble away) when it comes to the front again.
 * A visible overlay keeps the process perceptible, so no service is needed.
 */
object TasbihBubble {
  private const val PREFS = "tasbih_bubble"
  private val main = Handler(Looper.getMainLooper())
  private var view: View? = null
  private var lcd: TextView? = null
  /** The thin line over the count: the dhikr, or that the auto beads are stopped. */
  private var line: TextView? = null
  /** The auto beads' next count, while they run. */
  private var beat: Runnable? = null

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun canDraw(ctx: Context): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx)

  fun openSettings(ctx: Context) {
    val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + ctx.packageName))
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try { ctx.startActivity(intent) } catch (_: Exception) {}
  }

  /** `json`: `{ id, text, count, target, day, paceMs }`; `paceMs` above 0 counts by itself. False without the permission. */
  fun show(ctx: Context, json: String): Boolean {
    if (!canDraw(ctx)) return false
    val o = try { JSONObject(json) } catch (_: Exception) { return false }
    prefs(ctx).edit()
      .putString("id", o.optString("id"))
      .putString("text", o.optString("text"))
      .putInt("count", o.optInt("count"))
      .putInt("target", o.optInt("target"))
      .putString("day", o.optString("day"))
      .putInt("paceMs", o.optInt("paceMs"))
      .putBoolean("held", false)
      .putBoolean("live", true)
      .apply()
    val app = ctx.applicationContext
    main.post { attach(app); runAuto(app) }
    return true
  }

  /** The bubble's state as the app left it plus whatever was counted since, as JSON; and the bubble taken away. */
  fun take(ctx: Context): String? {
    val p = prefs(ctx)
    val out = if (p.getBoolean("live", false) || p.contains("id")) JSONObject()
      .put("id", p.getString("id", ""))
      .put("count", p.getInt("count", 0))
      .put("day", p.getString("day", ""))
      .put("held", p.getBoolean("held", false))
      .toString() else null
    p.edit().remove("id").remove("text").remove("count").remove("target").remove("day").remove("paceMs").remove("held").putBoolean("live", false).apply()
    main.post { detach(ctx.applicationContext) }
    return out
  }

  private fun dp(ctx: Context, v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, ctx.resources.displayMetrics).toInt()

  private fun arabic(n: Int): String = n.toString().map { if (it in '0'..'9') '٠' + (it - '0') else it }.joinToString("")

  private fun screenText(ctx: Context): String {
    val p = prefs(ctx)
    val count = p.getInt("count", 0)
    val target = p.getInt("target", 0)
    return if (target in 1..count) "${arabic(count)} ✓" else arabic(count)
  }

  /** A see-through hit area that darkens a little while held, so the gold under it seems to go down. */
  private fun press(oval: Boolean): StateListDrawable {
    fun shade(c: Int) = GradientDrawable().apply {
      shape = if (oval) GradientDrawable.OVAL else GradientDrawable.RECTANGLE
      cornerRadius = if (oval) 0f else 8f
      setColor(c)
    }
    return StateListDrawable().apply {
      addState(intArrayOf(android.R.attr.state_pressed), shade(Color.parseColor("#55000000")))
      addState(intArrayOf(), shade(Color.TRANSPARENT))
    }
  }

  @SuppressLint("ClickableViewAccessibility")
  private fun attach(ctx: Context) {
    if (view != null) { lcd?.text = screenText(ctx); return }
    val wm = ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager
    val p = prefs(ctx)
    val gold = Color.parseColor("#E9CD7A")

    // The black-and-gold ring counter, drawn once as a picture (res/drawable-nodpi,
    // drawn at 1052×1318 units). Everything that
    // lives on it is placed in those units, scaled to the body's width.
    val bodyW = dp(ctx, 120f)
    val bodyH = bodyW * 1318 / 1052
    fun u(v: Int) = v * bodyW / 1052
    fun at(x: Int, y: Int, w: Int, h: Int) = FrameLayout.LayoutParams(u(w), u(h)).apply {
      gravity = Gravity.TOP or Gravity.LEFT // places on a picture: physical, not mirrored
      leftMargin = u(x); topMargin = u(y)
    }
    val body = FrameLayout(ctx).apply {
      setBackgroundResource(R.drawable.tasbih_counter_gold)
      elevation = dp(ctx, 8f).toFloat()
    }

    // The screen: the dhikr's words in a thin line at the top, the count filling
    // the rest. Heights fixed in dp so neither pushes the other out of the glass.
    val screen = LinearLayout(ctx).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setPadding(u(24), u(10), u(24), u(8))
    }
    val words = TextView(ctx).apply {
      text = p.getString("text", "")
      setTextColor(gold)
      alpha = 0.8f
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, 7.5f)
      maxLines = 1
      ellipsize = TextUtils.TruncateAt.END
      gravity = Gravity.CENTER
      includeFontPadding = false
      typeface = Typeface.DEFAULT_BOLD
    }
    line = words
    screen.addView(words, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(ctx, 11f)))
    val counter = TextView(ctx).apply {
      text = screenText(ctx)
      setTextColor(Color.parseColor("#FBE9A0"))
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, 17f)
      typeface = Typeface.create("sans-serif-condensed", Typeface.BOLD)
      gravity = Gravity.CENTER
      includeFontPadding = false
      maxLines = 1
      setShadowLayer(dp(ctx, 4f).toFloat(), 0f, 0f, Color.parseColor("#99D9B55E"))
    }
    lcd = counter
    screen.addView(counter, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
    body.addView(screen, at(162, 241, 734, 285))

    // The small button puts the beads away too; the big one counts.
    body.addView(View(ctx).apply {
      background = press(true)
      contentDescription = "إخفاء"
      setOnClickListener { hideKeepingCount(ctx) }
    }, at(777 - 66, 751 - 66, 132, 132))
    body.addView(View(ctx).apply {
      background = press(true)
      contentDescription = "سبّح"
      setOnClickListener { v -> press(ctx, v) }
    }, at(526 - 200, 982 - 200, 400, 400))

    // Over the top corners, half off the body: «فتح» on the left, × on the right.
    val pad = dp(ctx, 6f)
    val top = dp(ctx, 10f)
    val chipH = dp(ctx, 22f)
    fun chip(oval: Boolean) = StateListDrawable().apply {
      fun face(fill: String) = GradientDrawable().apply {
        if (oval) shape = GradientDrawable.OVAL else cornerRadius = chipH / 2f
        setColor(Color.parseColor(fill))
        setStroke(dp(ctx, 1.5f), gold)
      }
      addState(intArrayOf(android.R.attr.state_pressed), face("#2A2418"))
      addState(intArrayOf(), face("#0B0A08"))
    }
    val frame = FrameLayout(ctx).apply { setPadding(0, 0, 0, dp(ctx, 10f)) }
    frame.addView(body, FrameLayout.LayoutParams(bodyW, bodyH).apply {
      gravity = Gravity.TOP or Gravity.LEFT
      leftMargin = pad; topMargin = top; rightMargin = pad
    })
    frame.addView(TextView(ctx).apply {
      text = "فتح"
      setTextColor(gold)
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, 10f)
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      includeFontPadding = false
      setPadding(dp(ctx, 10f), 0, dp(ctx, 10f), 0)
      background = chip(false)
      elevation = dp(ctx, 10f).toFloat()
      contentDescription = "فتح السبحة في التطبيق"
      setOnClickListener { openApp(ctx) }
    }, FrameLayout.LayoutParams(FrameLayout.LayoutParams.WRAP_CONTENT, chipH).apply {
      gravity = Gravity.TOP or Gravity.LEFT
      leftMargin = 0; topMargin = 0
    })
    frame.addView(TextView(ctx).apply {
      text = "✕"
      setTextColor(gold)
      setTextSize(TypedValue.COMPLEX_UNIT_DIP, 11f)
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      includeFontPadding = false
      background = chip(true)
      elevation = dp(ctx, 10f).toFloat()
      contentDescription = "إخفاء"
      setOnClickListener { hideKeepingCount(ctx) }
    }, FrameLayout.LayoutParams(chipH, chipH).apply {
      gravity = Gravity.TOP or Gravity.LEFT
      leftMargin = pad + bodyW + pad - chipH; topMargin = 0
    })

    @Suppress("DEPRECATION")
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY else WindowManager.LayoutParams.TYPE_PHONE
    val lp = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      type,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = p.getInt("x", dp(ctx, 16f))
      y = p.getInt("y", dp(ctx, 160f))
    }

    // Dragged by its body; a touch that barely moves is left to the buttons.
    var downX = 0f; var downY = 0f; var startX = 0; var startY = 0; var moved = false
    body.setOnTouchListener { _, e ->
      when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> { downX = e.rawX; downY = e.rawY; startX = lp.x; startY = lp.y; moved = false; true }
        MotionEvent.ACTION_MOVE -> {
          val dx = e.rawX - downX; val dy = e.rawY - downY
          if (moved || abs(dx) > dp(ctx, 6f) || abs(dy) > dp(ctx, 6f)) {
            moved = true
            lp.x = startX + dx.toInt(); lp.y = startY + dy.toInt()
            try { wm.updateViewLayout(frame, lp) } catch (_: Exception) {}
          }
          true
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          if (moved) prefs(ctx).edit().putInt("x", lp.x).putInt("y", lp.y).apply()
          true
        }
        else -> false
      }
    }

    try {
      wm.addView(frame, lp)
      view = frame
    } catch (_: Exception) {
      view = null; lcd = null; line = null
    }
  }

  /** Whether it counts by itself and has not reached the target yet. */
  private fun auto(ctx: Context): Boolean {
    val p = prefs(ctx)
    return p.getInt("paceMs", 0) > 0 && p.getInt("count", 0) < p.getInt("target", 0)
  }

  /** The big button: one more; or, counting by itself, stop and carry on. */
  private fun press(ctx: Context, v: View) {
    if (!auto(ctx)) { count(ctx, v); return }
    val p = prefs(ctx)
    p.edit().putBoolean("held", !p.getBoolean("held", false)).apply()
    v.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
    runAuto(ctx)
  }

  private fun stopAuto() {
    beat?.let { main.removeCallbacks(it) }
    beat = null
    view?.keepScreenOn = false
  }

  /** Starts the counting, or stops it, as things now stand. The screen stays lit while it counts, as in the app. */
  private fun runAuto(ctx: Context) {
    stopAuto()
    val p = prefs(ctx)
    val held = p.getBoolean("held", false) && auto(ctx)
    line?.text = if (held) "متوقّف · دوس تكمّل" else p.getString("text", "")
    val shown = view ?: return
    if (held || !auto(ctx)) return
    shown.keepScreenOn = true
    val pace = p.getInt("paceMs", 0).coerceAtLeast(500).toLong()
    val next = object : Runnable {
      override fun run() {
        if (view == null) return
        // The screen put off: nobody is saying it, so nothing is counted.
        val power = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        if (power.isInteractive) {
          val now = p.getInt("count", 0) + 1
          p.edit().putInt("count", now).apply()
          lcd?.text = screenText(ctx)
          if (!auto(ctx)) {
            stopAuto()
            shown.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
            return
          }
        }
        main.postDelayed(this, pace)
      }
    }
    beat = next
    main.postDelayed(next, pace)
  }

  private fun count(ctx: Context, v: View) {
    val p = prefs(ctx)
    val next = p.getInt("count", 0) + 1
    p.edit().putInt("count", next).apply()
    lcd?.text = screenText(ctx)
    val target = p.getInt("target", 0)
    v.performHapticFeedback(if (next == target) HapticFeedbackConstants.LONG_PRESS else HapticFeedbackConstants.VIRTUAL_KEY)
  }

  /** «×»: the bubble goes, the count stays on disk for the app to take back. */
  private fun hideKeepingCount(ctx: Context) {
    val p = prefs(ctx)
    // Put away while counting by itself: the app comes back to it stopped.
    p.edit().putBoolean("live", false).putBoolean("held", p.getInt("paceMs", 0) > 0).apply()
    detach(ctx)
  }

  private fun openApp(ctx: Context) {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("islamicaudio://tasbih"))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    try { ctx.startActivity(intent) } catch (_: Exception) {
      ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let {
        it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try { ctx.startActivity(it) } catch (_: Exception) {}
      }
    }
  }

  private fun detach(ctx: Context) {
    stopAuto()
    val v = view ?: return
    try { (ctx.getSystemService(Context.WINDOW_SERVICE) as WindowManager).removeView(v) } catch (_: Exception) {}
    view = null
    lcd = null
    line = null
  }
}
