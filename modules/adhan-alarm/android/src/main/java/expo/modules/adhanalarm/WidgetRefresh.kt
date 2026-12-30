package expo.modules.adhanalarm

import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.os.SystemClock

/**
 * Has the app's home screen widgets drawn again as a prayer comes in. Left to
 * the system they are redrawn every half hour at best, and would go on
 * marking a prayer that has already been called.
 */
object WidgetRefresh {
  /** The card in the shade and the adhan ring for the same moment: once is enough. */
  private const val ONCE_IN_MS = 20_000L
  private var last = -ONCE_IN_MS

  fun all(ctx: Context) {
    val now = SystemClock.elapsedRealtime()
    if (now - last < ONCE_IN_MS) return
    last = now
    try {
      val manager = AppWidgetManager.getInstance(ctx) ?: return
      for (info in manager.installedProviders) {
        if (info.provider.packageName != ctx.packageName) continue
        val ids = manager.getAppWidgetIds(info.provider)
        if (ids.isEmpty()) continue
        ctx.sendBroadcast(
          Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
            .setComponent(info.provider)
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
        )
      }
    } catch (_: Exception) {
      // A phone without widgets: the half-hourly redraw, or nothing, is all there is.
    }
  }
}
