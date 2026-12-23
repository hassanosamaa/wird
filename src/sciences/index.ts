import type { ImageSourcePropType } from 'react-native'
import type { Chapter, Lesson, SciBook } from './types'

export type { SciBook, Chapter, Lesson } from './types'

/** The library's sixth shelf. */
export const SCIENCES_TITLE = 'علوم شرعية'

/**
 * A book on the shelf: what the list needs without opening the book, and how
 * to open it. Each book is sold on its own in Google Play under `productId`;
 * its first chapter is free.
 */
export interface SciBookEntry {
  id: string
  title: string
  subtitle: string
  /** The science it belongs to — العقيدة, الفقه, الأصول… */
  science: string
  chapters: number
  lessons: number
  /** The Google Play product that opens the whole book. */
  productId: string
  cover: ImageSourcePropType
  /** A picture per chapter id. */
  images: Record<string, ImageSourcePropType>
  /** The book itself, read from the app the first time it is opened. */
  load: () => SciBook
}

const AQEEDAH_IMAGES: Record<string, ImageSourcePropType> = {
  ch01: require('../../assets/sciences/aqeedah/ch01.png'),
  ch02: require('../../assets/sciences/aqeedah/ch02.png'),
  ch03: require('../../assets/sciences/aqeedah/ch03.png'),
  ch04: require('../../assets/sciences/aqeedah/ch04.png'),
  ch05: require('../../assets/sciences/aqeedah/ch05.png'),
  ch06: require('../../assets/sciences/aqeedah/ch06.png'),
  ch07: require('../../assets/sciences/aqeedah/ch07.png'),
  ch08: require('../../assets/sciences/aqeedah/ch08.png'),
  ch09: require('../../assets/sciences/aqeedah/ch09.png'),
  ch10: require('../../assets/sciences/aqeedah/ch10.png'),
  ch11: require('../../assets/sciences/aqeedah/ch11.png'),
  ch12: require('../../assets/sciences/aqeedah/ch12.png'),
}

export const SCIENCE_BOOKS: SciBookEntry[] = [
  {
    id: 'aqeedah',
    title: 'العقيدة ببساطة',
    subtitle: 'من الصفر إلى الفهم العميق',
    science: 'العقيدة',
    chapters: 12,
    lessons: 31,
    productId: 'book_aqeedah',
    cover: AQEEDAH_IMAGES.ch01,
    images: AQEEDAH_IMAGES,
    load: () => require('../../assets/sciences/aqeedah/book.json') as SciBook,
  },
]

/** The shelf's own picture. */
export const SCIENCES_ART = SCIENCE_BOOKS[0].cover

export function sciEntry(id: string): SciBookEntry | undefined {
  return SCIENCE_BOOKS.find((b) => b.id === id)
}

const loaded = new Map<string, SciBook>()

/** The book's content, kept once read. */
export function sciBook(id: string): SciBook | undefined {
  const hit = loaded.get(id)
  if (hit) return hit
  const entry = sciEntry(id)
  if (!entry) return undefined
  const book = entry.load()
  loaded.set(id, book)
  return book
}

export interface LessonRef {
  chapter: Chapter
  lesson: Lesson
  /** Place in the whole book, from 0. */
  index: number
  /** Place in its chapter, from 0. */
  inChapter: number
}

/** Every lesson of the book in reading order. */
export function allLessons(book: SciBook): LessonRef[] {
  const out: LessonRef[] = []
  for (const chapter of book.chapters) {
    chapter.lessons.forEach((lesson, inChapter) => out.push({ chapter, lesson, index: out.length, inChapter }))
  }
  return out
}

export function findLesson(book: SciBook, lessonId: string): LessonRef | undefined {
  return allLessons(book).find((r) => r.lesson.id === lessonId)
}

export function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}
