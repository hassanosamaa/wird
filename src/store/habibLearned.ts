import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { debouncedStorage } from '@/store/debouncedStorage'

interface HabibLearned {
  /** What the listener wrote they learned from an episode, by slug: one point to a line. */
  words: Record<string, string>
  write: (slug: string, text: string) => void
}

/** The points in what was written, without the blank ones. */
export const learnedPoints = (text: string) => text.split('\n').map((t) => t.trim()).filter(Boolean)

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
