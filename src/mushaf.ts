import type { QuranAyah } from '@/quranApi'

/**
 * Does a quarter — and so possibly a hizb or a juz — begin at this ayah?
 *
 * Every hizb opens on a quarter and every juz opens on a hizb, so the one
 * test covers all three divisions; which of them it is, is what the bar
 * above the page says in words.
 *
 * The opening ayah of a surah is never marked: what runs into it belongs to
 * the surah before, which is not loaded, so there is nothing to compare.
 */
function startsQuarter(ayah: QuranAyah, prev: QuranAyah | undefined): boolean {
  return prev != null && ayah.hizbQuarter !== prev.hizbQuarter
}


/** A mushaf page's worth of a surah: the unit the printed book is cut into. */
export interface MushafPageGroup {
  page: number
  ayahs: QuranAyah[]
  /** Where its first verse sits in the surah, so a position maps back. */
  start: number
  first: number
  last: number
  /** Whether a hizb quarter opens at each of its verses. */
  quarter: boolean[]
  /** Where each verse begins within the page, as a 0–1 fraction of it. */
  fracs: number[]
  /** How much text it holds, for estimating its height before it is measured. */
  weight: number
}

/**
 * Cuts a surah into its mushaf pages.
 *
 * This is the one change that decides how the reader performs. Rendered as a
 * single block of text, a surah is a single paragraph to the text engine: one
 * attributed string, measured in one pass, with one cache entry keyed on the
 * whole of it. Touch any verse — flag it, tap it, let the recitation move on
 * — and that key changes, so the engine lays out every line again. In
 * Al-Baqarah that is some twenty-five thousand letters of a face with full
 * Uthmani marks, justified, on the UI thread, and it is the pause the reader
 * feels when they put a mark down.
 *
 * Cut into pages, the same tap re-measures one page: a few hundred letters
 * instead of twenty-five thousand, and the other forty-seven pages are not
 * touched at all. The printed book is already divided this way, so nothing
 * about the reading is invented to make it fast.
 */
export function cutIntoPages(ayahs: QuranAyah[]): MushafPageGroup[] {
  const out: MushafPageGroup[] = []

  ayahs.forEach((ayah, index) => {
    const open = out[out.length - 1]
    const quarter = startsQuarter(ayah, ayahs[index - 1])
    if (open && open.page === ayah.page) {
      open.ayahs.push(ayah)
      open.quarter.push(quarter)
      open.last = ayah.numberInSurah
    } else {
      out.push({
        page: ayah.page,
        ayahs: [ayah],
        start: index,
        first: ayah.numberInSurah,
        last: ayah.numberInSurah,
        quarter: [quarter],
        fracs: [],
        weight: 0,
      })
    }
  })

  /*
   * Where each verse falls inside its own page, by how much text comes
   * before it. Text wraps roughly in proportion to its length, and over a
   * single page — fifteen lines — that approximation is close enough to put
   * the reader on the right line.
   */
  for (const group of out) {
    const lengths = group.ayahs.map((a) => a.text.length + 5)
    const total = lengths.reduce((sum, n) => sum + n, 0) || 1
    group.weight = total
    let acc = 0
    group.fracs = lengths.map((len) => {
      const at = acc / total
      acc += len
      return at
    })
  }

  return out
}

export interface Box {
  y: number
  h: number
}

/**
 * Where each page sits down the body of the surah.
 *
 * Measured where the page has reported its layout, and estimated from how
 * much text it holds where it has not. The estimate matters more than it
 * sounds: a page reports itself once, at layout, and anything that reads the
 * boxes before that — the first scroll of a freshly opened surah, a page
 * below the fold that has not been reached — would otherwise find nothing
 * and have to guess the same answer every time, which is a reading position
 * that never moves.
 *
 * Measured and estimated boxes are never mixed. One page measured and the
 * rest estimated would stack a real height against guessed tops and put the
 * reader further out than guessing throughout.
 */
export function pageBoxes(
  pages: MushafPageGroup[],
  measured: Record<number, Box | undefined>,
  bodyHeight: number
): Box[] {
  const all = pages.every((group) => {
    const box = measured[group.page]
    return box != null && box.h > 0
  })
  if (all) return pages.map((group) => measured[group.page] as Box)

  const total = pages.reduce((sum, group) => sum + group.weight, 0) || 1
  let acc = 0
  return pages.map((group) => {
    const h = (group.weight / total) * bodyHeight
    const box = { y: acc, h }
    acc += h
    return box
  })
}

/**
 * Which verse of the surah is `local` points down its body.
 *
 * The page comes first, because a page knows its own height; the line inside
 * it is then taken from how much text comes before it, which over fifteen
 * lines is close enough. Returns an index into the surah's verses.
 */
export function ayahInView(
  pages: MushafPageGroup[],
  boxes: Box[],
  local: number
): number {
  if (pages.length === 0) return 0
  if (local <= 0) return 0

  let gi = 0
  for (let i = 0; i < pages.length; i++) {
    if (boxes[i].y <= local) gi = i
    else break
  }

  const group = pages[gi]
  const box = boxes[gi]
  const within = box.h > 0 ? Math.min(1, Math.max(0, (local - box.y) / box.h)) : 0

  let j = 0
  for (let i = 0; i < group.fracs.length; i++) {
    if (group.fracs[i] <= within) j = i
    else break
  }
  return group.start + j
}
