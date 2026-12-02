import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** The local day a date falls on, as a plain increasing number. */
function localDay(date: Date = new Date()): number {
  return Math.floor(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86_400_000
  )
}

/**
 * A list read round and round: first read, then recited from memory, then
 * taught to someone else, then read again from the top.
 */
export type Stage = 'read' | 'recite' | 'teach'
const STAGES: Stage[] = ['read', 'recite', 'teach']

export const STAGE_LABEL: Record<Stage, string> = {
  read: 'قراءة',
  recite: 'تسميع',
  teach: 'دعوة',
}

export interface Lap {
  /** 0 for the first time through, 1 for the second, and so on. */
  lap: number
  stage: Stage
  /** Today's item, 1-based. */
  today: number
  /** Past the first lap everything has been read once, so nothing is locked. */
  allOpen: boolean
}

export function lapOf(start: number | undefined, total: number, day: number = localDay()): Lap {
  if (start == null || total <= 0) {
    return { lap: 0, stage: 'read', today: Math.min(1, total), allOpen: false }
  }
  const n = Math.max(0, day - start)
  const lap = Math.floor(n / total)
  return { lap, stage: STAGES[lap % STAGES.length], today: (n % total) + 1, allOpen: lap > 0 }
}

/** Whether a book read a chapter a day has run out: the day after its last
 *  chapter, or its last day once that chapter has been marked. */
export function bookFinished(
  start: number | undefined, total: number, lastMarked: boolean, day: number = localDay()
): boolean {
  if (start == null || total <= 0) return false
  const n = day - start
  return n >= total || (n === total - 1 && lastMarked)
}

/* ───────────────────── moved on by marking, not by the calendar ───────────────────── */

/**
 * The lists that wait for the reader: today's item is the first one not yet
 * marked done, so a missed day leaves it where it was, and several can be
 * marked in one day. Everything else here still moves one a day.
 */
export function byMarking(key: string): boolean {
  return key === 'hadith' || key === 'names' || key === 'seerah' || key === 'tajweed' || key.startsWith('mybook:')
}

/** Where a marked list stands: its lap, which items are done, today's item. */
export interface MarkProgress {
  lap: number
  /** Item (1-based) → the local day it was marked. */
  marks: Record<number, number>
  /** The first item not yet done, 1-based. */
  current: number
}

/**
 * Read from the store, carrying over a reader who began before marking
 * existed: everything before the item the calendar had reached counts as
 * done, so nobody is sent back to the start.
 */
export function progressOf(
  st: Pick<UnlockState, 'startDay' | 'marks' | 'laps'>, key: string, total: number,
): MarkProgress {
  let marks = st.marks[key]
  let lap = st.laps[key] ?? 0
  if (marks == null) {
    marks = {}
    const start = st.startDay[key]
    if (start != null && total > 0) {
      const old = lapOf(start, total)
      lap = old.lap
      for (let i = 1; i < old.today; i++) marks[i] = start
    }
  }
  let current = total
  for (let i = 1; i <= total; i++) {
    if (marks[i] == null) { current = i; break }
  }
  return { lap, marks, current: Math.max(1, current) }
}

/** Today's place in a list that goes round in laps. */
export function useLap(key: string, total: number): Lap {
  const start = useUnlocks((s) => s.startDay[key])
  const marks = useUnlocks((s) => s.marks[key])
  const laps = useUnlocks((s) => s.laps[key])
  if (!byMarking(key)) return lapOf(start, total)
  const p = progressOf(
    { startDay: start == null ? {} : { [key]: start }, marks: marks ? { [key]: marks } : {}, laps: { [key]: laps ?? 0 } },
    key, total,
  )
  return { lap: p.lap, stage: STAGES[p.lap % STAGES.length], today: p.current, allOpen: true }
}

/** Every done item of a marked list (in this lap), for ticking a whole list. */
export function useMarks(key: string, total: number): Record<number, number> {
  const start = useUnlocks((s) => s.startDay[key])
  const marks = useUnlocks((s) => s.marks[key])
  const laps = useUnlocks((s) => s.laps[key])
  return progressOf(
    { startDay: start == null ? {} : { [key]: start }, marks: marks ? { [key]: marks } : {}, laps: { [key]: laps ?? 0 } },
    key, total,
  ).marks
}

