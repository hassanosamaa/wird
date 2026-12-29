import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { AudioItem } from '@/data'

/** The episodes of «الحبيب… كأنك تراه» the listener is done with, by slug, and when each was marked. */
export type Done = Record<string, number>

interface HabibDone {
  done: Done
  /** By hand, either way. */
  toggle: (slug: string) => void
  /** Heard to its end: marked by itself. */
  mark: (slug: string) => void
}

export const useHabibDone = create<HabibDone>()(
  persist(
    (set) => ({
      done: {},
      toggle: (slug) => set(({ done }) => {
        const { [slug]: was, ...rest } = done
        return { done: was != null ? rest : { ...done, [slug]: Date.now() } }
      }),
      mark: (slug) => set(({ done }) => (done[slug] != null ? { done } : { done: { ...done, [slug]: Date.now() } })),
    }),
    { name: 'wird-habib-done', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/**
 * The episode to carry on with: the one the listener is at, unless it is over
 * (`heard`) or marked done without playing now. Then the next one not done,
 * from there on and then from the top; null when all of them are.
 */
export function nextEpisode(items: AudioItem[], at: AudioItem | undefined, heard: boolean, playing: boolean, done: Done): AudioItem | null {
  if (at && !heard && (playing || done[at.slug] == null)) return at
  const left = (it: AudioItem) => done[it.slug] == null
  return items.slice(at ? items.indexOf(at) + 1 : 0).find(left) ?? items.find(left) ?? null
}
