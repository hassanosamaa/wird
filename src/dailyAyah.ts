import AYAH_COUNTS from './data/ayahCounts.json'

const COUNTS = AYAH_COUNTS as number[]
const TOTAL_AYAHS = COUNTS.reduce((n, c) => n + c, 0)

export interface AyahRef {
  surahId: number
  ayahNum: number
}

/** Which (surah, ayah) a position 0..TOTAL_AYAHS-1 across the whole Quran falls on. */
function ayahAt(index: number): AyahRef {
  let left = index
  for (let i = 0; i < COUNTS.length; i++) {
    if (left < COUNTS[i]) return { surahId: i + 1, ayahNum: left + 1 }
    left -= COUNTS[i]
  }
  // Unreachable as long as TOTAL_AYAHS matches the table it was summed from.
  return { surahId: COUNTS.length, ayahNum: COUNTS[COUNTS.length - 1] }
}

/**
 * Today's ayah, out of the whole Quran — the same one all day, and not the
 * same one twice until the cycle comes back around a little over sixteen
 * years later. Picked the same way the day's reflection verse is: the count
 * of local days since the epoch, so it turns over at the reader's own
 * midnight rather than at UTC's.
 */
export function ayahOfDay(date: Date = new Date()): AyahRef {
  const days = Math.floor(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86_400_000
  )
  const index = ((days % TOTAL_AYAHS) + TOTAL_AYAHS) % TOTAL_AYAHS
  return ayahAt(index)
}