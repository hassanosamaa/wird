import raw from '../assets/azkar_obj.json'

export interface Dua {
  category: string
  /** How many times it is said. Absent in the source for a handful of rows. */
  count: number | null
  /** Its virtue, where the book gives one. */
  description: string
  reference: string
  zekr: string
}

interface RawDua {
  category: string
  count: number | string
  description: string
  reference: string
  search: string
  zekr: string
}

/**
 * Every supplication in the book, by the occasion it belongs to.
 *
 * Bundled whole rather than fetched: a hundred and thirty-some occasions,
 * from waking to burying the dead, each with the words themselves and, where
 * the book gives one, what is said of saying them. `أذكار الصباح` and
 * `أذكار المساء` are in here too, alongside everything else — this is a
 * reference to browse, not the timed, counted wird those two already have
 * their own screen for.
 */
export const DUAS: Dua[] = (raw as RawDua[]).map((d) => ({
  category: d.category,
  count: d.count === '' || d.count == null ? null : Number(d.count),
  description: d.description ?? '',
  reference: d.reference ?? '',
  zekr: d.zekr,
}))

/** Every occasion, in the order the book itself gives them. */
export const DUA_CATEGORIES: string[] = (() => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const d of DUAS) {
    if (seen.has(d.category)) continue
    seen.add(d.category)
    out.push(d.category)
  }
  return out
})()

export function duasIn(category: string): Dua[] {
  return DUAS.filter((d) => d.category === category)
}