/** Whether one item of a marked list is done (in this lap). */
export function useItemMarked(key: string, item: number, total: number): boolean {
  const start = useUnlocks((s) => s.startDay[key])
  const marks = useUnlocks((s) => s.marks[key])
  const laps = useUnlocks((s) => s.laps[key])
  const p = progressOf(
    { startDay: start == null ? {} : { [key]: start }, marks: marks ? { [key]: marks } : {}, laps: { [key]: laps ?? 0 } },
    key, total,
  )
  return p.marks[item] != null
}

interface UnlockState {
  /** The local day each drip-fed book was first opened on, keyed by its own
   *  name ('hadith', 'names', 'riyad') — set once, on the day it is first
   *  reached, never moved after that. */
  startDay: Record<string, number>

  /**
   * One more opens every day from there, forever available once it has —
   * missing a day only slows the next one down, it never takes an earlier
   * one back. Starting it here, the first time it is asked for, is what
   * "the first day" means: there is no sense in which day one could be
   * before the reader ever opened the book.
   */
  ensureStarted: (key: string) => void

  /** How many of `total` are open today — at least one, never more than
   *  `total`, and always one for a book not yet started. */
  unlockedCount: (key: string, total: number) => number

  /** Starts a list over from its first item, today. */
  restart: (key: string) => void

  /** Marked lists (see byMarking): item → the day it was marked. */
  marks: Record<string, Record<number, number>>
  /** How many times each marked list has been finished. */
  laps: Record<string, number>
  /** Marks an item done. Finishing the last open one starts the next lap. */
  mark: (key: string, item: number, total: number) => void
  /** Takes a mark back. */
  unmark: (key: string, item: number, total: number) => void
  /** Items marked today, for keeping the day's wird row honest. */
  markedToday: (key: string) => number[]
}

export const useUnlocks = create<UnlockState>()(
  persist(
    (set, get) => ({
      startDay: {},

      ensureStarted: (key) => {
        if (get().startDay[key] != null) return
        set((s) => ({ startDay: { ...s.startDay, [key]: localDay() } }))
      },

      unlockedCount: (key, total) => {
        if (byMarking(key)) return progressOf(get(), key, total).current
        const start = get().startDay[key]
        if (start == null) return Math.max(0, Math.min(1, total))
        const elapsed = localDay() - start + 1
        return Math.max(1, Math.min(total, elapsed))
      },

      restart: (key) => set((s) => ({
        startDay: { ...s.startDay, [key]: localDay() },
        marks: { ...s.marks, [key]: {} },
        laps: { ...s.laps, [key]: 0 },
      })),

      marks: {},
      laps: {},

      mark: (key, item, total) => set((s) => {
        const p = progressOf(s, key, total)
        const marks = { ...p.marks, [item]: localDay() }
        let lap = p.lap
        let next = marks
        // Every item done: the list goes round again from the top — except the
        // seerah, read as a whole book, and the tajweed course, which keep their ticks.
        let all = total > 0 && key !== 'seerah' && key !== 'tajweed'
        for (let i = 1; i <= total; i++) if (marks[i] == null) { all = false; break }
        if (all) { lap += 1; next = {} }
        return {
          startDay: s.startDay[key] == null ? { ...s.startDay, [key]: localDay() } : s.startDay,
          marks: { ...s.marks, [key]: next },
          laps: { ...s.laps, [key]: lap },
        }
      }),

      unmark: (key, item, total) => set((s) => {
        const p = progressOf(s, key, total)
        const marks = { ...p.marks }
        delete marks[item]
        return { marks: { ...s.marks, [key]: marks }, laps: { ...s.laps, [key]: p.lap } }
      }),

      markedToday: (key) => {
        const m = get().marks[key]
        if (!m) return []
        const d = localDay()
        return Object.entries(m).filter(([, day]) => day === d).map(([i]) => Number(i))
      },
    }),
    { name: 'islamic-unlocks', storage: createJSONStorage(() => AsyncStorage) }
  )
)
