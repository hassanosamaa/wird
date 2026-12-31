import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { debouncedStorage } from '@/store/debouncedStorage'

/** The soft sound under the reading: whether it is wanted, and how loud. */
interface ReadingSoundState {
  enabled: boolean
  /** 0–1, under the phone's own volume. */
  volume: number
  /** 0–1 while its file is coming down, null otherwise. Not kept. */
  progress: number | null
  setEnabled: (on: boolean) => void
  setVolume: (v: number) => void
}

export const useReadingSound = create<ReadingSoundState>()(
  persist(
    (set) => ({
      enabled: false,
      volume: 0.5,
      progress: null,
      setEnabled: (enabled) => set({ enabled }),
      setVolume: (v) => set({ volume: Math.max(0, Math.min(1, v)) }),
    }),
    {
      name: 'wird-reading-sound',
      // A drag along the volume bar changes it many times a second.
      storage: createJSONStorage(() => debouncedStorage()),
      partialize: (s) => ({ enabled: s.enabled, volume: s.volume }),
    },
  ),
)
