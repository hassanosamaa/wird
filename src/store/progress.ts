import { useUnlocks, progressOf } from '@/store/unlocks'
import { useDaily } from '@/store/daily'
import { useMyBook } from '@/store/myBook'
import { useSciences } from '@/store/sciences'
import { HADITHS } from '@/hadithNawawi'
import { NAMES } from '@/namesOfAllah'
import { bookById } from '@/tazkiyahBooks'

/**
 * The bridge between a list marked item by item — the hadith, the Names, the
 * seerah, the reader's book — and its one row in the day's wird.
 *
 * Marking an item ticks today's row; taking back the last item marked today
 * unticks it. And the other way: ticking the row on the home page marks
 * today's item, unticking it takes back what was marked today. Either way
 * the two never disagree.
 *
 * The seerah and the Companions' stories are open whole, with no chapter of the day: marking a chapter
 * still ticks the row, but ticking the row on the home page is a plain tick.
 */

/** A wird row that stands for a marked list: its list key and length. */
function listFor(wirdId: string): { key: string; total: number } | null {
  switch (wirdId) {
    case 'hadith': return { key: 'hadith', total: HADITHS.length }
    case 'names': return { key: 'names', total: NAMES.length }
    case 'mybook': {
      const id = useMyBook.getState().bookId
      const book = id ? bookById(id) : null
      return book ? { key: `mybook:${id}`, total: book.chapters.length } : null
    }
    default: return null
  }
}

function wirdDone(wirdId: string): boolean {
  return (useDaily.getState().todayProgress()[wirdId] ?? 0) > 0
}

/** Marks or unmarks one item from its own page, and keeps the row in step. */
export function toggleItem(wirdId: string, key: string, item: number, total: number): void {
  const u = useUnlocks.getState()
  const done = progressOf(u, key, total).marks[item] != null
  if (done) {
    u.unmark(key, item, total)
    if (useUnlocks.getState().markedToday(key).length === 0 && wirdDone(wirdId)) {
      useDaily.getState().toggle(wirdId)
    }
  } else {
    u.mark(key, item, total)
    if (!wirdDone(wirdId)) useDaily.getState().toggle(wirdId)
  }
}

/** A lesson of «علوم شرعية» read to its end: the first time it is, today's row is ticked too. */
export function finishLesson(book: string, lesson: string): void {
  const st = useSciences.getState()
  if (st.books[book]?.done.includes(lesson)) return
  st.finish(book, lesson)
  if (!wirdDone('sciences')) useDaily.getState().toggle('sciences')
}

/**
 * The home page's tick for a row. Returns false for rows that are not a
 * marked list, so the caller toggles them as usual.
 */
export function toggleWirdRow(wirdId: string): boolean {
  const list = listFor(wirdId)
  if (!list) return false
  const u = useUnlocks.getState()
  if (wirdDone(wirdId)) {
    for (const item of u.markedToday(list.key)) u.unmark(list.key, item, list.total)
  } else {
    u.mark(list.key, progressOf(u, list.key, list.total).current, list.total)
  }
  useDaily.getState().toggle(wirdId)
  return true
}
