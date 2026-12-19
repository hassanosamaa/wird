package expo.modules.adhanalarm

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.widget.RemoteViews
import androidx.core.app.NotificationCompat
import org.json.JSONArray

/**
 * The next prayer, kept in the notification shade: "العصر" (or "غدًا الفجر")
 * over "٣:١٤ م" in large type, the time left beside it, counting down.
 *
 * The countdown is a Chronometer the system ticks on its own, so nothing of
 * ours runs between prayers. When a prayer comes in, an alarm wakes
 * AlarmReceiver and the card moves on to the one after it. The list of times
 * (a week ahead) comes from JS and is kept on disk so a reboot can put the
 * card back without opening the app.
 */
object PrayerBar {
  private const val PREFS = "prayer_bar"
  private const val KEY = "entries"
  const val ACTION_NEXT = "expo.modules.adhanalarm.PRAYER_BAR_NEXT"
  private const val CHANNEL_ID = "prayer-bar"
  private const val NOTIFICATION_ID = 7302
  private const val REQUEST = 7302
  /** Its own request code, so cancelling the prayer alarm never cancels this. */
  private const val REPOST = 7303

  /**
   * `name` and `time` («الفجر», «٥:١٢ ص») from build 31's JS; `title` is the
   * whole line («الفجر الساعة ٥:١٢ ص»), kept for the system's own text.
   */
  private data class Entry(val at: Long, val title: String, val name: String, val time: String)

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** `json`: `[{ "at": epochMs, "title": "العصر الساعة ٣:١٤ م", "name": "العصر", "time": "٣:١٤ م" }, …]`. */
  fun set(ctx: Context, json: String) {
    prefs(ctx).edit().putString(KEY, json).apply()
    refresh(ctx)
  }

  fun clear(ctx: Context) {
    prefs(ctx).edit().remove(KEY).apply()
    cancelAlarm(ctx)
    nm(ctx).cancel(NOTIFICATION_ID)
  }

  /** Shows the prayer that comes next and books the moment it changes. */
  fun refresh(ctx: Context) {
    val raw = prefs(ctx).getString(KEY, null) ?: return
    val now = System.currentTimeMillis()
    // A second's grace, so an alarm that wakes a hair early moves on anyway.
    val next = entries(raw).firstOrNull { it.at > now + 1000 }
    if (next == null) {
      // The week ran out without the app being opened: nothing true to show.
      nm(ctx).cancel(NOTIFICATION_ID)
      return
    }
    try {
      nm(ctx).notify(NOTIFICATION_ID, build(ctx, next, now))
    } catch (_: SecurityException) {
      // Notifications turned off for the app; the alarm still keeps time.
    }
    // At midnight too, so «غدًا» comes off the dawn prayer once it is today.
    armAlarm(ctx, minOf(next.at, nextMidnight(now)))
  }

  private fun nextMidnight(now: Long): Long = java.util.Calendar.getInstance().apply {
    timeInMillis = now
    add(java.util.Calendar.DAY_OF_YEAR, 1)
    set(java.util.Calendar.HOUR_OF_DAY, 0)
    set(java.util.Calendar.MINUTE, 0)
    set(java.util.Calendar.SECOND, 1)
    set(java.util.Calendar.MILLISECOND, 0)
  }.timeInMillis

  private fun entries(raw: String): List<Entry> = try {
    val arr = JSONArray(raw)
    (0 until arr.length()).map {
      val o = arr.getJSONObject(it)
      val title = o.getString("title")
      // An older list without the two parts: split the line at «الساعة».
      val cut = title.indexOf(" الساعة ")
      Entry(
        o.getLong("at"),
        title,
        o.optString("name").ifEmpty { if (cut > 0) title.substring(0, cut) else title },
        o.optString("time").ifEmpty { if (cut > 0) title.substring(cut + " الساعة ".length) else "" },
      )
    }.sortedBy { it.at }
  } catch (_: Exception) {
    emptyList()
  }

  private fun nm(ctx: Context) = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  private fun build(ctx: Context, next: Entry, now: Long): android.app.Notification {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm(ctx).getNotificationChannel(CHANNEL_ID) == null) {
      // Low: in the shade and the status bar, never a sound or a buzz.
      val channel = NotificationChannel(CHANNEL_ID, "الصلاة الجاية", NotificationManager.IMPORTANCE_LOW)
      channel.setSound(null, null)
      channel.enableVibration(false)
      channel.setShowBadge(false)
      nm(ctx).createNotificationChannel(channel)
    }

    // The chronometer counts on the boot clock, not the wall clock.
    val base = SystemClock.elapsedRealtime() + (next.at - now)
    val name = if (next.at >= nextMidnight(now)) "غدًا ${next.name}" else next.name
    val views = RemoteViews(ctx.packageName, R.layout.prayer_bar).apply {
      setTextViewText(R.id.prayer_bar_name, name)
      setTextViewText(R.id.prayer_bar_time, next.time)
      setChronometer(R.id.prayer_bar_left, base, "-%s", true)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) setChronometerCountDown(R.id.prayer_bar_left, true)
    }

    val small = ctx.resources.getIdentifier("notification_icon", "drawable", ctx.packageName)
      .takeIf { it != 0 } ?: ctx.applicationInfo.icon

    return NotificationCompat.Builder(ctx, CHANNEL_ID)
      .setSmallIcon(small)
      // The app's gold on the small icon and the app's name above the card.
      .setColor(0xFFD4AF37.toInt())
      .setContentTitle(next.title)
      .setCustomContentView(views)
      .setStyle(NotificationCompat.DecoratedCustomViewStyle())
      .setOngoing(true)
      .setSilent(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(false)
      .setCategory(NotificationCompat.CATEGORY_STATUS)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(openPrayerTimes(ctx))
      // Android 14 lets a swipe clear even an ongoing card; it comes straight back.
      .setDeleteIntent(repost(ctx))
      .build()
  }

  /** Puts the card back when it is swiped away. Turned off only from the app's settings. */
  private fun repost(ctx: Context): PendingIntent {
    val intent = Intent(ctx, AlarmReceiver::class.java).setAction(ACTION_NEXT)
    return PendingIntent.getBroadcast(
      ctx, REPOST, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  /** The prayer times screen, through the app's own link. */
  private fun openPrayerTimes(ctx: Context): PendingIntent? {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("islamicaudio://prayer"))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val target = if (intent.resolveActivity(ctx.packageManager) != null) intent
      else ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return null
    return PendingIntent.getActivity(
      ctx, REQUEST, target, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }

  private fun pending(ctx: Context, flags: Int): PendingIntent? {
    val intent = Intent(ctx, AlarmReceiver::class.java).setAction(ACTION_NEXT)
    return PendingIntent.getBroadcast(ctx, REQUEST, intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun armAlarm(ctx: Context, at: Long) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pi = pending(ctx, PendingIntent.FLAG_UPDATE_CURRENT) ?: return
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
    try {
      if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
      else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    } catch (_: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }
  }

  private fun cancelAlarm(ctx: Context) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    pending(ctx, PendingIntent.FLAG_NO_CREATE)?.let {
      am.cancel(it)
      it.cancel()
    }
  }
}
