import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect } from 'react'
import { useRouter } from 'expo-router'
import raw from '../assets/seerah-quiz.json'
import { SEERAH, seerahChapterFromOld } from '@/seerah'
import { showAlert } from '@/components/AppAlert'

/**
 * «الأسئلة» after a chapter: a question on every point the chapter's video
 * makes, to see the reader was with it. All of them right in one go opens
 * the next chapter; a chapter without questions holds nothing back.
 *
 * The file, keyed by the chapter's number from 1; `answer` is the index of
 * the right option, and the options are shuffled when shown:
 *   { "1": [ { "q": "…", "options": ["…", "…", "…", "…"], "answer": 0, "level": 2, "note": "…" } ] }
 *
 * The same questions are climbed in «سلّم العلم» too (src/trivia.ts), so
 * each is worded to stand on its own, outside its chapter.
 */
export interface QuizItem {
  q: string
  options: string[]
  answer: number
  /** Shown once answered: the right answer, from the chapter. */
  note?: string
  /** How hard, 1 easy to 3 hard: where «سلّم العلم» puts it on its climb. */
  level?: 1 | 2 | 3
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
    {
      name: 'wird-seerah-quiz',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // The seerah's 31 chapters became 36: each pass moved to its chapter's new number.
      migrate: (persisted, version) => {
        const st = persisted as Pick<SeerahQuizState, 'passed'>
        if (version < 1 && st?.passed) {
          const next: Record<string, number> = {}
          for (const [n, at] of Object.entries(st.passed)) next[String(seerahChapterFromOld(Number(n)))] = at
          st.passed = next
        }
        return st as SeerahQuizState
      },
    },
  ),
)

/**
 * The chapter (index from 0) whose questions still hold this one shut, or
 * null when it is open: the first earlier chapter with questions not yet
 * passed. Strictly in order — a chapter marked done, or watched to the end,
 * does not open the next; only its questions passed do.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function blockerOf(index: number, passed: Record<string, number>, _marks?: Record<number, number>): number | null {
  for (let j = 0; j < index; j++) {
    if (QUIZ[String(j + 1)] && passed[String(j + 1)] == null) return j
  }
  return null
}

/**
 * Keeps a shut chapter shut however it is reached — the home page's «كمّل»,
 * the day's list, a link: sent on to the questions that open it instead.
 */
export function useSeerahGate(index: number): boolean {
  const router = useRouter()
  const passed = useSeerahQuiz((s) => s.passed)
  const blocker = Number.isInteger(index) ? blockerOf(index, passed) : null
  useEffect(() => {
    if (blocker == null) return
    router.replace(`/seerah/quiz?id=${blocker}` as never)
    showAlert(
      'الباب ده لسه مقفول',
      `جاوب أسئلة الباب ${String(blocker + 1).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])} «${SEERAH[blocker]?.title ?? ''}» كلها صح، وهو يتفتح.`,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker])
  return blocker != null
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
