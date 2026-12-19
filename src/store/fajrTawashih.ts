import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * The recitals timed to end as an adhan begins (each starts its own length
 * before the prayer), from a file downloaded once so it plays with no
 * connection: «تواشيح الفجر» and «ابتهالات قبل المغرب».
 */
export type RecitalKind = 'fajr' | 'maghrib'

interface RecitalState {
  enabled: boolean
  /** The saved recording's length in seconds, measured from the file; null until measured. */
  seconds: number | null
  /** Which upload on R2 the saved file is (its ETag), to notice a new one. */
  version: string | null
  setEnabled: (enabled: boolean) => void
  setFile: (seconds: number | null, version: string | null) => void
}

function recitalStore(name: string) {
  return create<RecitalState>()(
    persist(
      (set) => ({
        enabled: false,
        seconds: null,
        version: null,
        setEnabled: (enabled) => set({ enabled }),
        setFile: (seconds, version) => set({ seconds, version }),
      }),
      {
        name,
        storage: createJSONStorage(() => AsyncStorage),
        partialize: (s) => ({ enabled: s.enabled, seconds: s.seconds, version: s.version }),
      }
    )
  )
}

export const useFajrTawashih = recitalStore('islamic-fajr-tawashih')
export const useMaghribIbtihalat = recitalStore('islamic-maghrib-ibtihalat')

export const RECITAL_STORES: Record<RecitalKind, typeof useFajrTawashih> = {
  fajr: useFajrTawashih,
  maghrib: useMaghribIbtihalat,
}
