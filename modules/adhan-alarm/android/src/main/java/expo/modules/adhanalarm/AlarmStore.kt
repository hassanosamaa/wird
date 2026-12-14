package expo.modules.adhanalarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

data class Alarm(
  val id: String,
  val at: Long,
  val sound: String,
  val title: String,
  val body: String,
)

/**
 * The booked alarms, kept on disk so they can be booked again after a reboot
 * or an app update — Android forgets every alarm on both.
 */
object AlarmStore {
  private const val PREFS = "adhan_alarm_store"
  const val ACTION_FIRE = "expo.modules.adhanalarm.FIRE"
  const val EXTRA_ID = "id"

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun put(ctx: Context, alarm: Alarm) {
    val json = JSONObject()
      .put("at", alarm.at)
      .put("sound", alarm.sound)
      .put("title", alarm.title)
      .put("body", alarm.body)
    prefs(ctx).edit().putString(alarm.id, json.toString()).apply()
  }

  fun get(ctx: Context, id: String): Alarm? {
    val raw = prefs(ctx).getString(id, null) ?: return null
    return try {
      val j = JSONObject(raw)
      Alarm(id, j.getLong("at"), j.getString("sound"), j.getString("title"), j.getString("body"))
    } catch (e: Exception) {
      null
    }
  }

  fun remove(ctx: Context, id: String) {
    prefs(ctx).edit().remove(id).apply()
  }

  private fun all(ctx: Context): List<Alarm> =
    prefs(ctx).all.keys.mapNotNull { get(ctx, it) }

  private fun pending(ctx: Context, id: String, flags: Int): PendingIntent? {
    val intent = Intent(ctx, AlarmReceiver::class.java)
      .setAction(ACTION_FIRE)
      .putExtra(EXTRA_ID, id)
    return PendingIntent.getBroadcast(ctx, id.hashCode(), intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }

  /** Books one alarm with the system: as an alarm clock where allowed, so Doze cannot hold it back. */
  fun arm(ctx: Context, alarm: Alarm) {
    if (alarm.at <= System.currentTimeMillis()) {
      remove(ctx, alarm.id)
      return
    }
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val pi = pending(ctx, alarm.id, PendingIntent.FLAG_UPDATE_CURRENT) ?: return
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
    try {
      // The reminders that come several times a day (ids "soft-…": the
      // adhkar, the salawat) are exact but not alarm clocks — an alarm clock
      // puts its icon in the status bar and names itself as the next alarm.
      if (exact && alarm.id.startsWith("soft-")) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.at, pi)
      } else if (exact) {
        val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
        val show = launch?.let {
          PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        }
        am.setAlarmClock(AlarmManager.AlarmClockInfo(alarm.at, show), pi)
      } else {
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.at, pi)
      }
    } catch (e: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.at, pi)
    }
  }

  fun schedule(ctx: Context, alarm: Alarm) {
    put(ctx, alarm)
    arm(ctx, alarm)
  }

  fun cancelAll(ctx: Context) {
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    for (alarm in all(ctx)) {
      pending(ctx, alarm.id, PendingIntent.FLAG_NO_CREATE)?.let {
        am.cancel(it)
        it.cancel()
      }
    }
    prefs(ctx).edit().clear().apply()
  }

  fun rearmAll(ctx: Context) {
    for (alarm in all(ctx)) arm(ctx, alarm)
  }
}
