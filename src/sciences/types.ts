// The shape of a «علوم شرعية» book (schemaVersion 3.0) — the JSON is the
// book: every text in it is shown exactly as written.

export type ReadingPathId = 'quick' | 'understand' | 'deep'

/** One of the parts a lesson is built from, in the order it is read. */
export type LessonField =
  | 'story'
  | 'simple'
  | 'example'
  | 'explanation'
  | 'misconception'
  | 'comparison'
  | 'deeper'
  | 'evidence'
  | 'thread'
  | 'reflection'
  | 'task'

export interface ReadingPath {
  id: ReadingPathId
  title: string
  color: string
  minutesPerLesson: number
  fields: LessonField[]
  description: string
}

export type Evidence =
  | {
      type: 'quran'; text: string; textVocalized?: string; reference: string; surah?: number; ayahFrom?: number; ayahTo?: number
      /** «التفسير الميسر» of the ayah, as published (added by the build script). */
      tafsir?: string
    }
  | { type: 'hadith'; text: string; reference: string }

export interface Comparison {
  title: string
  columns: string[]
  rows: string[][]
}

export interface Lesson {
  id: string
  title: string
  story?: string[]
  simple?: string
  example?: string
  explanation?: string[]
  misconception?: { wrong: string; right: string }
  comparison?: Comparison
  deeper?: string
  evidence?: Evidence[]
  thread?: string
  reflection?: string
  task?: string
  wordCount?: Partial<Record<ReadingPathId, number>>
}

export interface MindNode {
  label: string
  children?: MindNode[]
}

export interface QuizItem {
  id: string
  question: string
  options: string[]
  /** 0-based. */
  correctIndex: number
  explanation?: string
}

export interface Chapter {
  id: string
  order: number
  title: string
  question?: string
  summary?: string
  lessons: Lesson[]
  mindmap?: MindNode
  quiz?: QuizItem[]
  takeaways?: string[]
  faq?: { question: string; answer: string }[]
  practice?: string[]
  image?: { file?: string; svg?: string; alt?: string }
  /** Only its titles are on the phone: the rest comes with the book's purchase. */
  locked?: boolean
  /** The chapter's «رحلة الافتتاح», made of its own parts by the build script. */
  journey?: Journey
}

export interface PlanDay {
  day: number
  chapterId: string
  lessonIds: string[]
  title: string
  task?: string
}

export interface SciBook {
  schemaVersion: string
  book: {
    id: string
    title: string
    subtitle?: string
    approach?: string
    reviewStatus?: string
    characters?: { id: string; name: string; description: string }[]
    readingPaths: ReadingPath[]
  }
  chapters: Chapter[]
  relations?: { id: string; from: string; to: string; label: string; explanation?: string }[]
  glossary?: { term: string; definition: string; chapterId?: string }[]
  plan30?: PlanDay[]
  /** The version of the paid chapters on R2 this app reads. */
  paidVersion?: number
}

/** The paid chapters, as kept on R2 and downloaded after purchase. */
export interface PaidPart {
  bookId: string
  version: number
  chapters: Chapter[]
  glossary?: SciBook['glossary']
  relations?: SciBook['relations']
}

/**
 * A chapter's opening, read by scrolling: look, think, believe, reflect.
 * Every text in it is the book's own, or the published tafsir of its ayah.
 */
export interface Journey {
  /** Shown in the bar over every scene. */
  title: string
  look?: {
    /** The ayah lit word by word over the dark ground. */
    words: string[]
    reference: string
    /** Under the ayah: its tafsir, or the book's own line. */
    line: string
    lineSource?: string
  }
  think: { title: string; text: string }
  believe: {
    title: string
    /** Each column: its name on the column, its name in full, one line. */
    pillars: { short: string; name: string; line: string }[]
    done: string
    doneSource?: string
  }
  reflect: string
  /** The lesson «تابع إلى الدرس» opens. */
  firstLesson: string
}
