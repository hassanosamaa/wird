import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * «تواشيح الفجر»: a tawshih before the dawn adhan, some minutes ahead of it,
 * from a file downloaded once so it plays with no connection at that hour.
 */
interface FajrTawashihState {
  enabled: boolean
  /** How long before Fajr it starts. */
  minutesBefore: number
  setEnabled: (enabled: boolean) => void
  setMinutesBefore: (minutes: number) => void
}

/** The choices offered: a quarter of an hour, half, three quarters, an hour. */
export const TAWASHIH_LEADS = [15, 30, 45, 60]

export const useFajrTawashih = create<FajrTawashihState>()(
  persist(
    (set) => ({
      enabled: false,
      minutesBefore: 15,
      setEnabled: (enabled) => set({ enabled }),
      setMinutesBefore: (minutesBefore) => set({ minutesBefore }),
    }),
    {
      name: 'islamic-fajr-tawashih',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled, minutesBefore: s.minutesBefore }),
    }
  )
)
