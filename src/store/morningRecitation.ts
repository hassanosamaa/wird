import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { BannaStyle } from '@/services/morningRecitation'

/**
 * «ورد الصبح» — a surah recited by Sheikh Mahmoud Ali al-Banna, played
 * every morning at the hour the reader set, quietly, from a file they
 * downloaded once.
 */
interface MorningRecitationState {
  enabled: boolean
  hour: number
  minute: number
  /** مرتل (r1) or مجوّد (r2). */
  style: BannaStyle
  surah: number
  setEnabled: (enabled: boolean) => void
  setTime: (hour: number, minute: number) => void
  setStyle: (style: BannaStyle) => void
  setSurah: (surah: number) => void
}

export const useMorningRecitation = create<MorningRecitationState>()(
  persist(
    (set) => ({
      enabled: false,
      hour: 6,
      minute: 0,
      style: 'r1',
      // Al-Mulk is short enough for a morning and loved enough to be the default.
      surah: 67,
      setEnabled: (enabled) => set({ enabled }),
      setTime: (hour, minute) =>
        set({ hour: ((hour % 24) + 24) % 24, minute: ((minute % 60) + 60) % 60 }),
      setStyle: (style) => set({ style }),
      setSurah: (surah) => set({ surah }),
    }),
    {
      name: 'islamic-morning-recitation',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ enabled: s.enabled, hour: s.hour, minute: s.minute, style: s.style, surah: s.surah }),
    }
  )
)
