import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** Where a video was left, in seconds. */
export interface VideoPlace { position: number; duration: number; at: number }

interface VideoPlaces {
  /** By the video's link, the same whether it plays from the net or the phone. */
  places: Record<string, VideoPlace>
  /** Barely begun or watched to its end, there is nothing to go back to, and its place is dropped. */
  save: (url: string, position: number, duration: number) => void
}

const BEGUN = 5

export const useVideoPlaces = create<VideoPlaces>()(
  persist(
    (set) => ({
      places: {},
      save: (url, position, duration) => {
        if (!(duration > 0)) return
        set((s) => {
          if (position >= BEGUN && position < Math.max(duration * 0.97, duration - 10)) {
            return { places: { ...s.places, [url]: { position, duration, at: Date.now() } } }
          }
          if (!s.places[url]) return s
          const { [url]: _, ...rest } = s.places
          return { places: rest }
        })
      },
    }),
    { name: 'wird-video-places', storage: createJSONStorage(() => AsyncStorage) },
  ),
)
