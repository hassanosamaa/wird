import AYAH_COUNTS from '@/data/ayahCounts.json'
import { sectionById, sectionsOfSurah } from '@/memorizeMap'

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
const TOTAL_AYAHS = COUNTS.reduce((a, b) => a + b, 0)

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
  const bySurah: Record<number, number> = {}
  let ayahs = 0
  for (const surah of touched) {
    const n = hifzOfSurah(marks, surah).size
    if (!n) continue
    bySurah[surah] = n
    ayahs += n
  }
  return { part: ayahs / TOTAL_AYAHS, bySurah }
}

export function dayKey(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${String(d.getDate()).padStart(2, '0')}`
}
