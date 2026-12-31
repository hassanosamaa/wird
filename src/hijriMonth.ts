import AsyncStorage from '@react-native-async-storage/async-storage'
import { parseHijri } from '@/sunnahDay'
import { WIDGET_DAYS_KEY, dayKey, type WidgetSnapshot } from '@/widget/widgetData'

/** The hijri month (1–12) by the phone's own Umm al-Qura calendar; null where it has none. */
export function reckonedMonth(now = new Date()): number | null {
  try {
    const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric' })
    // A phone without the calendar answers in the Gregorian one, silently.
    if (!f.resolvedOptions().calendar.startsWith('islamic')) return null
    const m = Number(f.formatToParts(now).find((p) => p.type === 'month')?.value)
    return m >= 1 && m <= 12 ? m : null
  } catch {
    return null
  }
}

/**
 * The month as the home page dates it, from the days kept for the widget, so
 * the opening picture and the page behind it agree on the month's first day.
 */
export async function savedMonth(now = new Date()): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_DAYS_KEY)
    const snap = raw ? (JSON.parse(raw) as WidgetSnapshot) : null
    return parseHijri(snap?.days?.[dayKey(now)]?.hijri)?.month ?? null
  } catch {
    return null
  }
}
