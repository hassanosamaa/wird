import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** Local calendar day, which is the day the reader is actually in. */
function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

interface DayProgress {
  day: string
  /** Recitations still owed on each dhikr, by its index in the set. */
  left: Record<number, number>
}

interface AzkarProgressStore {
  byCategory: Record<string, DayProgress>
  /** What is still owed on one dhikr, or null when it has not been started. */
  remaining: (categoryId: string, index: number) => number | null
  /** Counts one recitation off. */
  count: (categoryId: string, index: number, total: number) => void
  /** How many of the set are finished. */
  done: (categoryId: string, totals: number[]) => number
  reset: (categoryId: string) => void
}

/**
 * How far through a set of azkar the reader is.
 *
 * Kept per day and cleared when the date turns over: morning azkar are said
 * each morning, and finding yesterday's tally already complete would mean the
 * set could never be started again.
 *
 * Stored by index rather than by text — the texts are long, and the API
 * returns them in a fixed order.
 */
export const useAzkarProgress = create<AzkarProgressStore>()(
  persist(
    (set, get) => ({
      byCategory: {},

      remaining: (categoryId, index) => {
        const entry = get().byCategory[categoryId]
        if (!entry || entry.day !== today()) return null
        const left = entry.left[index]
        return left === undefined ? null : left
      },

      count: (categoryId, index, total) =>
        set((s) => {
          const prev = s.byCategory[categoryId]
          // A tally from an earlier day is not carried into this one.
          const fresh = !prev || prev.day !== today()
          const left = fresh ? {} : { ...prev.left }

          const now = left[index] === undefined ? total : left[index]
          left[index] = Math.max(0, now - 1)

          return {
            byCategory: {
              ...s.byCategory,
              [categoryId]: { day: today(), left },
            },
          }
        }),

      done: (categoryId, totals) => {
        const entry = get().byCategory[categoryId]
        if (!entry || entry.day !== today()) return 0
        return totals.reduce(
          (n, _total, i) => n + (entry.left[i] === 0 ? 1 : 0),
          0
        )
      },

      reset: (categoryId) =>
        set((s) => {
          const next = { ...s.byCategory }
          delete next[categoryId]
          return { byCategory: next }
        }),
    }),
    {
      name: 'islamic-azkar-progress',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
