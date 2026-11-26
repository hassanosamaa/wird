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

/** Today's place in a list that goes round in laps. */
export function useLap(key: string, total: number): Lap {
  const start = useUnlocks((s) => s.startDay[key])
  return lapOf(start, total)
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
        const start = get().startDay[key]
        if (start == null) return Math.max(0, Math.min(1, total))
        const elapsed = localDay() - start + 1
        return Math.max(1, Math.min(total, elapsed))
      },

      restart: (key) => set((s) => ({ startDay: { ...s.startDay, [key]: localDay() } })),
    }),
    { name: 'islamic-unlocks', storage: createJSONStorage(() => AsyncStorage) }
  )
)
