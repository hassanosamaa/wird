import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { AudioItem } from '@/data'

export interface LastListen {
  item: AudioItem
  /** Seconds into the track. */
  position: number
  /** The track's real length, in seconds — not the mm:ss label on the item. */
  duration: number
  savedAt: number
}

interface LastListenStore {
  entry: LastListen | null
  /**
   * Remembers where playback was, so "تابع الاستماع" can pick it back up.
   *
   * Refused for anything that isn't really resumable: a live stream has no
   * position to return to, and a track with no measured length yet (still
   * buffering) would save a position against a duration of zero, which reads
   * back as "finished" the moment it is shown.
   */
  save: (item: AudioItem, position: number, duration: number) => void
  /** Taken down once a track has been heard to its end. */
  clear: () => void
}

export const useLastListen = create<LastListenStore>()(
  persist(
    (set) => ({
      entry: null,

      save: (item, position, duration) => {
        if (!item.url || item.duration === 'مباشر' || duration <= 0) return
        set({ entry: { item, position, duration, savedAt: Date.now() } })
      },

      clear: () => set({ entry: null }),
    }),
    {
      name: 'islamic-last-listen',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
