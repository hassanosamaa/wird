package expo.modules.adhanalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

/** The alarm going off: hands the sound to the service that plays it to the end. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    // A prayer came in: the card in the shade moves on to the next one.
    if (intent.action == PrayerBar.ACTION_NEXT) {
      PrayerBar.refresh(context)
      WidgetRefresh.all(context)
      return
    }
    // A prayer came in or a day began: the widgets turn with it, and book the next turn.
    if (intent.action == HomeWidgets.ACTION_TURN) {
      WidgetRefresh.all(context)
      HomeWidgets.arm(context)
      return
    }
    if (intent.action != AlarmStore.ACTION_FIRE) return
    val id = intent.getStringExtra(AlarmStore.EXTRA_ID) ?: return
    val alarm = AlarmStore.get(context, id) ?: return
    AlarmStore.remove(context, id)
    // The day's adhans (Dhuhr to Isha, ids adhan-<day>-<1..4>) and the short
    // reminders stop at any button; Fajr (adhan-<day>-0) and the qiyam alarm
    // are meant to wake someone, so they stop only from the notification.
    val soft = Regex("^adhan-\\d+-[1-9]$").matches(id) || id.startsWith("soft-")
    // The adhan, the iqama and the qiyam alarm are not to be cut off: a short
    // reminder that falls while one is sounding is let go. (The app also books
    // them clear of each other; this holds for whatever slips through.)
    if (id.startsWith("soft-") && AdhanService.callPlaying) return
    // The dua that follows an adhan: not after one the reader has silenced,
    // and like the adhan it pauses whatever else is playing.
    val dua = id.startsWith("dua-")
    if (dua && AdhanService.adhanSilenced) return
    val adhan = id.startsWith("adhan-") || dua
    if (id.startsWith("adhan-")) WidgetRefresh.all(context)
    val call = adhan || id.startsWith("iqama-") || id.startsWith("qiyam-")
    AdhanService.start(context, alarm.sound, alarm.title, alarm.body, soft, call, adhan)
  }
}

/** Android drops every alarm and notification on reboot and on update; this puts them back. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.action) {
      Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> {
        AlarmStore.rearmAll(context)
        PrayerBar.refresh(context)
        HomeWidgets.arm(context)
      }
    }
  }
}

internal fun startService(context: Context, intent: Intent) {
  ContextCompat.startForegroundService(context, intent)
}
