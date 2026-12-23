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
  | { type: 'quran'; text: string; textVocalized?: string; reference: string; surah?: number; ayahFrom?: number; ayahTo?: number }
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
