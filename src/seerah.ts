import raw from '../assets/seerah.json'
import rawLessons from '../assets/seerah-lessons.json'
import rawVerses from '../assets/seerah-verses.json'

/**
 * The seerah for children, told in Egyptian Arabic after «السيرة النبوية
 * للأطفال والناشئة» (شبكة الألوكة): 31 chapters from the Prophet's lineage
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

/** The chapter's whole text, for sharing or searching. */
export function chapterText(c: SeerahChapter): string {
  return c.sections
    .map((s) => (s.title ? s.title + '\n' : '') + s.paragraphs.join('\n'))
    .join('\n\n')
}
