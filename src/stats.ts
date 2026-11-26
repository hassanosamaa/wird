import type { DayLog } from '@/store/daily'

/** The date, as the log keys it. Local, because the day is local. */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return d.getFullYear() + '-' + m + '-' + day
}

/**
 * How much of what a day asked for was done, nought to one.
 *
 * A day that asked for nothing is nought and not one. An empty list is not
 * an achievement, and showing it as a full day would make the quickest way
 * to a perfect month be to delete every row.
 */
export function ratioOf(entry: DayLog | undefined): number {
  if (!entry || entry.asked.length === 0) return 0
  return Math.min(1, entry.done.length / entry.asked.length)
}

export interface MonthDay {
  day: number
  key: string
  entry: DayLog | undefined
  ratio: number
  /** Later than the day being looked from: nothing to say about it yet. */
  future: boolean
}

export interface MonthSummary {
  year: number
  monthIndex: number
  days: MonthDay[]
  /** Days with anything written down at all. */
  kept: number
  /** Days where everything asked for was done. */
  full: number
  pages: number
  beads: number
  /** The longest run of complete days inside this month. */
  best: number
  /** Task id to how often it was asked for and how often it was done. */
  rows: { id: string; asked: number; done: number }[]
  /** Blank cells before the first, so day one lands on its weekday. */
  lead: number
}

/**
 * A month, read back out of the log.
 *
 * Counted only from what was actually written down. Days before the app
 * started keeping records are simply absent rather than counted as failures,
 * which is why `full` is shown against `kept` and not against the length of
 * the month.
 */
export function monthSummary(
  log: Record<string, DayLog>,
  year: number,
  monthIndex: number,
  today: string
): MonthSummary {
  const length = new Date(year, monthIndex + 1, 0).getDate()

  const days: MonthDay[] = Array.from({ length }, (_, i) => {
    const key = dayKey(new Date(year, monthIndex, i + 1))
    const entry = log[key]
    return { day: i + 1, key, entry, ratio: ratioOf(entry), future: key > today }
  })

  let best = 0
  let run = 0
  for (const d of days) {
    if (d.ratio >= 1) {
      run++
      if (run > best) best = run
    } else {
      run = 0
    }
  }

  /*
   * Every task the month ever asked for, whether or not it is on the list
   * now: a row deleted last week was still kept for the three weeks before
   * it, and that is the part worth seeing.
   */
  const tally = new Map<string, { asked: number; done: number }>()
  const touch = (id: string) => {
    const row = tally.get(id) ?? { asked: 0, done: 0 }
    tally.set(id, row)
    return row
  }
  for (const d of days) {
    if (!d.entry) continue
    for (const id of d.entry.asked) touch(id).asked++
    for (const id of d.entry.done) touch(id).done++
  }

  const kept = days.filter((d) => d.entry).length

  return {
    year,
    monthIndex,
    days,
    kept,
    full: days.filter((d) => d.ratio >= 1).length,
    pages: days.reduce((n, d) => n + (d.entry?.pages ?? 0), 0),
    beads: days.reduce((n, d) => n + (d.entry?.beads ?? 0), 0),
    best,
    rows: [...tally.entries()]
      .map(([id, row]) => ({ id, ...row }))
      .sort((a, b) => b.done - a.done || a.id.localeCompare(b.id)),
    lead: new Date(year, monthIndex, 1).getDay(),
  }
}
