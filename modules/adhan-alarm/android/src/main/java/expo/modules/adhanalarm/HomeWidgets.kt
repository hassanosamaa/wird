package expo.modules.adhanalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Paint
import android.graphics.RectF
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.Calendar

/**
 * The home screen widgets drawn here rather than in JS: the ones that keep
 * time or answer a tap, which would otherwise wait for the whole app to start
 * behind them, and the ones that share their look.
 */
abstract class HomeWidget : AppWidgetProvider() {
  internal abstract fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long)

  /** What is laid over the picture, and where a tap goes. */
  internal abstract fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long)

  /** A tap on the widget that is answered in place. */
  internal open fun tapped(ctx: Context, what: String) {}

  internal open val layout: Int get() = R.layout.widget_picture

  override fun onUpdate(ctx: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) show(ctx, manager, id)
    HomeWidgets.arm(ctx)
  }

  override fun onAppWidgetOptionsChanged(ctx: Context, manager: AppWidgetManager, id: Int, options: Bundle) = show(ctx, manager, id)

  override fun onReceive(ctx: Context, intent: Intent) {
    if (intent.action != ACTION_TAP) return super.onReceive(ctx, intent)
    tapped(ctx, intent.getStringExtra(EXTRA_WHAT) ?: "")
    HomeWidgets.redraw(ctx, javaClass)
  }

  private fun show(ctx: Context, manager: AppWidgetManager, id: Int) {
    val o = manager.getAppWidgetOptions(id)
    val across = ctx.resources.configuration.screenWidthDp > ctx.resources.configuration.screenHeightDp
    fun size(upright: String, sideways: String, usual: Int) =
      o.getInt(if (across) sideways else upright).takeIf { it > 0 } ?: usual
    val w = size(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 300)
    val h = size(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 150)
    try {
      manager.updateAppWidget(id, render(ctx, w.toFloat(), h.toFloat()))
    } catch (_: Exception) {
      // A launcher that refuses it keeps what it was showing.
    }
  }

  internal fun render(ctx: Context, w: Float, h: Float, now: Long = System.currentTimeMillis()): RemoteViews {
    val data = WidgetData.read(ctx)
    val p = WidgetPainter(ctx, w, h, WidgetData.Look(data.optJSONObject("look")))
    p.card(WidgetData.scene(data, now))
    val v = RemoteViews(ctx.packageName, layout)
    v.setOnClickPendingIntent(R.id.widget_root, open(ctx, ""))
    draw(ctx, p, data, now)
    wire(ctx, v, data, now)
    v.setImageViewBitmap(R.id.widget_picture, p.bitmap)
    return v
  }

  protected fun open(ctx: Context, path: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("islamicaudio://$path")).setPackage(ctx.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(ctx, path.hashCode(), intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  protected fun tap(ctx: Context, what: String): PendingIntent {
    val intent = Intent(ctx, javaClass).setAction(ACTION_TAP).putExtra(EXTRA_WHAT, what)
    return PendingIntent.getBroadcast(ctx, what.hashCode(), intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  }

  /** Nothing to go on yet: the app has not been opened since it was installed, or for weeks. */
  internal fun empty(p: WidgetPainter) {
    p.line("رفيق المسلم", p.w / 2, p.h / 2 - 11, 17f, p.look.gold)
    p.line("افتح التطبيق مرة", p.w / 2, p.h / 2 + 12, 12f, p.look.soft)
  }

  companion object {
    private const val ACTION_TAP = "expo.modules.adhanalarm.WIDGET_TAP"
    private const val EXTRA_WHAT = "what"
  }
}

/** The clock, the two dates, and the next prayer in a mihrab with the time left running down. */
class ClockWidget : HomeWidget() {
  override val layout get() = R.layout.widget_clock

  override fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long) {
    val h = WidgetData.hijri(now)
    val left = p.w * 0.29f
    p.line("${arabic(h.day)} ${WidgetData.monthName(h)} ${arabic(h.year)}", left, p.h * 0.70f, p.h * 0.105f, p.look.text, max = p.w * 0.5f)
    p.line("${WidgetData.weekday(now)}، ${WidgetData.gregorian(now)}", left, p.h * 0.84f, p.h * 0.085f, p.look.soft, max = p.w * 0.5f)
    val r = RectF(p.w * 0.60f, p.h * 0.07f, p.w - p.h * 0.08f, p.h * 0.93f)
    p.mihrab(r, p.look.chip, p.look.gold)
    val next = WidgetData.next(data, now)
    if (next == null) {
      p.line("افتح التطبيق", r.centerX(), r.centerY(), 13f, p.look.soft, max = r.width() - 16)
      return
    }
    p.star(r.centerX(), p.h * 0.235f, p.h * 0.03f, p.look.gold)
    p.line("الصلاة الجاية", r.centerX(), p.h * 0.33f, p.h * 0.07f, p.look.soft, max = r.width() - 18)
    p.line(next.name, r.centerX(), p.h * 0.47f, p.h * 0.17f, p.look.gold, max = r.width() - 18)
    p.line(next.time, r.centerX(), p.h * 0.64f, p.h * 0.105f, p.look.text, max = r.width() - 18)
  }

  override fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long) {
    val look = WidgetData.Look(data.optJSONObject("look"))
    v.setTextColor(R.id.widget_clock, look.text)
    v.setTextColor(R.id.widget_left, look.text)
    v.setOnClickPendingIntent(R.id.widget_root, open(ctx, "prayer"))
    val next = WidgetData.next(data, now)
    v.setViewVisibility(R.id.widget_left, if (next == null) View.INVISIBLE else View.VISIBLE)
    if (next != null) {
      // The chronometer counts on the boot clock, not the wall clock.
      v.setChronometer(R.id.widget_left, SystemClock.elapsedRealtime() + (next.at - now), null, true)
      v.setChronometerCountDown(R.id.widget_left, true)
    }
  }
}

