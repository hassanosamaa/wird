import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { LEVELS } from '@/trivia'

interface TriviaState {
  /** The best rung ever kept at the end of a climb. */
  bestRank: number
  /** The furthest ever climbed: questions answered right in one climb, kept or not. The wallet's prizes go by it. */
  reached: number
  played: number
  /** The highest level open, from 1: the gold medal won at a level opens the next. */
  open: number
  /** The best medal won at each level: 1 bronze, 2 silver, 3 gold — the level won. */
  best: Record<number, number>
  /** A question answered right: the climb has come this far. */
  reach: (passed: number) => void
  /** A climb over at `level`, with the rung and the medal it kept. */
  record: (rank: number, medal: number, level: number) => void
}

export const useTrivia = create<TriviaState>()(
  persist(
    (set) => ({
      bestRank: 0,
      reached: 0,
      played: 0,
      open: 1,
      best: {},
      reach: (passed) => set((s) => (passed > s.reached ? { reached: passed } : s)),
      record: (rank, medal, level) => set((s) => ({
        bestRank: Math.max(s.bestRank, rank),
        played: s.played + 1,
        best: { ...s.best, [level]: Math.max(s.best?.[level] ?? 0, medal) },
        open: medal === 3 && level === s.open ? Math.min(LEVELS.length, s.open + 1) : s.open,
      })),
    }),
    {
      name: 'trivia',
      storage: createJSONStorage(() => AsyncStorage),
      version: 4,
      migrate: (old, version) => {
        const s = (old ?? {}) as Partial<TriviaState>
        // Version 2 kept points at each level; a medal stands for them now.
        const best: Record<number, number> = {}
        for (const [k, v] of Object.entries(s.best ?? {})) best[Number(k)] = version < 3 ? (v >= 1000000 ? 3 : v >= 32000 ? 2 : v >= 1000 ? 1 : 0) : v
        // Version 4 went from five levels to ten: whoever had won the last one
        // finds the one after it open.
        let open = s.open ?? 1
        while (open < LEVELS.length && best[open] >= 3) open++
        return {
          ...s,
          open,
          best,
          // Before the wallet's prizes: the best rung kept is the furthest known.
          reached: s.reached ?? s.bestRank ?? 0,
        } as TriviaState
      },
    },
  ),
)

/** The levels won: gold at each. */
export const levelsWon = (best: Record<number, number> | undefined) => Object.values(best ?? {}).filter((m) => m >= 3).length

/** Whether `level` can be played: the first always, each after it once the one before is won. */
export const levelOpen = (open: number, level: number) => level <= (open ?? 1)
