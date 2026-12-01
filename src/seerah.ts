import raw from '../assets/seerah.json'
import rawLessons from '../assets/seerah-lessons.json'
import rawVerses from '../assets/seerah-verses.json'

/**
 * «السيرة النبوية للأطفال والناشئة» — شبكة الألوكة.
 *
 * Restored from a PDF copy whose Arabic had broken (reversed letters, the
 * verses in a mushaf font): the book's own words, proofread back, its verses
 * taken from the mushaf, and split into its 32 chapters as its table of
 * contents has them. One chapter a day in the wird.
 */
export interface SeerahSection {
  /** A sub-heading inside the chapter; null for the text before the first. */
  title: string | null
  paragraphs: string[]
}

export interface SeerahChapter {
  title: string
  sections: SeerahSection[]
}

export const SEERAH: SeerahChapter[] = raw as SeerahChapter[]

export const SEERAH_TITLE = 'السيرة النبوية'
export const SEERAH_SOURCE = 'السيرة النبوية للأطفال والناشئة · شبكة الألوكة'

/** The key the day's chapter is counted under (useUnlocks). */
export const SEERAH_KEY = 'seerah'

/**
 * Under each section, for the reader: what happened, simply put; what it
 * teaches; and a few things to do this week. Written with AI help from the
 * section's own text — nothing added beyond it — keyed "chapter:section"
 * (zero-based).
 */
export interface SeerahLesson {
  plain: string
  benefit: string
  apply: string[]
}

const LESSONS = rawLessons as Record<string, SeerahLesson>

export function lessonFor(chapter: number, section: number): SeerahLesson | null {
  return LESSONS[`${chapter}:${section}`] ?? null
}

/**
 * «من القرآن» — the verses revealed about a section's event, or that the
 * scholars of seerah cite for it. Only well-established links; many
 * sections have none. Text from the mushaf (quran-simple), keyed like the
 * lessons.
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
