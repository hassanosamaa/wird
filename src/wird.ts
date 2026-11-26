import AYAH_COUNTS from '@/data/ayahCounts.json'
import PAGE_STARTS from '@/data/pageStarts.json'
import JUZ_STARTS from '@/data/juzStarts.json'
import QUARTER_STARTS from '@/data/quarterStarts.json'

/** A place in the mushaf: [surah, ayah], both from 1. */
export type AyahPos = [number, number]

/** The day's Quran wird, fixed once the day starts: from here to there. */
export interface WirdPlan {
  day: string
  from: AyahPos
  to: AyahPos
}

const COUNTS = AYAH_COUNTS as number[]
const STARTS = PAGE_STARTS as AyahPos[]
/** Where each surah begins in the run of all 6236 ayat. */
const OFFSETS = COUNTS.reduce<number[]>((acc, n, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + COUNTS[i - 1])
  return acc
}, [])
const TOTAL = COUNTS.reduce((a, b) => a + b, 0)

/** The ayah's place among all ayat of the mushaf, from 0. */
export function indexOf([s, a]: AyahPos): number {
  return OFFSETS[s - 1] + a - 1
}

export function posAt(index: number): AyahPos {
  const i = ((index % TOTAL) + TOTAL) % TOTAL
  let s = 0
  while (s + 1 < OFFSETS.length && OFFSETS[s + 1] <= i) s++
  return [s + 1, i - OFFSETS[s] + 1]
}

/** The Madani page (1–604) the ayah is printed on. */
export function pageOf(pos: AyahPos): number {
  const i = indexOf(pos)
  let lo = 0
  let hi = STARTS.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (indexOf(STARTS[mid]) <= i) lo = mid
    else hi = mid - 1
  }
  return lo + 1
}

/**
 * The share for a day: from `from` to the end of the page `pages` pages on.
 *
 * Ends on a page's last ayah, the way a printed wird is read, and stops at
 * the end of the mushaf rather than running round into Al-Fatiha.
 */
export function planFrom(from: AyahPos, pages: number, day: string): WirdPlan {
  const lastPage = Math.min(STARTS.length, pageOf(from) + Math.max(1, pages) - 1)
  const to = lastPage >= STARTS.length
    ? posAt(TOTAL - 1)
    : posAt(indexOf(STARTS[lastPage]) - 1)
  return { day, from, to }
}

/** A day's wird as the mushaf divides it: a juz, a hizb, or a quarter of a hizb. */
export type WirdUnit = 'juz' | 'hizb' | 'quarter'

/** How many hizb quarters each holds — eight to a juz, four to a hizb. */
export const QUARTERS_IN: Record<WirdUnit, number> = { juz: 8, hizb: 4, quarter: 1 }

/** Roughly how many pages each is, for the counts and estimates that go by pages. */
export const UNIT_PAGES: Record<WirdUnit, number> = { juz: 20, hizb: 10, quarter: 3 }

export const UNIT_LABEL: Record<WirdUnit, string> = { juz: 'جزء', hizb: 'حزب', quarter: 'ربع حزب' }

/** Where each of the 240 hizb quarters begins (from api.alquran.cloud meta). */
const QUARTERS = QUARTER_STARTS as AyahPos[]

/**
 * The share for a day by the mushaf's own divisions: from `from` to the end of
 * the juz, hizb or quarter it falls in. Started at a unit's beginning, that is
 * exactly one unit; picked up midway, it finishes the one in hand, so every
 * later day starts clean on a boundary. Stops at the end of the mushaf.
 */
export function planByUnit(from: AyahPos, unit: WirdUnit, day: string): WirdPlan {
  const i = indexOf(from)
  let q = 0
  while (q + 1 < QUARTERS.length && indexOf(QUARTERS[q + 1]) <= i) q++
  const size = QUARTERS_IN[unit]
  const endQ = (Math.floor(q / size) + 1) * size
  const to = endQ >= QUARTERS.length ? posAt(TOTAL - 1) : posAt(indexOf(QUARTERS[endQ]) - 1)
  return { day, from, to }
}

/** The ayah after this one, back to Al-Fatiha after An-Nas. */
export function after(pos: AyahPos): AyahPos {
  return posAt(indexOf(pos) + 1)
}

export function sameOrAfter(a: AyahPos, b: AyahPos): boolean {
  return indexOf(a) >= indexOf(b)
}

/** Where a page begins. */
export function pageStart(page: number): AyahPos {
  return STARTS[Math.max(1, Math.min(STARTS.length, page)) - 1]
}

// ── Memorization ─────────────────────────────────────────────────────────────

const JUZ = JUZ_STARTS as AyahPos[]

/** Where a memorization scope begins, and how many ayat it holds. */
export function scopeOf(scope: 'juz' | 'surah', id: number): { start: AyahPos; total: number } {
  if (scope === 'surah') return { start: [id, 1], total: COUNTS[id - 1] ?? 0 }
  const start = JUZ[id - 1] ?? [1, 1]
  const end = id < JUZ.length ? indexOf(JUZ[id]) : TOTAL
  return { start, total: end - indexOf(start) }
}

/** Positions `a`..`b` (0-based, end exclusive) of a scope, as mushaf places. */
export function scopeSpan(
  scope: 'juz' | 'surah', id: number, a: number, b: number,
): { from: AyahPos; to: AyahPos } {
  const base = indexOf(scopeOf(scope, id).start)
  return { from: posAt(base + a), to: posAt(base + Math.max(a, b - 1)) }
}
