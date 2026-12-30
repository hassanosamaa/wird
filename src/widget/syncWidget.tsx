import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getPrayerMonthDays } from '@/api'
import { sameTune } from '@/prayerTune'
import { usePrayerSettings } from '@/store/prayer'
import { useLastListen } from '@/store/lastListen'
import { useLastReading } from '@/store/lastReading'
import { useQuranStore } from '@/store/quran'
import { useTokens } from '@/theme/ThemeProvider'
import { dressHomeWidgets, pushHomeWidgets, startHomeWidgets } from './homeWidgets'
import { widgetsAvailable } from './available'
import { WIDGET_DAYS_KEY, dayKey, widgetView, type WidgetDay, type WidgetSnapshot } from './widgetData'

/** Arabic city names for the places the app offers; anything else as given. */
function cityLabel(city: string): string {
  const names: Record<string, string> = { Cairo: 'القاهرة', Alexandria: 'الإسكندرية', Giza: 'الجيزة', Mecca: 'مكة', Makkah: 'مكة', Medina: 'المدينة', Riyadh: 'الرياض', Dubai: 'دبي' }
  return names[city] ?? city
}

/**
 * Redraws the widget now, from what is on disk. Cheap: no network.
 * Does nothing where there is no widget (iOS, or none added).
 */
export async function requestPrayerWidgetUpdate(): Promise<void> {
  if (!widgetsAvailable()) return
  try {
    // Required here, not imported above: see available.ts.
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget')
    const { drawWidget, WIDGET_NAMES } = require('./taskHandler') as typeof import('./taskHandler')
    /* eslint-enable @typescript-eslint/no-require-imports */
    const view = await widgetView()
    // One the build does not carry, or that was never added, is simply not found.
    for (const widgetName of WIDGET_NAMES) {
      await requestWidgetUpdate({
        widgetName,
        renderWidget: (info) => drawWidget(widgetName, view, info),
        widgetNotFound: () => {},
      })
    }
  } catch {
    // An old build without the widget's native side: nothing to update.
  }
}

/**
 * Saves this month's and next month's prayer days for the widget, then
 * redraws it. Kept days stay when the fetch fails, so a day offline keeps
 * the widget right for the weeks already saved.
 */
export async function syncPrayerWidget(): Promise<void> {
  if (!widgetsAvailable()) return
  const { city, country, method } = usePrayerSettings.getState()
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const [a, b] = await Promise.all([
    getPrayerMonthDays(now.getFullYear(), now.getMonth() + 1, city, country, method),
    getPrayerMonthDays(next.getFullYear(), next.getMonth() + 1, city, country, method),
  ])
  const fetched = { ...a, ...b }

  let old: WidgetSnapshot | null = null
  try {
    const raw = await AsyncStorage.getItem(WIDGET_DAYS_KEY)
    old = raw ? (JSON.parse(raw) as WidgetSnapshot) : null
  } catch { /* none yet */ }

  // Another city's days are not this city's.
  const sameCity = old?.city === cityLabel(city)
  const days: Record<string, WidgetDay> = sameCity ? { ...old!.days } : {}
  for (const [k, d] of Object.entries(fetched)) {
    days[k] = {
      timings: { Fajr: d.timings.Fajr, Sunrise: d.timings.Sunrise, Dhuhr: d.timings.Dhuhr, Asr: d.timings.Asr, Maghrib: d.timings.Maghrib, Isha: d.timings.Isha },
      hijri: d.hijri,
      hijriMonth: d.hijriMonth,
    }
  }
  // Nothing older than yesterday.
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  for (const k of Object.keys(days)) {
    const [dd, mm, yy] = k.split('-').map(Number)
    if (new Date(yy, mm - 1, dd) < yesterday) delete days[k]
  }
  if (!Object.keys(days).length) return
  if (!days[dayKey(now)] && !Object.keys(fetched).length && !sameCity) return

  try {
    await AsyncStorage.setItem(WIDGET_DAYS_KEY, JSON.stringify({ city: cityLabel(city), days }))
  } catch { /* the widget keeps what it had */ }
  pushHomeWidgets()
  await requestPrayerWidgetUpdate()
}

/**
 * Keeps the widget in step with the app: the prayer days on start, when the
 * city or method changes, and on leaving the app; a redraw whenever the last
 * recitation or the last page changes.
 */
/**
 * Asks the launcher to put the prayer widget on the home screen: Android's own
 * «add to home screen?» prompt, one tap. Android never lets an app place a
 * widget without that tap. False where pinning is not supported.
 */
export async function askToPinPrayerWidget(widgetName?: string): Promise<boolean> {
  if (!widgetsAvailable()) return false
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { requestPinWidget } = require('react-native-android-widget') as typeof import('react-native-android-widget')
    const { WIDGET_NAME } = require('./taskHandler') as typeof import('./taskHandler')
    /* eslint-enable @typescript-eslint/no-require-imports */
    return await requestPinWidget({ widgetName: widgetName ?? WIDGET_NAME })
  } catch {
    return false
  }
}

/** Set once the prompt has been shown, so it is offered a single time. */
const PIN_ASKED_KEY = 'widget-pin-asked'

export function WidgetSync() {
  const { colors } = useTokens()
  useEffect(() => { dressHomeWidgets(colors) }, [colors])
  useEffect(startHomeWidgets, [])
  useEffect(() => {
    if (!widgetsAvailable()) return
    void syncPrayerWidget()

    // Once, a few seconds after the first opening with a widget-capable build:
    // the system's own «add the widget?» prompt, so it takes one tap.
    const ask = setTimeout(() => {
      AsyncStorage.getItem(PIN_ASKED_KEY)
        .then((done) => {
          if (done) return
          void AsyncStorage.setItem(PIN_ASKED_KEY, '1')
          void askToPinPrayerWidget()
        })
        .catch(() => {})
    }, 6000)

    let tuning: ReturnType<typeof setTimeout> | null = null
    const unPrayer = usePrayerSettings.subscribe((s, prev) => {
      if (s.city !== prev.city || s.country !== prev.country || s.method !== prev.method) void syncPrayerWidget()
      else if (!sameTune(s.tune, prev.tune)) {
        if (tuning) clearTimeout(tuning)
        tuning = setTimeout(() => { void syncPrayerWidget() }, 800)
      }
    })
    let t: ReturnType<typeof setTimeout> | null = null
    const redraw = () => {
      if (t) clearTimeout(t)
      t = setTimeout(() => { void requestPrayerWidgetUpdate() }, 2000)
    }
    const unListen = useLastListen.subscribe((s, prev) => { if (s.entry?.item.slug !== prev.entry?.item.slug) redraw() })
    const unRead = useLastReading.subscribe((s, prev) => { if (s.entry?.route !== prev.entry?.route) redraw() })
    const unQuran = useQuranStore.subscribe((s, prev) => {
      if (s.lastRead?.surahId !== prev.lastRead?.surahId || s.lastRead?.ayahNum !== prev.lastRead?.ayahNum) redraw()
    })
    // Leaving the app: the countdown and the last thing heard are fresh on the home screen.
    const app = AppState.addEventListener('change', (st) => { if (st === 'background') void requestPrayerWidgetUpdate() })

    return () => {
      unPrayer(); unListen(); unRead(); unQuran(); app.remove()
      clearTimeout(ask)
      if (tuning) clearTimeout(tuning)
      if (t) clearTimeout(t)
    }
  }, [])
  return null
}
