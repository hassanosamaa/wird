import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { bookItemId, useWallet } from '@/store/wallet'
import type { ReadingPathId } from '@/sciences/types'

/** The reader's place in one book of «علوم شرعية», kept on the device. */
export interface SciProgress {
  /** Lessons read to the end. */
  done: string[]
  /** The lesson last opened. */
  last?: string
  /** How deep they read: سريع، فهم، تعمق. */
  path: ReadingPathId
  /** The day the book was first opened, for the thirty-day plan. */
  startedAt?: number
  /** What they wrote under «تأمل». */
  reflections: Record<string, string>
  /** Lessons whose «مهمة» is ticked. */
  tasks: string[]
  /** How each idea (lesson) was left: understood, or to come back to. */
  marks?: Record<string, IdeaMark>
  /** Evidence kept in «دفتري», as `<lessonId>#<index>`. */
  notebook?: string[]
  /** The layer last open — المتن ٠، الشرح ١، الدليل ٢. */
  layer?: number
  /** Where the reader stopped in each chapter's page, in points from its top. */
  offsets?: Record<string, number>
  /** «طبّقها» ticked, as `<chapterId>#<index>`. */
  practice?: string[]
  /** Sentences kept from the reading, newest first. */
  quotes?: SciQuote[]
}

/** A sentence the reader kept, with the lesson it came from. */
export interface SciQuote {
  id: string
  lesson: string
  text: string
  at: number
}

export type IdeaMark = 'got' | 'again'

const EMPTY: SciProgress = { done: [], path: 'understand', reflections: {}, tasks: [] }

interface SciState {
  books: Record<string, SciProgress>
  /**
   * Books bought in Google Play, as it last told us. Those bought with
   * points are in the wallet: ask `useBookOwned` for either.
   */
  owned: string[]
  /** The paid chapters' version kept on the phone, per book. */
  downloaded: Record<string, number>
  open: (book: string, lesson: string) => void
  finish: (book: string, lesson: string) => void
  setPath: (book: string, path: ReadingPathId) => void
  setReflection: (book: string, lesson: string, text: string) => void
  toggleTask: (book: string, lesson: string) => void
  setOwned: (owned: string[]) => void
  markDownloaded: (book: string, version: number) => void
  /** The interactive reader's own night page and text size, for every book. */
  night: boolean
  fontPx: number
  setNight: (night: boolean) => void
  setFontPx: (px: number) => void
  mark: (book: string, lesson: string, mark: IdeaMark) => void
  toggleNote: (book: string, key: string) => void
  setLayer: (book: string, layer: number) => void
  setOffset: (book: string, chapter: string, y: number) => void
  /** «وضع التركيز»: the passage at the middle of the screen clear, the rest faded. */
  focus: boolean
  setFocus: (on: boolean) => void
  togglePractice: (book: string, key: string) => void
  /** «سراج»: the warm night page, when `night` is on. */
  lamp: boolean
  setPage: (page: 'day' | 'night' | 'lamp') => void
  addQuote: (book: string, lesson: string, text: string) => void
  removeQuote: (book: string, id: string) => void
}

/** «المتن» opens at 25, and the reader moves it from 19 to 33. */
export const FONT_MIN = 19
export const FONT_MAX = 33

export const useSciences = create<SciState>()(
  persist(
    (set) => {
      const edit = (book: string, fn: (p: SciProgress) => SciProgress) =>
        set((s) => ({ books: { ...s.books, [book]: fn(s.books[book] ?? EMPTY) } }))
      return {
        books: {},
        owned: [],
        downloaded: {},
        open: (book, lesson) =>
          edit(book, (p) => ({ ...p, last: lesson, startedAt: p.startedAt ?? Date.now() })),
        finish: (book, lesson) =>
          edit(book, (p) => (p.done.includes(lesson) ? p : { ...p, done: [...p.done, lesson] })),
        setPath: (book, path) => edit(book, (p) => ({ ...p, path })),
        setReflection: (book, lesson, text) =>
          edit(book, (p) => ({ ...p, reflections: { ...p.reflections, [lesson]: text } })),
        toggleTask: (book, lesson) =>
          edit(book, (p) => ({
            ...p,
            tasks: p.tasks.includes(lesson) ? p.tasks.filter((t) => t !== lesson) : [...p.tasks, lesson],
          })),
        setOwned: (owned) => set({ owned }),
        markDownloaded: (book, version) => set((s) => ({ downloaded: { ...s.downloaded, [book]: version } })),
        night: false,
        fontPx: 25,
        setNight: (night) => set({ night }),
        setFontPx: (px) => set({ fontPx: Math.min(FONT_MAX, Math.max(FONT_MIN, px)) }),
        mark: (book, lesson, mark) =>
          edit(book, (p) => ({
            ...p,
            marks: { ...p.marks, [lesson]: mark },
            done: p.done.includes(lesson) ? p.done : [...p.done, lesson],
          })),
        toggleNote: (book, key) =>
          edit(book, (p) => {
            const list = p.notebook ?? []
            return { ...p, notebook: list.includes(key) ? list.filter((k) => k !== key) : [...list, key] }
          }),
        setLayer: (book, layer) => edit(book, (p) => ({ ...p, layer })),
        setOffset: (book, chapter, y) => edit(book, (p) => ({ ...p, offsets: { ...p.offsets, [chapter]: Math.round(y) } })),
        focus: false,
        lamp: false,
        setPage: (page) => set({ night: page !== 'day', lamp: page === 'lamp' }),
        addQuote: (book, lesson, text) =>
          edit(book, (p) => {
            const list = p.quotes ?? []
            if (list.some((q) => q.lesson === lesson && q.text === text)) return p
            return { ...p, quotes: [{ id: `${Date.now().toString(36)}${list.length}`, lesson, text, at: Date.now() }, ...list] }
          }),
        removeQuote: (book, id) => edit(book, (p) => ({ ...p, quotes: (p.quotes ?? []).filter((q) => q.id !== id) })),
        setFocus: (focus) => set({ focus }),
        togglePractice: (book, key) =>
          edit(book, (p) => {
            const list = p.practice ?? []
            return { ...p, practice: list.includes(key) ? list.filter((k) => k !== key) : [...list, key] }
          }),
      }
    },
    {
      name: 'islamic-sciences',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)

/** One book's progress, never undefined. */
export function useSciProgress(book: string): SciProgress {
  return useSciences((s) => s.books[book]) ?? EMPTY
}

/**
 * Whether the whole book is the reader's: bought in Google Play, or with
 * points. The two are kept apart, as `owned` is rewritten from the store at
 * every launch and would drop a book Google Play knows nothing of.
 */
export function useBookOwned(book: string): boolean {
  const played = useSciences((s) => s.owned.includes(book))
  const withPoints = useWallet((s) => !!s.owned[bookItemId(book)])
  return played || withPoints
}

/** The first chapter is free; the rest open once the book is bought. */
export function useChapterOpen(book: string) {
  const owned = useBookOwned(book)
  return (chapterOrder: number) => owned || chapterOrder <= 1
}

/** Which day of the thirty-day plan today is, from 1. */
export function planDay(startedAt: number | undefined, days: number) {
  if (!startedAt) return 1
  const start = new Date(startedAt)
  start.setHours(0, 0, 0, 0)
  const n = Math.floor((Date.now() - start.getTime()) / 86_400_000) + 1
  return Math.min(Math.max(n, 1), days)
}
