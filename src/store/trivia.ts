import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

interface TriviaState {
  /** The best rung ever kept at the end of a climb, win or safe landing. */
  bestRank: number
  played: number
  record: (rank: number) => void
}

export const useTrivia = create<TriviaState>()(
  persist(
    (set) => ({
      bestRank: 0,
      played: 0,
      record: (rank) => set((s) => ({ bestRank: Math.max(s.bestRank, rank), played: s.played + 1 })),
    }),
    { name: 'trivia', storage: createJSONStorage(() => AsyncStorage) },
  ),
)
