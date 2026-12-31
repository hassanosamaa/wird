package expo.modules.adhanalarm

import android.content.Context
import android.graphics.Color
import android.icu.util.ULocale
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/** ٠-٩, whatever the phone's own digits are. */
internal fun arabic(n: Any): String = n.toString().map { if (it in '0'..'9') '٠' + (it - '0') else it }.joinToString("")

/**
 * What the home screen widgets read (HomeWidgets), on disk so they are right
 * with the app closed. The app writes `data` whole (setData); the taps made on
 * a widget are kept apart, under `taps`, until the app comes and takes them.
 */
internal object WidgetData {
  private const val PREFS = "home_widgets"
  private const val DATA = "data"
  private const val TAPS = "taps"

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun dayKey(at: Long = System.currentTimeMillis()): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(at))

  fun read(ctx: Context): JSONObject = parse(prefs(ctx).getString(DATA, null))

  private fun parse(raw: String?): JSONObject = try { JSONObject(raw ?: "{}") } catch (_: Exception) { JSONObject() }

  fun write(ctx: Context, json: String) {
    prefs(ctx).edit().putString(DATA, json).apply()
  }

  /**
   * What was tapped since the app last looked, and nothing left behind:
   * `{ marks?: { day, mask }, beads?: { id, count, day } }`. The app has taken
   * them in, so from here its own `data` speaks for them.
   */
  fun takeTaps(ctx: Context): String? {
    val raw = prefs(ctx).getString(TAPS, null) ?: return null
    prefs(ctx).edit().remove(TAPS).apply()
    return raw
  }

  private fun taps(ctx: Context) = parse(prefs(ctx).getString(TAPS, null))

  private fun tap(ctx: Context, key: String, value: JSONObject) {
    // Written before the widget is drawn again, which reads it straight back.
    prefs(ctx).edit().putString(TAPS, taps(ctx).put(key, value).toString()).commit()
  }

  // ── The prayers ───────────────────────────────────────────────────────────

  class Prayer(val at: Long, val name: String, val time: String)

  /** Every prayer the app handed over, from yesterday on, in order. */
  fun prayers(data: JSONObject): List<Prayer> {
    val arr = data.optJSONArray("prayers") ?: return emptyList()
    return (0 until arr.length()).map { arr.getJSONObject(it) }
      .map { Prayer(it.getLong("at"), it.getString("name"), it.getString("time")) }
  }

  fun next(data: JSONObject, now: Long): Prayer? = prayers(data).firstOrNull { it.at > now + 1000 }

  /** Today's five, Fajr first; empty when the app has not been opened for too long. */
  fun today(data: JSONObject, now: Long): List<Prayer> =
    prayers(data).filter { dayKey(it.at) == dayKey(now) }.takeIf { it.size == 5 } ?: emptyList()

  /** The prayers marked as prayed today, one bit each, as the app's own list keeps them. */
  fun marks(ctx: Context, data: JSONObject): Int {
    val mine = taps(ctx).optJSONObject("marks")
    val from = if (mine?.optString("day") == dayKey()) mine else data.optJSONObject("marks")
    return if (from?.optString("day") == dayKey()) from.optInt("mask") else 0
  }

  /** In its own hour only, from its adhan to the next one's, as in the app (canMarkPrayer in src/prayers.ts). */
  fun canMark(today: List<Prayer>, index: Int, now: Long): Boolean {
    val prayer = today.getOrNull(index) ?: return false
    val until = today.getOrNull(index + 1)?.at ?: Long.MAX_VALUE
    return now in prayer.at until until
  }

  fun toggleMark(ctx: Context, index: Int) {
    val data = read(ctx)
    val now = System.currentTimeMillis()
    if (!canMark(today(data, now), index, now)) return
    tap(ctx, "marks", JSONObject().put("day", dayKey()).put("mask", marks(ctx, data) xor (1 shl index)))
  }

  // ── The beads ─────────────────────────────────────────────────────────────

  class Beads(val id: String, val text: String, val target: Int, val count: Int)

  fun beads(ctx: Context, data: JSONObject): Beads? {
    val b = data.optJSONObject("beads") ?: return null
    val id = b.optString("id")
    val mine = taps(ctx).optJSONObject("beads")
    val from = if (mine?.optString("day") == dayKey() && mine.optString("id") == id) mine else b
    val count = if (from.optString("day") == dayKey()) from.optInt("count") else 0
    return Beads(id, b.optString("text"), maxOf(1, b.optInt("target", 33)), count)
  }

  fun setBeads(ctx: Context, change: (Int) -> Int) {
    val b = beads(ctx, read(ctx)) ?: return
    tap(ctx, "beads", JSONObject().put("id", b.id).put("day", dayKey()).put("count", maxOf(0, change(b.count))))
  }

  // ── The morning and evening adhkar ────────────────────────────────────────

  class Adhkar(val key: String, val title: String, val uri: String, val items: JSONArray, val index: Int)

  /** The morning's from Fajr to Asr, the evening's from Asr until the next Fajr. */
  fun adhkar(ctx: Context, data: JSONObject, now: Long): Adhkar? {
    val sets = data.optJSONObject("adhkar") ?: return null
    val today = today(data, now)
    val hour = Calendar.getInstance().apply { timeInMillis = now }.get(Calendar.HOUR_OF_DAY)
    val morning = if (today.isEmpty()) hour in 4..14 else now >= today[0].at && now < today[2].at
    val set = sets.optJSONObject(if (morning) "morning" else "evening") ?: return null
    val items = set.optJSONArray("items") ?: return null
    // Past midnight it is still the evening that began the day before.
    val key = "adhkar-" + (if (morning) "m-" else "e-") + dayKey(if (!morning && hour < 12) now - 12 * 3600_000L else now)
    val index = if (prefs(ctx).getString("adhkar-key", null) == key) prefs(ctx).getInt("adhkar-at", 0) else 0
    return Adhkar(key, set.optString("title"), set.optString("uri"), items, index.coerceIn(0, items.length()))
  }

  /** On to the next; past the last one, where it says they are done, back to the first. */
  fun nextDhikr(ctx: Context) {
    val a = adhkar(ctx, read(ctx), System.currentTimeMillis()) ?: return
    val to = if (a.index >= a.items.length()) 0 else a.index + 1
    prefs(ctx).edit().putString("adhkar-key", a.key).putInt("adhkar-at", to).commit()
  }

  // ── The Hijri calendar ────────────────────────────────────────────────────

  class Hijri(val day: Int, val month: Int, val year: Int)

  private val MONTHS = listOf(
    "المحرّم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة",
    "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة",
  )

  /** By the Umm al-Qura calendar, which every Android from 7 on carries. */
  fun hijri(at: Long): Hijri {
    val c = android.icu.util.Calendar.getInstance(ULocale("ar@calendar=islamic-umalqura"))
    c.timeInMillis = at
    return Hijri(
      c.get(android.icu.util.Calendar.DAY_OF_MONTH), c.get(android.icu.util.Calendar.MONTH) + 1,
      c.get(android.icu.util.Calendar.YEAR),
    )
  }

  fun monthName(h: Hijri) = MONTHS[h.month - 1]

  private val WEEKDAYS = listOf("الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت")
  private val GREGORIAN = listOf(
    "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
  )

  fun weekday(at: Long) = WEEKDAYS[Calendar.getInstance().apply { timeInMillis = at }.get(Calendar.DAY_OF_WEEK) - 1]

  fun gregorian(at: Long): String {
    val c = Calendar.getInstance().apply { timeInMillis = at }
    return "${arabic(c.get(Calendar.DAY_OF_MONTH))} ${GREGORIAN[c.get(Calendar.MONTH)]}"
  }

  /** Noon of a day so many days on: clear of midnight and of the clocks changing. */
  private fun noon(now: Long, plus: Int): Long = Calendar.getInstance().apply {
    timeInMillis = now
    set(Calendar.HOUR_OF_DAY, 12); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0)
    add(Calendar.DAY_OF_YEAR, plus)
  }.timeInMillis

  class Coming(val name: String, val days: Int, val at: Long)

  private val SEASONS = listOf(
    Triple("رمضان", 9, 1), Triple("عيد الفطر", 10, 1), Triple("يوم عرفة", 12, 9), Triple("عيد الأضحى", 12, 10),
    Triple("السنة الهجرية", 1, 1), Triple("عاشوراء", 1, 10),
  )

  /** The seasons ahead, nearest first; one that is today counts as no days. */
  fun seasons(now: Long, count: Int): List<Coming> {
    val out = ArrayList<Coming>()
    for (d in 0..360) {
      val at = noon(now, d)
      val h = hijri(at)
      SEASONS.firstOrNull { it.second == h.month && it.third == h.day }?.let { out.add(Coming(it.first, d, at)) }
      if (out.size == count) break
    }
    return out
  }

  /**
   * The next day whose fast is a sunnah. Never in Ramadan, whose fast is owed,
   * nor on the days fasting is forbidden: the two feasts and the three days
   * after al-Adha. Today counts until its Maghrib.
   */
  fun nextFast(data: JSONObject, now: Long): Coming? {
    val maghrib = today(data, now).getOrNull(3)?.at
    val over = if (maghrib != null) now >= maghrib else Calendar.getInstance().apply { timeInMillis = now }.get(Calendar.HOUR_OF_DAY) >= 18
    for (d in (if (over) 1 else 0)..60) {
      val at = noon(now, d)
      fastOn(hijri(at), Calendar.getInstance().apply { timeInMillis = at }.get(Calendar.DAY_OF_WEEK))?.let { return Coming(it, d, at) }
    }
    return null
  }

  fun fastOn(h: Hijri, weekday: Int): String? = when {
    h.month == 9 || (h.month == 10 && h.day == 1) || (h.month == 12 && h.day in 10..13) -> null
    h.month == 12 && h.day == 9 -> "يوم عرفة"
    h.month == 1 && h.day == 9 -> "تاسوعاء"
    h.month == 1 && h.day == 10 -> "عاشوراء"
    h.day in 13..15 -> "الأيام البيض"
    weekday == Calendar.MONDAY -> "الاثنين"
    weekday == Calendar.THURSDAY -> "الخميس"
    else -> null
  }

  /** «يوم واحد», «يومين», «٥ أيام», «١٢ يوم»: the word that goes under the number. */
  fun daysWord(n: Int) = if (n in 3..10) "أيام" else "يوم"

  // ── An ayah ───────────────────────────────────────────────────────────────

  class Ayah(val text: String, val ref: String, val uri: String)

  /** One for each stretch between two prayers, so it is new five times a day. */
  fun ayah(data: JSONObject, now: Long): Ayah? {
    val arr = data.optJSONArray("ayat") ?: return null
    if (arr.length() == 0) return null
    val passed = today(data, now).count { it.at <= now }
    val day = noon(now, 0) / 86_400_000L
    val o = arr.getJSONObject(((day * 6 + passed) % arr.length()).toInt())
    return Ayah(o.optString("text"), o.optString("ref"), o.optString("uri"))
  }

  // ── The picture behind ────────────────────────────────────────────────────

  /** The picture for this hour, the one the app's home page shows (assets/widget has the same six). */
  fun scene(data: JSONObject, now: Long): Int {
    val t = today(data, now).map { it.at }
    val hour = Calendar.getInstance().apply { timeInMillis = now }.get(Calendar.HOUR_OF_DAY)
    // The app hands over the five prayers without the sunrise, some hour and a half after Fajr.
    val part = if (t.isEmpty()) when (hour) { in 5..5 -> 0; in 6..11 -> 1; in 12..14 -> 2; in 15..17 -> 3; in 18..18 -> 4; else -> 5 }
      else when {
        now < t[0] -> 5
        now < t[0] + 85 * 60_000L -> 0
        now < t[1] -> 1
        now < t[2] -> 2
        now < t[3] -> 3
        now < t[4] -> 4
        else -> 5
      }
    return SCENES[part]
  }

  private val SCENES = intArrayOf(
    R.drawable.widget_scene_fajr, R.drawable.widget_scene_sunrise, R.drawable.widget_scene_dhuhr,
    R.drawable.widget_scene_asr, R.drawable.widget_scene_maghrib, R.drawable.widget_scene_isha,
  )

  // ── The look ──────────────────────────────────────────────────────────────

  /** The app's own colours for the look it is set to, handed over with the rest (src/widget/homeWidgets.ts). */
  class Look(o: JSONObject?) {
    private val from = o ?: JSONObject()
    /** A picture behind, and so light letters whatever the app's own look: the app says (`picture`). */
    val pictured = from.optBoolean("picture", true)
    private fun color(key: String, fallback: String, over: String) =
      if (pictured) Color.parseColor(over) else try { Color.parseColor(from.optString(key, fallback)) } catch (_: Exception) { Color.parseColor(fallback) }
    val surface = color("surface", "#131316", "#131316")
    val chip = color("chip", "#1C1C20", "#70100E0A")
    val border = color("border", "#3F3F49", "#73E8C46E")
    val gold = color("gold", "#E7C963", "#E8C46E")
    val onGold = color("onGold", "#1A1206", "#1A1206")
    val text = color("text", "#F5F1E8", "#FFFFFF")
    val soft = color("soft", "#9C9488", "#EBFFFFFF")
  }
}
