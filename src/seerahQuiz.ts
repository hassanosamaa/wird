import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import raw from '../assets/seerah-quiz.json'

/**
 * «الأسئلة» after a chapter: a question on every point the chapter's video
 * makes, to see the reader was with it. All of them right in one go opens
 * the next chapter; a chapter without questions holds nothing back.
 *
 * The file, keyed by the chapter's number from 1; `answer` is the index of
 * the right option, and the options are shuffled when shown:
 *   { "1": [ { "q": "…", "options": ["…", "…", "…", "…"], "answer": 0, "note": "…" } ] }
 */
export interface QuizItem {
  q: string
  options: string[]
  answer: number
  /** Shown once answered: the right answer, from the chapter. */
  note?: string
}

const QUIZ: Record<string, QuizItem[]> = {}
for (const [k, v] of Object.entries(raw as Record<string, QuizItem[]>)) {
  const items = (v ?? []).filter((x) =>
    x && typeof x.q === 'string' && Array.isArray(x.options) && x.options.length >= 2
    && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < x.options.length)
  if (items.length) QUIZ[String(Number(k))] = items
}

/** A chapter's questions, by its index from 0, or null when it has none. */
export function quizFor(index: number): QuizItem[] | null {
  return QUIZ[String(index + 1)] ?? null
}

interface SeerahQuizState {
  /** Chapter number (from 1) → when its questions were all answered right. */
  passed: Record<string, number>
  pass: (index: number) => void
}

export const useSeerahQuiz = create<SeerahQuizState>()(
  persist(
    (set) => ({
      passed: {},
      pass: (index) => set((s) => ({ passed: { ...s.passed, [String(index + 1)]: Date.now() } })),
    }),
    { name: 'wird-seerah-quiz', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/**
 * The chapter (index from 0) whose questions still hold this one shut, or
 * null when it is open: the first earlier chapter with questions not yet
 * passed. A chapter already marked done stays open, so nobody who read on
 * before the questions came is sent back.
 */
export function blockerOf(index: number, passed: Record<string, number>, marks: Record<number, number>): number | null {
  if (marks[index + 1] != null) return null
  for (let j = 0; j < index; j++) {
    if (QUIZ[String(j + 1)] && passed[String(j + 1)] == null) return j
  }
  return null
}

/** Fisher–Yates on a copy. */
export function shuffled<T>(xs: T[]): T[] {
  const a = xs.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