/** The day's five prayers, each marked with a tap in its own hour. */
class PrayedWidget : HomeWidget() {
  override fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long) {
    val today = WidgetData.today(data, now)
    if (today.isEmpty()) return empty(p)
    val marks = WidgetData.marks(ctx, data)
    val cell = (p.w - 16) / 5
    val r = minOf(cell * 0.36f, p.h * 0.27f)
    for ((i, prayer) in today.withIndex()) {
      val x = p.w - 8 - cell * (i + 0.5f)
      val y = p.h * 0.40f
      val done = marks and (1 shl i) != 0
      val open = WidgetData.canMark(today, i, now)
      if (done) {
        p.star(x, y, r, p.look.gold)
        p.tick(x, y, r, p.look.onGold)
      } else {
        p.star(x, y, r, if (open) p.look.gold else p.faded(p.look.soft, if (p.look.pictured) 0.75f else 0.5f), hollow = true)
      }
      p.line(prayer.name, x, p.h * 0.80f, minOf(15f, p.h * 0.17f), if (done || open) p.look.text else p.look.soft, max = cell - 4)
    }
  }

  override fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long) {
    if (WidgetData.today(data, now).isEmpty()) return
    v.setViewVisibility(R.id.widget_five, View.VISIBLE)
    val cells = listOf(R.id.widget_1, R.id.widget_2, R.id.widget_3, R.id.widget_4, R.id.widget_5)
    cells.forEachIndexed { i, cell -> v.setOnClickPendingIntent(cell, tap(ctx, "$i")) }
  }

  override fun tapped(ctx: Context, what: String) {
    WidgetData.toggleMark(ctx, what.toIntOrNull() ?: return)
  }
}

/** The beads: a tap anywhere counts one, on the dhikr the app's own beads are on. */
class TasbihWidget : HomeWidget() {
  override fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long) {
    val b = WidgetData.beads(ctx, data) ?: return empty(p)
    val small = minOf(p.w, p.h) < 140
    val r = minOf(p.w, p.h) * (if (small) 0.37f else 0.40f)
    val x = p.w / 2
    val y = p.h / 2 + minOf(p.h * 0.02f, 4f)
    p.beads(x, y, r, minOf(1f, b.count.toFloat() / b.target))
    p.line(arabic(b.count), x, y - r * 0.24f, r * 0.62f, if (b.count >= b.target) p.look.gold else p.look.text, max = r * 1.5f)
    p.paragraph(b.text, RectF(x - r * 0.76f, y + r * 0.08f, x + r * 0.76f, y + r * 0.58f), r * 0.24f, 9f, p.look.text, p.naskh, 0.9f)
    if (small) p.again(16f, 16f, 5f, p.look.soft) else p.again(20f, 20f, 7f, p.look.soft)
  }

  override fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long) {
    if (WidgetData.beads(ctx, data) == null) return
    v.setOnClickPendingIntent(R.id.widget_root, tap(ctx, "count"))
    v.setViewVisibility(R.id.widget_corner, View.VISIBLE)
    v.setOnClickPendingIntent(R.id.widget_corner, tap(ctx, "again"))
  }

  override fun tapped(ctx: Context, what: String) = WidgetData.setBeads(ctx) { if (what == "again") 0 else it + 1 }
}

