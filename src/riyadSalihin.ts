import raw from '../assets/riyad-salihin.json'

export interface RiyadSection {
  book: string
  /** The chapter heading, "باب …". */
  section: string
  /** The chapter whole: its opening verses and every hadith under it. */
  content: string
}

interface RawSection {
  book: string | null
  section: string
  content: string
}

/** Where the source leaves a chapter's book unnamed, near the very end of it. */
const UNNAMED_BOOK = 'أبواب متفرّقة'

/**
 * Riyad as-Salihin, bundled whole — fourteen books, each cut into the
 * chapters al-Nawawi himself divided it into, with no fetch behind any of
 * it.
 *
 * Three chapters at the tail of the source carry no book name at all. Left
 * as `null` they would print as the word "null" in a list and the book
 * picker would offer a blank row for them, so they are gathered under one
 * named catch-all instead of being silently dropped.
 */
export const RIYAD: RiyadSection[] = (raw as RawSection[]).map((s) => ({
  ...s,
  book: s.book ?? UNNAMED_BOOK,
}))

/** The fourteen books, in the order the print edition runs them. */
export const RIYAD_BOOKS: string[] = (() => {
  const seen = new Set<string>()
  const out: string[] = []
  for (const s of RIYAD) {
    if (seen.has(s.book)) continue
    seen.add(s.book)
    out.push(s.book)
  }
  return out
})()

export function sectionsOf(book: string): RiyadSection[] {
  return RIYAD.filter((s) => s.book === book)
}
