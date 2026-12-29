import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { dayKey, markRange } from '@/hifz'
import { sectionById } from '@/memorizeMap'

export type MemorizeScope = 'juz' | 'surah'

export interface MemorizePlan {
  scope: MemorizeScope
  /** A juz number 1–30, or a surah id 1–114, depending on `scope`. */
  id: number
}

interface MemorizeState {
  plan: MemorizePlan | null
  dailyAyahs: number
  /** Ayahs confirmed memorized so far in the current plan, counted from its
   *  first ayah. Reset to zero whenever the plan itself changes. */
  done: number
  /** Local day → how many of `done` were added that day, so the same day's
   *  mark can be undone cleanly without touching an earlier day's count. */
  history: Record<string, number>
  /** The plan's length in ayahs, once the memorize screen has fetched it. */
  total: number | null

  setPlan: (plan: MemorizePlan) => void
  setTotal: (n: number) => void
  setDailyAyahs: (n: number) => void
  /**
   * Confirms today's share memorized, or takes it back if today already has
   * one — the same mark-and-unmark a reader gets on the rest of the wird.
   * `total` is the plan's whole length in ayahs, asked for here rather than
   * kept in the store, since only the screen that just fetched the scope
   * actually knows it.
   */
  toggleToday: (total: number) => void
  clearPlan: () => void

  /**
   * Sections the reader has marked memorized, by section id (`"2.5"`). Kept
   * across surahs: changing the surah never forgets what was already done.
   */
  memorized: Record<string, true>
  toggleSection: (id: string) => void
  /** Marks or unmarks a set of sections at once — a whole surah. */
  setSections: (ids: string[], on: boolean) => void

  /** Marked ayat of sections not finished yet, by surah — see `hifz.ts`. */
  loose: Record<string, number[]>
  /** Local day → ayat marked that day, less any taken back the same day. */
  days: Record<string, number>
  /** Marks or unmarks a run of ayat in a surah. */
  setAyahs: (surah: number, from: number, to: number, on: boolean) => void
}

type Marks = Pick<MemorizeState, 'memorized' | 'loose' | 'days'>

/** The one way a mark is written, whether for an ayah, a section or a surah. */
function withRange(s: Marks, surah: number, from: number, to: number, on: boolean): Marks {
  const { memorized, loose, delta } = markRange(s, surah, from, to, on)
  const day = dayKey()
  return { memorized, loose, days: { ...s.days, [day]: Math.max(0, (s.days[day] ?? 0) + delta) } }
}

function withSections(s: Marks, ids: string[], on: boolean): Marks {
  return ids.reduce<Marks>((acc, id) => {
    const sec = sectionById(id)
    return sec ? withRange(acc, sec.surah, sec.from, sec.to, on) : acc
  }, { memorized: s.memorized, loose: s.loose, days: s.days })
}

/** Local calendar day, which is the day a share of the plan belongs to. */
const today = () => dayKey()

/** Whether today's share has already been marked. */
export function markedToday(s: Pick<MemorizeState, 'history'>): boolean {
  return (s.history[today()] ?? 0) > 0
}

/** How many ayahs today itself added — 0 before it is marked. */
export function addedToday(s: Pick<MemorizeState, 'history'>): number {
  return s.history[today()] ?? 0
}

/** Today's share as 0-based [start, end) positions in the plan, held still
 *  for the whole day even after it is marked. */
export function todaysRange(
  s: Pick<MemorizeState, 'history' | 'done' | 'dailyAyahs'>, total: number
): [number, number] {
  const start = Math.max(0, s.done - addedToday(s))
  return [start, Math.min(total, start + s.dailyAyahs)]
}

export const useMemorize = create<MemorizeState>()(
  persist(
    (set) => ({
      plan: null,
      dailyAyahs: 5,
      done: 0,
      history: {},
      total: null,
      memorized: {},
      loose: {},
      days: {},

      toggleSection: (id) =>
        set((s) => withSections(s, [id], !s.memorized[id])),

      setSections: (ids, on) =>
        set((s) => withSections(s, ids, on)),

      setAyahs: (surah, from, to, on) =>
        set((s) => withRange(s, surah, from, to, on)),

      setPlan: (plan) => set({ plan, done: 0, history: {}, total: null }),
      setTotal: (total) => set({ total }),

      setDailyAyahs: (n) =>
        set({ dailyAyahs: Math.max(1, Math.min(50, Math.round(n))) }),

      toggleToday: (total) =>
        set((s) => {
          const day = today()
          const already = s.history[day] ?? 0
          if (already > 0) {
            return { done: Math.max(0, s.done - already), history: { ...s.history, [day]: 0 } }
          }
          const add = Math.max(0, Math.min(s.dailyAyahs, total - s.done))
          return { done: s.done + add, history: { ...s.history, [day]: add } }
        }),

      clearPlan: () => set({ plan: null, done: 0, history: {}, total: null }),
    }),
    {
      name: 'islamic-memorize',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // v1 dropped juz plans: a saved one is cleared so setup asks for a surah.
      migrate: (persisted, version) => {
        const s = persisted as MemorizeState
        if (version < 1 && s?.plan?.scope === 'juz') {
          return { ...s, plan: null, done: 0, history: {}, total: null }
        }
        return s
      },
    }
  )
)
