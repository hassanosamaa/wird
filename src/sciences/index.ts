import type { ImageSourcePropType } from 'react-native'
import type { Chapter, Lesson, SciBook } from './types'
import { readPaid } from './remote'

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
  /** The picture at the top of the book's home: the book's cover. */
  cover: ImageSourcePropType
  /** The book's own cover, upright, as it stands on the shelf. */
  bookCover: ImageSourcePropType
  /** The book itself, read from the app the first time it is opened. */
  load: () => SciBook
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
    cover: require('../../assets/sciences/aqeedah/cover.jpg'),
    bookCover: require('../../assets/sciences/aqeedah/cover.jpg'),
    load: () => require('../../assets/sciences/aqeedah/book.json') as SciBook,
  },
  {
    id: 'fiqh',
    title: 'الفقه ببساطة',
    subtitle: 'من الوضوء إلى القضاء',
    science: 'الفقه',
    chapters: 16,
    lessons: 32,
    productId: 'book_fiqh',
    cover: require('../../assets/sciences/fiqh/cover.jpg'),
    bookCover: require('../../assets/sciences/fiqh/cover.jpg'),
    load: () => require('../../assets/sciences/fiqh/book.json') as SciBook,
  },
  {
    id: 'quran',
    title: 'علوم القرآن ببساطة',
    subtitle: 'من نزول الوحي إلى تدبر الآيات',
    science: 'علوم القرآن',
    chapters: 13,
    lessons: 30,
    productId: 'book_quran',
    cover: require('../../assets/sciences/quran/cover.jpg'),
    bookCover: require('../../assets/sciences/quran/cover.jpg'),
    load: () => require('../../assets/sciences/quran/book.json') as SciBook,
  },
  {
    id: 'hadith',
    title: 'علم الحديث ببساطة',
    subtitle: 'كيف تعرف الصحيح وتفهمه وتعمل به',
    science: 'الحديث',
    chapters: 13,
    lessons: 30,
    productId: 'book_hadith',
    cover: require('../../assets/sciences/hadith/cover.jpg'),
    bookCover: require('../../assets/sciences/hadith/cover.jpg'),
    load: () => require('../../assets/sciences/hadith/book.json') as SciBook,
  },
  {
    id: 'sunnah',
    title: 'السنة النبوية ببساطة',
    subtitle: 'يوم واحد على هدي النبي',
    science: 'السنة',
    chapters: 13,
    lessons: 30,
    productId: 'book_sunnah',
    cover: require('../../assets/sciences/sunnah/cover.jpg'),
    bookCover: require('../../assets/sciences/sunnah/cover.jpg'),
    load: () => require('../../assets/sciences/sunnah/book.json') as SciBook,
  },
  {
    id: 'tazkiya',
    title: 'تزكية النفس ببساطة',
    subtitle: 'ثلاثون يومًا لإصلاح القلب',
    science: 'التزكية',
    chapters: 13,
    lessons: 30,
    productId: 'book_tazkiya',
    cover: require('../../assets/sciences/tazkiya/cover.jpg'),
    bookCover: require('../../assets/sciences/tazkiya/cover.jpg'),
    load: () => require('../../assets/sciences/tazkiya/book.json') as SciBook,
  },
]

/** The shelf's own picture: its card in the library, and the cover its list opens under. */
export const SCIENCES_ART = require('../../assets/sciences/cover.jpg')

export function sciEntry(id: string): SciBookEntry | undefined {
  return SCIENCE_BOOKS.find((b) => b.id === id)
}

const base = new Map<string, SciBook>()
const whole = new Map<string, SciBook>()

/**
 * The book as far as this phone has it: the app's part, and the paid
 * chapters too once they are downloaded. Kept once read; `forgetBook` after
 * a download reads it again.
 */
export function sciBook(id: string): SciBook | undefined {
  const hit = whole.get(id)
  if (hit) return hit
  const book = assemble(id)
  if (book) whole.set(id, book)
  return book
}

export function forgetBook(id: string) {
  whole.delete(id)
}

function assemble(id: string): SciBook | undefined {
  const entry = sciEntry(id)
  if (!entry) return undefined
  let book = base.get(id)
  if (!book) {
    book = entry.load()
    base.set(id, book)
  }
  const version = book.paidVersion
  if (!version || !book.chapters.some((c) => c.locked)) return book
  const paid = readPaid(id, version)
  if (!paid) return book
  const byId = new Map(paid.chapters.map((c) => [c.id, c]))
  return {
    ...book,
    chapters: book.chapters.map((c) => (c.locked && byId.has(c.id) ? byId.get(c.id)! : c)),
    glossary: paid.glossary ?? book.glossary,
    relations: paid.relations ?? book.relations,
  }
}

/** Whether the whole book is on the phone. */
export function hasWholeBook(book: SciBook) {
  return !book.chapters.some((c) => c.locked)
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
