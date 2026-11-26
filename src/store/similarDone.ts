import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * Which entries of the similar-ayat index the reader has gone over and
 * settled — a pair («2:58|7:161») or a repeated ayah («55:13»). Kept on the
 * device, so the list remembers where they got to.
 */
interface SimilarDoneState {
  done: Record<string, true>
  toggle: (key: string) => void
}

export const useSimilarDone = create<SimilarDoneState>()(
  persist(
    (set) => ({
      done: {},
      toggle: (key) =>
        set((s) => {
          const next = { ...s.done }
          if (next[key]) delete next[key]
          else next[key] = true
          return { done: next }
        }),
    }),
    { name: 'islamic-similar-done', storage: createJSONStorage(() => AsyncStorage) }
  )
)

/** The key of a pair: the same whichever way round it is shown. */
export const pairKey = (a: string, b: string) => [a, b].sort().join('|')
