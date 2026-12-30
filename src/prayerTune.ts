import type { PrayerTimings } from '@/api'

/** The five prayers whose times the reader may move to match their mosque. */
export type TunedPrayer = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha'
/** Minutes added to each; negative brings it forward. A prayer left alone is absent. */
export type PrayerTune = Partial<Record<TunedPrayer, number>>

/** As far as a time may be moved: an hour covers a clock change gone wrong. */
export const TUNE_MAX = 60

const DAY = 24 * 60

/** "19:42 (EET)" moved by some minutes. `wraps`: past midnight it is the next morning, not the day's last minute. */
function moved(value: string, by: number, wraps = false): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim())
  if (!m || !by) return value
  const to = Number(m[1]) * 60 + Number(m[2]) + by
  // A prayer stays on its own day: alarms are booked by the day they are listed under.
  const at = wraps ? (to + DAY) % DAY : Math.min(DAY - 1, Math.max(0, to))
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}${value.trim().slice(m[0].length)}`
}

/** The day's times as the reader set them. What hangs on a prayer moves with it. */
export function tuned(t: PrayerTimings, tune: PrayerTune): PrayerTimings {
  const { Fajr = 0, Dhuhr = 0, Asr = 0, Maghrib = 0, Isha = 0 } = tune
  if (!Fajr && !Dhuhr && !Asr && !Maghrib && !Isha) return t
  return {
    ...t,
    Fajr: moved(t.Fajr, Fajr),
    Dhuhr: moved(t.Dhuhr, Dhuhr),
    Asr: moved(t.Asr, Asr),
    Maghrib: moved(t.Maghrib, Maghrib),
    Isha: moved(t.Isha, Isha),
    ...(t.Imsak ? { Imsak: moved(t.Imsak, Fajr, true) } : null),
    // The night is from Maghrib to Fajr.
    ...(t.Midnight ? { Midnight: moved(t.Midnight, Math.round((Maghrib + Fajr) / 2), true) } : null),
    ...(t.Lastthird ? { Lastthird: moved(t.Lastthird, Math.round((Maghrib + 2 * Fajr) / 3), true) } : null),
  }
}

export const sameTune = (a: PrayerTune, b: PrayerTune) =>
  a === b || (['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const).every((k) => (a[k] ?? 0) === (b[k] ?? 0))
