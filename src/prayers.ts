import type { PrayerTimings } from '@/api'

/**
 * The five, in the order they come.
 *
 * This order is not cosmetic. The day's checklist stores which prayers were
 * marked as a field of bits, one per prayer, and the bit is the position in
 * this list — so changing the order would silently re-write what is already
 * on people's phones. Add nothing to the middle of it.
 */
export const PRAYERS: { key: keyof PrayerTimings; label: string }[] = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' },
]

/** The hour of the day the app is looking at, named after its prayer. */
export type PrayerScene = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

/** The six hours in the order the day meets them, sunrise among them for its own light. */
const SCENE_ORDER: PrayerScene[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
/** The time in the day's timings each of those hours starts at. */
const SCENE_KEYS = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const

/**
 * Which hour of the day it is, by the adhan rather than by the clock.
 *
 * The hour the app wears. From the day's own times where they are known, so
 * the light on the screen turns when the muezzin turns it and not at a round
 * number that is right twice a year.
 *
 * Before the dawn prayer it is still the night that began at Isha — a day
 * does not start over at midnight for someone who is awake at two.
 *
 * With no times at hand it falls back to the clock, which is wrong by up to
 * an hour or so in either direction across a year, and is still better than
 * a dark mosque at noon.
 */
export function sceneAt(
  timings: PrayerTimings | undefined,
  now: Date = new Date()
): PrayerScene {
  const mins = now.getHours() * 60 + now.getMinutes()

  const starts = SCENE_KEYS.map((k) => minutesOfClock(timings?.[k] as string | undefined))
  if (starts.every((m) => m != null)) {
    let current: PrayerScene = 'isha'
    for (let i = 0; i < SCENE_ORDER.length; i++) {
      if ((starts[i] as number) <= mins) current = SCENE_ORDER[i]
    }
    return current
  }

  if (mins >= 4 * 60 && mins < 6 * 60) return 'fajr'
  if (mins >= 6 * 60 && mins < 12 * 60) return 'sunrise'
  if (mins >= 12 * 60 && mins < 15 * 60) return 'dhuhr'
  if (mins >= 15 * 60 && mins < 17 * 60 + 30) return 'asr'
  if (mins >= 17 * 60 + 30 && mins < 19 * 60 + 30) return 'maghrib'
  return 'isha'
}

/**
 * How far through the daylight it is, nought to one.
 *
 * Measured from dawn to nightfall rather than from midnight, because that is
 * the span the bar is drawing: the sun at one end, the moon at the other, and
 * the marker somewhere between them. Outside that span it pins to an end
 * rather than running off, so the night reads as night and not as an error.
 */
export function dayProgress(
  timings: PrayerTimings | undefined,
  mins: number
): number {
  const dawn = minutesOfClock(timings?.Fajr)
  const night = minutesOfClock(timings?.Isha)
  if (dawn == null || night == null || night <= dawn) return 0
  return Math.min(1, Math.max(0, (mins - dawn) / (night - dawn)))
}


/**
 * A moment in the day a task's window can be pinned to.
 *
 * Either a fixed minute from midnight, or whichever minute an adhan happens
 * to fall at today — which is the only honest way to say "the morning" in an
 * app used from Cairo to Oslo. Dawn moves by three hours across a year in
 * one place; a fixed hour would open the morning wird in the dark half the
 * time and after it in the other half.
 */
export type DayMark =
  | number
  | 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
  /** The end of the day, which no prayer marks. */
  | 'midnight'

/** Today's adhans as minutes, for resolving a `DayMark`. */
export type DayMarks = Partial<Record<Exclude<DayMark, number>, number | null>>

/** Today's marks, read off the day's times. */
export function marksOf(timings: PrayerTimings | undefined): DayMarks {
  return {
    fajr: minutesOfClock(timings?.Fajr),
    sunrise: minutesOfClock(timings?.Sunrise),
    dhuhr: minutesOfClock(timings?.Dhuhr),
    asr: minutesOfClock(timings?.Asr),
    maghrib: minutesOfClock(timings?.Maghrib),
    isha: minutesOfClock(timings?.Isha),
    midnight: 24 * 60,
  }
}

/**
 * What minute a mark falls at today, or null where it cannot be known.
 *
 * Null is not a failure — it is "the times are not to hand", and everything
 * reading this treats that as leaving the window open rather than shut. A
 * day out of signal is not a day of missed worship.
 */
export function markMinute(mark: DayMark | undefined, marks: DayMarks): number | null {
  if (mark == null) return null
  if (typeof mark === 'number') return mark
  return marks[mark] ?? null
}

/** Minutes past midnight, from the clock the prayer API prints. */
export function minutesOfClock(value: string | undefined | null): number | null {
  if (!value) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(value.trim())
  if (!m) return null
  const hour = Number(m[1])
  const minute = Number(m[2])
  if (hour > 23 || minute > 59) return null
  return hour * 60 + minute
}

export interface PrayerWindow {
  /** When it comes in. Null when the times are unknown. */
  from: number | null
  /** When the next one comes in and this one is no longer answerable. */
  until: number | null
}

/** Where a prayer stands at a given minute of the day. */
export type PrayerState =
  /** Marked. */
  | 'done'
  /** Its hour has come in and the next has not. The one to mark. */
  | 'now'
  /** Not yet in. Nobody has prayed it, so nobody may say they have. */
  | 'soon'
  /** The next adhan was called and it was never marked. */
  | 'gone'

/**
 * Each prayer's own window: from its adhan to the next one's.
 *
 * Isha runs to the end of the day rather than to the next dawn. Its time
 * religiously reaches further, but a day's list is one day, and a day ends at
 * midnight — which is also why there are four deadlines inside the day and
 * not five.
 *
 * Without prayer times there are no windows, and everything stays open. A day
 * spent out of signal is not a day of missed prayers.
 */
export function prayerWindows(timings: PrayerTimings | undefined): PrayerWindow[] {
  return PRAYERS.map((p, i) => ({
    from: minutesOfClock(timings?.[p.key]),
    until: i < PRAYERS.length - 1
      ? minutesOfClock(timings?.[PRAYERS[i + 1].key])
      : (timings ? 24 * 60 : null),
  }))
}

export function prayerState(
  index: number,
  marked: number,
  mins: number,
  windows: PrayerWindow[]
): PrayerState {
  if (marked & (1 << index)) return 'done'
  const { from, until } = windows[index]
  if (from == null) return 'now'
  if (mins < from) return 'soon'
  if (until != null && mins >= until) return 'gone'
  return 'now'
}

/**
 * Whether a prayer can be marked, or un-marked, at this minute.
 *
 * Its own hour, and only its own hour: not before it has come in, because
 * nobody has prayed it yet, and not after the next adhan, because that is the
 * deadline the whole row is about. A prayer already marked can still be
 * un-marked while its window is open — a mis-tap is not something to be stuck
 * with — and when the window shuts, it shuts in both directions.
 */
export function canMarkPrayer(
  index: number,
  mins: number,
  windows: PrayerWindow[]
): boolean {
  const { from, until } = windows[index]
  if (from == null) return true
  if (mins < from) return false
  if (until != null && mins >= until) return false
  return true
}

/** How many bits are set — "three prayed", once the which is known. */
export function countPrayers(marked: number): number {
  let n = 0
  for (let i = 0; i < PRAYERS.length; i++) if (marked & (1 << i)) n++
  return n
}

/**
 * Whether the row is kept — which takes all five and nothing less.
 *
 * Four out of five is not a day of prayer with a note against it; it is a
 * prayer missed. So the row has one mark and one way to earn it, and no
 * arithmetic underneath that could ever hand it over for four.
 */
export function prayersKept(marked: number): boolean {
  return countPrayers(marked) === PRAYERS.length
}

/**
 * Whether it has already been lost today.
 *
 * The moment one adhan is called on a prayer that was never marked, the five
 * can no longer be five, and the row says so for the rest of the day rather
 * than holding out a tick it can no longer give. The prayers still to come
 * stay markable — the day is still worth keeping — but the row's own mark is
 * gone until tomorrow.
 */
export function prayersLost(
  marked: number,
  mins: number,
  windows: PrayerWindow[]
): boolean {
  return PRAYERS.some((_p, i) => prayerState(i, marked, mins, windows) === 'gone')
}

/** Which prayers went by unmarked, in order. */
export function prayersGone(
  marked: number,
  mins: number,
  windows: PrayerWindow[]
): typeof PRAYERS {
  return PRAYERS.filter(
    (_p, i) => prayerState(i, marked, mins, windows) === 'gone'
  )
}
