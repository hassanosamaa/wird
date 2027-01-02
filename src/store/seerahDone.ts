import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Done } from '@/store/habibDone'

/**
 * What the reader is done with of the seerah's recordings and videos, and when
 * each was marked. A recording goes by its slug and a video by its link: its
 * number is only its place in the list, which the server may reorder.
 * The written chapters are marked in `unlocks`, with the day's wird.
 */
interface SeerahDone {
  done: Done
  /** By hand, either way. */
  toggle: (id: string) => void
  /** Heard or watched to its end: marked by itself. */
  mark: (id: string) => void
}

export const useSeerahDone = create<SeerahDone>()(
  persist(
    (set) => ({
      done: {},
      toggle: (id) => set(({ done }) => {
        const { [id]: was, ...rest } = done
        return { done: was != null ? rest : { ...done, [id]: Date.now() } }
      }),
      mark: (id) => set(({ done }) => (done[id] != null ? { done } : { done: { ...done, [id]: Date.now() } })),
    }),
    { name: 'wird-seerah-done', storage: createJSONStorage(() => AsyncStorage) },
  ),
)
