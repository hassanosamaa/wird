import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * «تواشيح الفجر»: a tawshih timed to end as the dawn adhan begins (it starts
 * its own length before Fajr), from a file downloaded once so it plays with
 * no connection at that hour.
 */
interface FajrTawashihState {
  enabled: boolean
  /** The saved recording's length in seconds, measured from the file; null until measured. */
  seconds: number | null
  /** Which upload on R2 the saved file is (its ETag), to notice a new one. */
  version: string | null
  setEnabled: (enabled: boolean) => void
  setFile: (seconds: number | null, version: string | null) => void
}

export const useFajrTawashih = create<FajrTawashihState>()(
  persist(
    (set) => ({
      enabled: false,
      seconds: null,
      version: null,
      setEnabled: (enabled) => set({ enabled }),
      setFile: (seconds, version) => set({ seconds, version }),
    }),
    {
      name: 'islamic-fajr-tawashih',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled, seconds: s.seconds, version: s.version }),
    }
  )
)
