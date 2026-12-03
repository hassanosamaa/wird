import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** The tajweed lesson opened last, so the home shelf can lead back to it. */
interface LastTajweedStore {
  id: string | null
  at: number
  save: (id: string) => void
}

export const useLastTajweed = create<LastTajweedStore>()(
  persist(
    (set) => ({
      id: null,
      at: 0,
      save: (id) => set({ id, at: Date.now() }),
    }),
    {
      name: 'islamic-last-tajweed',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
)
