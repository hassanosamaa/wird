package expo.modules.adhanalarm

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AdhanAlarmModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AdhanAlarm")

    /** Books one alarm. `at` is epoch milliseconds; `sound` is the raw resource name, without ".mp3". */
    Function("schedule") { id: String, at: Double, sound: String, title: String, body: String ->
      val ctx = appContext.reactContext ?: return@Function false
      AlarmStore.schedule(ctx, Alarm(id, at.toLong(), sound, title, body))
      true
    }

    Function("cancelAll") {
      val ctx = appContext.reactContext ?: return@Function false
      AlarmStore.cancelAll(ctx)
      true
    }

    /** Plays a sound straight away, the same way an alarm would — for trying one out. */
    Function("playNow") { sound: String, title: String, body: String ->
      val ctx = appContext.reactContext ?: return@Function false
      AdhanService.start(ctx, sound, title, body)
      true
    }

    /** The next prayer kept in the shade. `entries`: JSON `[{ at, title }]`, a week ahead. */
    Function("showPrayerBar") { entries: String ->
      val ctx = appContext.reactContext ?: return@Function false
      PrayerBar.set(ctx, entries)
      true
    }

    Function("hidePrayerBar") {
      val ctx = appContext.reactContext ?: return@Function false
      PrayerBar.clear(ctx)
      true
    }

    /** Build 25 on: the beads floating over other apps (see TasbihBubble). */
    Function("canFloat") {
      val ctx = appContext.reactContext ?: return@Function false
      TasbihBubble.canDraw(ctx)
    }

    Function("openFloatSettings") {
      val ctx = appContext.reactContext ?: return@Function false
      TasbihBubble.openSettings(ctx)
      true
    }

    Function("showTasbihBubble") { json: String ->
      val ctx = appContext.reactContext ?: return@Function false
      TasbihBubble.show(ctx, json)
    }

    Function("takeTasbihBubble") {
      val ctx = appContext.reactContext ?: return@Function null
      TasbihBubble.take(ctx)
    }

    /** Build 33 on: everything the home screen widgets show, and a redraw (see HomeWidgets). */
    Function("setWidgetData") { json: String ->
      val ctx = appContext.reactContext ?: return@Function false
      HomeWidgets.setData(ctx, json)
      true
    }

    /** What was tapped on the widgets since last asked; null for nothing. */
    Function("takeWidgetTaps") {
      val ctx = appContext.reactContext ?: return@Function null
      WidgetData.takeTaps(ctx)
    }

    Function("pinWidget") { name: String ->
      val ctx = appContext.reactContext ?: return@Function false
      HomeWidgets.pin(ctx, name)
    }

    Function("stop") {
      val ctx = appContext.reactContext ?: return@Function false
      AdhanService.stop(ctx)
      true
    }
  }
}
