import AYAH_COUNTS from '@/data/ayahCounts.json'
import JUZ_STARTS from '@/data/juzStarts.json'
import PAGE_STARTS from '@/data/pageStarts.json'
import { sectionById, sectionsOfSurah } from '@/memorizeMap'
import { indexOf, type AyahPos } from '@/wird'

/**
 * What the reader has by heart, and how much of the mushaf that is.
 *
 * Kept in two parts that never overlap: whole sections of the memorization
 * map (`memorized`), and the loose ayat of sections not finished yet. A
 * section whose last ayah is marked moves into the first, so the map, the
 * home shelf and the count here always say the same thing.
 */
export interface HifzMarks {
  memorized: Record<string, true>
  /** Surah → its marked ayat outside any finished section, in order. */
  loose: Record<string, number[]>
}

const COUNTS = AYAH_COUNTS as number[]
export const TOTAL_AYAHS = COUNTS.reduce((a, b) => a + b, 0)

/** Every ayah of a surah the reader has marked. */
export function hifzOfSurah(marks: HifzMarks, surah: number): Set<number> {
  const out = new Set<number>(marks.loose[surah] ?? [])
  for (const sec of sectionsOfSurah(surah)) {
    if (!marks.memorized[sec.id]) continue
    for (let n = sec.from; n <= sec.to; n++) out.add(n)
  }
  return out
}

/** Marks or unmarks a run of ayat; `delta` is how many really changed, signed. */
export function markRange(
  marks: HifzMarks, surah: number, from: number, to: number, on: boolean,
): HifzMarks & { delta: number } {
  const set = hifzOfSurah(marks, surah)
  const before = set.size
  for (let n = Math.max(1, from); n <= Math.min(COUNTS[surah - 1] ?? 0, to); n++) {
    if (on) set.add(n)
    else set.delete(n)
  }

  const memorized = { ...marks.memorized }
  const rest: number[] = []
  for (const sec of sectionsOfSurah(surah)) {
    const have: number[] = []
    for (let n = sec.from; n <= sec.to; n++) if (set.has(n)) have.push(n)
    if (have.length === sec.to - sec.from + 1) memorized[sec.id] = true
    else {
      delete memorized[sec.id]
      rest.push(...have)
    }
  }
  const loose = { ...marks.loose }
  if (rest.length) loose[surah] = rest
  else delete loose[surah]
  return { memorized, loose, delta: set.size - before }
}

export interface HifzStats {
  ayahs: number
  surahs: number
  juz: number
  pages: number
  /** 0–1 of the whole mushaf, by ayat. */
  part: number
  /** How many ayat of each surah, by surah number; missing means none. */
  bySurah: Record<number, number>
}

export function hifzStats(marks: HifzMarks): HifzStats {
  const touched = new Set<number>(Object.keys(marks.loose).map(Number))
  for (const id of Object.keys(marks.memorized)) {
    const sec = sectionById(id)
    if (sec) touched.add(sec.surah)
  }

  // before[i] = marked ayat ahead of place i, so any stretch is one subtraction.
  const flags = new Uint8Array(TOTAL_AYAHS)
  const bySurah: Record<number, number> = {}
  let surahs = 0
  for (const surah of touched) {
    const set = hifzOfSurah(marks, surah)
    if (!set.size) continue
    bySurah[surah] = set.size
    if (set.size === COUNTS[surah - 1]) surahs++
    for (const n of set) flags[indexOf([surah, n])] = 1
  }
  const before = new Uint16Array(TOTAL_AYAHS + 1)
  for (let i = 0; i < TOTAL_AYAHS; i++) before[i + 1] = before[i] + flags[i]

  const whole = (starts: AyahPos[]) => starts.reduce((n, start, i) => {
    const a = indexOf(start)
    const b = i + 1 < starts.length ? indexOf(starts[i + 1]) : TOTAL_AYAHS
    return n + (before[b] - before[a] === b - a ? 1 : 0)
  }, 0)

  const ayahs = before[TOTAL_AYAHS]
  return {
    ayahs,
    surahs,
    juz: whole(JUZ_STARTS as AyahPos[]),
    pages: whole(PAGE_STARTS as AyahPos[]),
    part: ayahs / TOTAL_AYAHS,
    bySurah,
  }
}

export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${String(d.getDate()).padStart(2, '0')}`
}

/** Days in a row with something memorized. A today still empty does not break it. */
export function hifzStreak(days: Record<string, number>, now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  if (!(days[dayKey(d)] > 0)) d.setDate(d.getDate() - 1)
  let n = 0
  while (days[dayKey(d)] > 0) {
    n++
    d.setDate(d.getDate() - 1)
  }
  return n
}
