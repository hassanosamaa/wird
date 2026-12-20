import raw from '../assets/seerah.json'
import rawLessons from '../assets/seerah-lessons.json'
import rawVerses from '../assets/seerah-verses.json'
import rawLinks from '../assets/seerah-links.json'

/**
 * The seerah for children, told in Egyptian Arabic after «السيرة النبوية
 * للأطفال والناشئة» (شبكة الألوكة): 36 chapters from the Prophet's lineage
 * to his passing. Every chapter has the same three sections: the story in
 * five scenes, how its events lead into one another, and what the reader
 * takes from it. One chapter a day in the wird.
 */
export interface SeerahSection {
  /** The section's heading; null for text with none. */
  title: string | null
  paragraphs: string[]
}

export interface SeerahChapter {
  title: string
  sections: SeerahSection[]
}

export const SEERAH: SeerahChapter[] = raw as SeerahChapter[]

export const SEERAH_TITLE = 'السيرة النبوية'
export const SEERAH_SOURCE = 'مبسّطة عن «السيرة النبوية للأطفال والناشئة» · شبكة الألوكة'

/** The key the day's chapter is counted under (useUnlocks). */
export const SEERAH_KEY = 'seerah'

/**
 * The battles after Uhud that had no chapter got five of their own (22 بدر
 * الموعد وذات الرقاع, 23 بنو المصطلق والإفك, 26 بنو لحيان وذي قرد, 29 عمرة
 * القضاء, 33 حصار الطائف), and the chapters after them moved on. Old number
 * → new, both from 1; a chapter up to 21 kept its number. Every store that
 * kept a chapter number from before is carried over with it.
 */
const SEERAH_MOVED: Record<number, number> = {
  22: 24, 23: 25, 24: 27, 25: 28, 26: 30, 27: 31, 28: 32, 29: 34, 30: 35, 31: 36,
}

/** A chapter's number (from 1) in the 31-chapter seerah, as it is now. */
export function seerahChapterFromOld(n: number): number {
  return SEERAH_MOVED[n] ?? n
}

/** A /seerah route from the 31-chapter seerah, pointed at the same chapter now. */
export function seerahRouteFromOld(route: string): string {
  const at = (i: string) => String(seerahChapterFromOld(Number(i) + 1) - 1)
  return route
    .replace(/^(\/seerah\/)(\d+)(?=$|[?#])/, (_, p: string, i: string) => p + at(i))
    .replace(/^(\/seerah\/(?:video|quiz)\?(?:.*&)?id=)(\d+)/, (_, p: string, i: string) => p + at(i))
}

/**
 * At the end of each chapter, for the reader: the chapter simply put, what
 * it teaches, and a few things to do this week, different from the
 * chapter's own «هطبّق إزاي في حياتي؟». Keyed by chapter (zero-based).
 */
export interface SeerahLesson {
  plain: string
  benefit: string
  apply: string[]
}

const LESSONS = rawLessons as Record<string, SeerahLesson>

export function lessonFor(chapter: number): SeerahLesson | null {
  return LESSONS[String(chapter)] ?? null
}

/**
 * «من القرآن» — the verses revealed about a chapter's events, or that the
 * scholars of seerah cite for them. Only well-established links; a few
 * chapters have none. Text from the mushaf (quran-simple), keyed
 * "chapter:section" (zero-based); every chapter's verses sit under its
 * first section, the story.
 */
export interface SeerahVerse {
  surah: number
  from: number
  to: number
  /** The surah's name, «الأنفال». */
  name: string
  text: string
  /** How the verse connects to the event, in one line. */
  note: string
}

const VERSES = rawVerses as Record<string, SeerahVerse[]>

export function versesFor(chapter: number, section: number): SeerahVerse[] {
  return VERSES[`${chapter}:${section}`] ?? []
}

/**
 * How a chapter leads into the next, in one line, shown between the two in
 * the chapter list. Entry i links chapter i to chapter i + 1 (zero-based).
 */
const LINKS = rawLinks as string[]

export function linkAfter(chapter: number): string | null {
  return chapter < SEERAH.length - 1 ? LINKS[chapter] ?? null : null
}

/** The chapter's whole text, for sharing or searching. */
export function chapterText(c: SeerahChapter): string {
  return c.sections
    .map((s) => (s.title ? s.title + '\n' : '') + s.paragraphs.join('\n'))
    .join('\n\n')
}
