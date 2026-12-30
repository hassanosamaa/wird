import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { debouncedStorage } from '@/store/debouncedStorage'

interface HabibLearned {
  /** What the listener wrote they learned from an episode, by slug. */
  words: Record<string, string>
  write: (slug: string, text: string) => void
}

/** Saved once the typing pauses, not on every letter. */
const storage = debouncedStorage()

export const useHabibLearned = create<HabibLearned>()(
  persist(
    (set) => ({
      words: {},
      write: (slug, text) => set(({ words }) => {
        const { [slug]: _was, ...rest } = words
        // Nothing but spaces is nothing written.
        return { words: text.trim() ? { ...rest, [slug]: text } : rest }
      }),
    }),
    { name: 'wird-habib-learned', storage: createJSONStorage(() => storage) },
  ),
)
