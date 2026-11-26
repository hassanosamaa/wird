import { markMinute, type DayMark, type DayMarks } from '@/prayers'

/**
 * The hour a wird belongs to.
 *
 * Both ends are adhans rather than clock times, because "the morning" is not
 * a number: dawn moves by some three hours across a year in one place, and
 * much further between places. A fixed hour would open the morning wird in
 * the dark for half the year and after it had passed for the other half.
 */
export interface AzkarHour {
  from: DayMark
  until: DayMark
  /** Said on the row and on the page, so the reader is never guessing. */
  label: string
}

/**
 * From the dawn prayer to the noon one.
 *
 * Before the adhan it is still the night before, and by midday the morning
 * is over — which is the whole of what this is for: the morning wird cannot
 * be said at night and counted as the morning's.
 */
export const MORNING_HOURS: AzkarHour = {
  from: 'fajr',
  until: 'dhuhr',
  label: 'من الفجر إلى الظهر',
}

/**
 * From the afternoon prayer to the end of the day.
 *
 * Its hour is really from Asr to sunset, but the book allows whoever was
 * late to say it into the night, and a reader who gets to it at nine should
 * not be told they missed it. It still cannot reach back into the morning.
 */
export const EVENING_HOURS: AzkarHour = {
  from: 'asr',
  until: 'midnight',
  label: 'من العصر إلى آخر اليوم',
}

/** Where an hour stands right now. `open` for a wird that has no hour. */
export type HourState = 'soon' | 'open' | 'gone'

export function hourState(
  hour: AzkarHour | null | undefined,
  now: Date,
  marks: DayMarks
): HourState {
  if (!hour) return 'open'

  const mins = now.getHours() * 60 + now.getMinutes()
  const from = markMinute(hour.from, marks)
  const until = markMinute(hour.until, marks)

  /*
   * An end that cannot be resolved — an adhan on a day whose times never
   * loaded — leaves that end wide open. A reader out of signal is not a
   * reader who missed their wird.
   */
  if (from != null && mins < from) return 'soon'
  if (until != null && mins >= until) return 'gone'
  return 'open'
}
