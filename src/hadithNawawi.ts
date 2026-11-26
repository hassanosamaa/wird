import raw from '../assets/40-hadith-nawawi.json'

export interface Hadith {
  /** One-based, in the book's own order. */
  index: number
  /** "الحديث الأول", as the text itself opens with. */
  title: string
  /** The hadith itself, without the title line. */
  text: string
  /** Its commentary — "شرح وفوائد الحديث", with that heading taken off. */
  description: string
}

interface RawHadith {
  description: string
  hadith: string
}

/**
 * Imam al-Nawawi's forty — forty-two in the printed book, since Ibn Rajab's
 * two additions are kept with it as it has always been copied — bundled
 * whole, with no fetch behind any of it.
 *
 * Each entry in the source file opens with its own ordinal ("الحديث
 * الأول") on its own line, which is lifted off here into `title` so the
 * reading screen can set it apart from the body rather than repeat it.
 */
export const HADITHS: Hadith[] = (raw as RawHadith[]).map((h, i) => {
  const text = h.hadith.trim()
  const breakAt = text.indexOf('\n')
  const title = breakAt < 0 ? text : text.slice(0, breakAt).trim()
  const body = breakAt < 0 ? '' : text.slice(breakAt).trim()
  return {
    index: i + 1,
    title,
    text: body,
    description: h.description.replace(/^شرح وفوائد الحديث\s*/, '').trim(),
  }
})
