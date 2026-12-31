import type { Season, Slot, SunnahMeta } from './sunanMeta'

/**
 * Which sunnah the day asks for, and where its hour stands.
 *
 * Pure: the clock, the prayer times and the hijri date are all handed in, so
 * a whole year of days can be run through it.
 */

/** The day's prayers as minutes from midnight. */
export interface DayTimes { fajr: number; sunrise: number; dhuhr: number; asr: number; maghrib: number; isha: number }

/** Used until the day's own times are known, and when there is no connection. */
export const USUAL_TIMES: DayTimes = { fajr: 300, sunrise: 390, dhuhr: 720, asr: 915, maghrib: 1065, isha: 1155 }

const END = 1440

/** The stretches of the day a slot covers. Night has two: before dawn, and after Isha. */
export function windowsOf(slot: Slot, t: DayTimes): [number, number][] {
  switch (slot) {
    case 'wake': return [[t.fajr - 30, t.dhuhr]]
    case 'postFajr': return [[t.fajr, t.sunrise + 15]]
    case 'morning': return [[t.fajr, t.dhuhr]]
    case 'duha': return [[t.sunrise + 15, t.dhuhr - 10]]
    case 'iftar': return [[t.maghrib - 30, t.maghrib + 30]]
    case 'night': return [[0, t.fajr], [Math.min(t.isha, END - 60), END]]
    case 'sleep': return [[0, t.fajr], [Math.min(t.isha + 30, END - 60), END]]
    case 'suhoor': return [[0, t.fajr], [Math.min(t.isha + 60, END - 60), END]]
    case 'fridayMorning': return [[t.fajr, t.dhuhr]]
    case 'fridayAsr': return [[t.asr, t.maghrib]]
    case 'eidMorning': return [[t.fajr, t.sunrise + 90]]
    case 'fast': return [[0, t.maghrib]]
    default: return [[0, END]]
  }
}

export type SlotState =
  | { state: 'now' }
  /** Still to come today, at this minute. */
  | { state: 'later'; at: number }
  | { state: 'over' }

export function slotState(slot: Slot, t: DayTimes, minute: number): SlotState {
  const w = windowsOf(slot, t)
  if (w.some(([a, b]) => minute >= a && minute < b)) return { state: 'now' }
  const next = w.find(([a]) => a > minute)
  return next ? { state: 'later', at: next[0] } : { state: 'over' }
}

/**
 * When to remind of it, in minutes from today's midnight; past 1440 is
 * tomorrow. A fast and its suhoor are reminded of a little before dawn.
 */
export function remindMinute(slot: Slot, t: DayTimes, minute: number, eve = false): number | null {
  if (eve || slot === 'suhoor') {
    const at = t.fajr - 45
    return at > minute && !eve ? at : at + END
  }
  const st = slotState(slot, t, minute)
  return st.state === 'later' ? st.at : null
}

export interface Hijri { day: number; month: number }

/** «09-12-1448», as the API gives it. */
export function parseHijri(date: string | undefined | null): Hijri | null {
  const m = /^(\d{1,2})-(\d{1,2})-\d+$/.exec((date ?? '').trim())
  return m ? { day: Number(m[1]), month: Number(m[2]) } : null
}

/** What the calendar asks for today, most pressing first. `eve`: it is tomorrow's, said the day before. */
export function seasonsOf(h: Hijri | null, weekday: number): { season: Season; eve?: boolean }[] {
  const out: { season: Season; eve?: boolean }[] = []
  if (h) {
    const { day, month } = h
    if (month === 12 && day === 8) out.push({ season: 'arafah', eve: true })
    if (month === 12 && day === 9) out.push({ season: 'arafah' })
    if (month === 1 && day === 9) out.push({ season: 'ashura', eve: true })
    if (month === 1 && day === 10) out.push({ season: 'ashura' })
    if (month === 10 && day === 1) out.push({ season: 'eidFitr' })
    if ((month === 10 && day === 1) || (month === 12 && day === 10)) out.push({ season: 'eid' })
    if (month === 9 && day > 20) out.push({ season: 'lastTen' })
    if (weekday === 5) out.push({ season: 'friday' })
    // Every other day of these, so the rest of the hundred still get their turn.
    if (month === 9 && day % 2 === 1) out.push({ season: 'ramadan' })
    if (month === 12 && day < 8 && day % 2 === 1) out.push({ season: 'tenDays' })
    // The thirteenth of Dhul-Hijjah is a day of tashreeq, not for fasting.
    if (month !== 9 && month !== 12) {
      if (day === 12) out.push({ season: 'whiteDays', eve: true })
      if (day === 13) out.push({ season: 'whiteDays' })
    }
    if (month === 10 && day > 1 && day % 4 === 2) out.push({ season: 'shawwal' })
  } else if (weekday === 5) out.push({ season: 'friday' })
  return out
}

export interface Choice { id: number; eve?: boolean }

export interface DayContext {
  minute: number
  weekday: number
  times: DayTimes
  hijri: Hijri | null
  /** How many times each was done, and how many days each was put forward. */
  counts: Record<number, number>
  shown: Record<number, number>
  /** The everyday one still waiting to be done: it stays until it is. */
  held?: number | null
}

/** Whether a sunnah belongs to any day, rather than to a season or an occasion. */
export const isEveryday = (m: SunnahMeta) => !m.occasion && !m.season

/** The everyday ones, the sections taken in turn rather than one after another. */
export function journeyOrder(list: { n: number; section: string; meta: SunnahMeta }[]): number[] {
  const bySection = new Map<string, number[]>()
  for (const s of list) {
    if (!isEveryday(s.meta)) continue
    bySection.set(s.section, [...(bySection.get(s.section) ?? []), s.n])
  }
  return [...bySection.values()]
    .flatMap((ids) => ids.map((id, i) => ({ id, at: (i + 0.5) / ids.length })))
    .sort((a, b) => a.at - b.at || a.id - b.id)
    .map((x) => x.id)
}

export function chooseSunnah(list: { n: number; section: string; meta: SunnahMeta }[], ctx: DayContext): Choice | null {
  const state = (s: { meta: SunnahMeta }) => slotState(s.meta.slot ?? 'any', ctx.times, ctx.minute).state
  const used = (id: number) => (ctx.counts[id] ?? 0) * 1000 + (ctx.shown[id] ?? 0)

  for (const { season, eve } of seasonsOf(ctx.hijri, ctx.weekday)) {
    // The day before, only the word matters: its own hour is tomorrow's.
    const open = list
      .filter((s) => s.meta.season === season && (eve || state(s) !== 'over'))
      .sort((a, b) => used(a.n) - used(b.n) || a.n - b.n)
    if (open.length) return eve ? { id: open[0].n, eve } : { id: open[0].n }
  }

  // A season takes only its own day; after it, the one left undone comes back.
  if (ctx.held != null && list.some((s) => s.n === ctx.held && isEveryday(s.meta))) return { id: ctx.held }

  const order = journeyOrder(list)
  const rank = new Map(order.map((id, i) => [id, i]))
  const open = list
    .filter((s) => rank.has(s.n) && state(s) !== 'over')
    .map((s) => ({
      id: s.n,
      used: used(s.n),
      // One whose own hour is on right now goes before the ones that fit any hour.
      timely: (s.meta.slot ?? 'any') !== 'any' && state(s) === 'now' ? 0 : 1,
      rank: rank.get(s.n)!,
    }))
    .sort((a, b) => a.used - b.used || a.timely - b.timely || a.rank - b.rank)
  return open.length ? { id: open[0].id } : null
}