/** The morning's adhkar or the evening's, one at a time; a tap brings the next. */
class AdhkarWidget : HomeWidget() {
  override fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long) {
    val a = WidgetData.adhkar(ctx, data, now) ?: return empty(p)
    val n = a.items.length()
    p.star(p.w - 22, 23f, 7f, p.look.gold)
    p.line(a.title, p.w - 36, 23f, 15f, p.look.gold, Paint.Align.RIGHT, max = p.w * 0.6f)
    if (a.index >= n) {
      p.line("تقبّل الله منك", p.w / 2, p.h / 2 - 2, 20f, p.look.text)
      p.line("خلصت ${a.title}", p.w / 2, p.h / 2 + 24, 13f, p.look.soft)
      return
    }
    p.line("${arabic(a.index + 1)} / ${arabic(n)}", 16f, 23f, 13f, p.look.soft, Paint.Align.LEFT)
    val item = a.items.getJSONObject(a.index)
    val whole = p.paragraph(item.optString("t"), RectF(16f, 40f, p.w - 16, p.h - 34), 20f, 11.5f, p.look.text, p.naskh)
    p.line(times(item.optInt("n", 1)), p.w - 16, p.h - 20, 13f, p.look.text, Paint.Align.RIGHT)
    // One too long for the widget is not shown as if it were all of it.
    p.line(if (whole) "اضغط للي بعده" else "الذكر أطول من كده · افتحه من العنوان", 16f, p.h - 20, 12f, p.look.soft, Paint.Align.LEFT, max = p.w * 0.62f)
  }

  private fun times(n: Int) = when {
    n <= 1 -> "مرة واحدة"
    n == 2 -> "مرتين"
    n <= 10 -> "${arabic(n)} مرات"
    else -> "${arabic(n)} مرة"
  }

  override fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long) {
    val a = WidgetData.adhkar(ctx, data, now) ?: return
    v.setOnClickPendingIntent(R.id.widget_root, tap(ctx, "next"))
    v.setViewVisibility(R.id.widget_top, View.VISIBLE)
    v.setOnClickPendingIntent(R.id.widget_top, open(ctx, a.uri))
  }

  override fun tapped(ctx: Context, what: String) = WidgetData.nextDhikr(ctx)
}

/** A short ayah, another after every prayer; a tap opens it in the mushaf. */
class AyahWidget : HomeWidget() {
  override fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long) {
    val a = WidgetData.ayah(data, now) ?: return empty(p)
    p.star(18f, p.h / 2, 5f, p.look.gold)
    p.star(p.w - 18, p.h / 2, 5f, p.look.gold)
    p.paragraph(a.text, RectF(32f, 10f, p.w - 32, p.h - 28), 26f, 12f, p.look.text, p.quran)
    p.line(a.ref, p.w / 2, p.h - 17, 12f, p.look.soft)
  }

  override fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long) {
    WidgetData.ayah(data, now)?.let { v.setOnClickPendingIntent(R.id.widget_root, open(ctx, it.uri)) }
  }
}

/** The days left to the three seasons nearest. */
class SeasonsWidget : HomeWidget() {
  override fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long) {
    val h = WidgetData.hijri(now)
    p.line("المواسم الجاية", p.w - 16, 23f, 15f, p.look.gold, Paint.Align.RIGHT, max = p.w * 0.5f)
    p.line("${arabic(h.day)} ${WidgetData.monthName(h)}", 16f, 23f, 12f, p.look.soft, Paint.Align.LEFT, max = p.w * 0.4f)
    val gap = 8f
    val cell = (p.w - 28 - gap * 2) / 3
    val top = 42f
    val tall = p.h - top - 14
    for ((i, s) in WidgetData.seasons(now, 3).withIndex()) {
      val right = p.w - 14 - i * (cell + gap)
      val near = i == 0
      val r = RectF(right - cell, top, right, top + tall)
      p.box(r, minOf(20f, cell / 2.6f), if (near) p.look.gold else p.look.chip, if (near) null else p.look.border)
      val ink = if (near) p.look.onGold else p.look.text
      p.line(s.name, r.centerX(), r.top + tall * 0.20f, minOf(13f, tall * 0.17f), ink, max = cell - 10)
      if (s.days == 0) {
        p.line("النهارده", r.centerX(), r.top + tall * 0.55f, 16f, ink, max = cell - 10)
      } else {
        p.line(arabic(s.days), r.centerX(), r.top + tall * 0.52f, minOf(34f, tall * 0.42f), ink, max = cell - 12)
        p.line(WidgetData.daysWord(s.days), r.centerX(), r.top + tall * 0.83f, minOf(12f, tall * 0.15f), if (near) ink else p.look.soft, max = cell - 10)
      }
    }
  }

  override fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long) {}
}

