import raw from '../assets/40-hadith-nawawi.json'
import { nawawiLessonName } from '@/nawawiAudio'
import { NAWAWI_LIFE, type HadithLife } from '@/nawawiLife'

export interface Hadith {
  /** One-based, in the book's own order. */
  index: number
  /** "الحديث الأول", as the text itself opens with. */
  title: string
  /** What it is about, in a few words: the same name its recording carries. */
  name: string
  /** The hadith itself, without the title line. */
  text: string
  /** Its commentary — "شرح وفوائد الحديث", with that heading taken off. */
  description: string
  /** Its meaning in short, and how to live by it. */
  life?: HadithLife
}

/** The ones past the end of the recordings. One that gets a recording takes its name from there. */
const NAMES: Record<number, string> = {
  37: 'كتابة الحسنات والسيئات',
  38: 'التقرب إلى الله بالنوافل',
  39: 'التجاوز عن الخطأ والنسيان',
  40: 'كن في الدنيا كأنك غريب',
  41: 'اتباع ما جاء به النبي ﷺ',
  42: 'سعة مغفرة الله',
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
    name: nawawiLessonName(i + 1) ?? NAMES[i + 1] ?? title,
    text: body,
    description: h.description.replace(/^شرح وفوائد الحديث\s*/, '').trim(),
    life: NAWAWI_LIFE[i],
  }
})