/** The next day whose fast is a sunnah. */
class FastWidget : HomeWidget() {
  override fun draw(ctx: Context, p: WidgetPainter, data: JSONObject, now: Long) {
    val f = WidgetData.nextFast(data, now) ?: return empty(p)
    val h = WidgetData.hijri(f.at)
    val x = p.w / 2
    p.line("صيام التطوّع الجاي", x, p.h * 0.16f, minOf(13f, p.h * 0.09f), p.look.soft)
    p.line(f.name, x, p.h * 0.36f, minOf(26f, p.h * 0.18f), p.look.gold)
    val left = when (f.days) { 0 -> "النهارده"; 1 -> "بكرة"; 2 -> "بعد يومين"; else -> "بعد ${arabic(f.days)} ${WidgetData.daysWord(f.days)}" }
    p.line(left, x, p.h * 0.56f, minOf(18f, p.h * 0.13f), p.look.text)
    // The sun on its horizon: the hour a fast is broken at.
    val line = p.h * 0.79f
    val r = minOf(p.h * 0.09f, 15f)
    p.c.save()
    p.c.clipRect(0f, 0f, p.w, line)
    p.c.drawCircle(x, line, r, p.filled(p.look.gold))
    p.c.restore()
    p.c.drawRect(p.w * 0.14f, line, p.w * 0.86f, line + 1, p.filled(p.look.border))
    p.line("${WidgetData.weekday(f.at)} · ${arabic(h.day)} ${WidgetData.monthName(h)}", x, p.h * 0.89f, minOf(12f, p.h * 0.085f), p.look.soft)
  }

  override fun wire(ctx: Context, v: RemoteViews, data: JSONObject, now: Long) {
    v.setOnClickPendingIntent(R.id.widget_root, open(ctx, "sunan"))
  }
}

/** All of them together: drawn again when the app hands over news, and as each prayer comes in. */
object HomeWidgets {
  const val ACTION_TURN = "expo.modules.adhanalarm.WIDGETS_TURN"
  private const val REQUEST = 7304

  private val ALL: Map<String, Class<out HomeWidget>> = mapOf(
    "clock" to ClockWidget::class.java,
    "prayed" to PrayedWidget::class.java,
    "tasbih" to TasbihWidget::class.java,
    "adhkar" to AdhkarWidget::class.java,
    "ayah" to AyahWidget::class.java,
    "seasons" to SeasonsWidget::class.java,
    "fast" to FastWidget::class.java,
  )

  private fun ids(ctx: Context, kind: Class<out HomeWidget>): IntArray =
    AppWidgetManager.getInstance(ctx)?.getAppWidgetIds(ComponentName(ctx, kind)) ?: IntArray(0)

  fun redraw(ctx: Context, kind: Class<out HomeWidget>) {
    val manager = AppWidgetManager.getInstance(ctx) ?: return
    val ids = ids(ctx, kind)
    if (ids.isNotEmpty()) kind.getDeclaredConstructor().newInstance().onUpdate(ctx, manager, ids)
  }

  fun setData(ctx: Context, json: String) {
    WidgetData.write(ctx, json)
    for (kind in ALL.values) redraw(ctx, kind)
  }

  /** The launcher's own «add this widget?» prompt. False where it has none. */
  fun pin(ctx: Context, name: String): Boolean {
    val kind = ALL[name] ?: return false
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
    val manager = AppWidgetManager.getInstance(ctx) ?: return false
    return manager.isRequestPinAppWidgetSupported && manager.requestPinAppWidget(ComponentName(ctx, kind), null, null)
  }

  /**
   * Wakes them when they next change: a prayer coming in, or midnight. One
   * alarm for all of them, and none when none is on the home screen.
   */
  fun arm(ctx: Context) {
    if (ALL.values.none { ids(ctx, it).isNotEmpty() }) return
    val now = System.currentTimeMillis()
    val midnight = Calendar.getInstance().apply {
      timeInMillis = now
      add(Calendar.DAY_OF_YEAR, 1)
      set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 1); set(Calendar.MILLISECOND, 0)
    }.timeInMillis
    val at = minOf(midnight, WidgetData.next(WidgetData.read(ctx), now)?.at ?: midnight)
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pi = PendingIntent.getBroadcast(
      ctx, REQUEST, Intent(ctx, AlarmReceiver::class.java).setAction(ACTION_TURN),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
    try {
      if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
      else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    } catch (_: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }
  }
}
