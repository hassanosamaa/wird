import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** The reactions a post takes, as Facebook's: a like, a love, and an «آمين». */
export type Reaction = 'like' | 'love' | 'ameen'

export const REACTIONS: { key: Reaction; emoji: string; label: string }[] = [
  { key: 'like', emoji: '👍', label: 'أعجبني' },
  { key: 'love', emoji: '❤️', label: 'أحببته' },
  { key: 'ameen', emoji: '🤲', label: 'آمين' },
]

export const reactionOf = (key: Reaction) => REACTIONS.find((r) => r.key === key)!

/** A post's ids change with the day; what was done to them is kept a week and then let go. */
const KEEP_MS = 7 * 24 * 60 * 60 * 1000

interface State {
  /** The reader's own reaction to each post. */
  mine: Record<string, { r: Reaction; at: number }>
  /** How many times the reader shared each post. */
  shared: Record<string, { n: number; at: number }>
  /** The option the reader chose on each poll. A vote is final, as on a poll. */
  votes: Record<string, { i: number; at: number }>
  react: (id: string, r: Reaction | null) => void
  share: (id: string) => void
  vote: (id: string, i: number) => void
}

function prune<T extends { at: number }>(rec: Record<string, T>): Record<string, T> {
  const cutoff = Date.now() - KEEP_MS
  const out: Record<string, T> = {}
  for (const [k, v] of Object.entries(rec)) if (v.at >= cutoff) out[k] = v
  return out
}

export const useFeedReactions = create<State>()(
  persist(
    (set) => ({
      mine: {},
      shared: {},
      votes: {},
      react: (id, r) =>
        set((s) => {
          const mine = prune(s.mine)
          if (r) mine[id] = { r, at: Date.now() }
          else delete mine[id]
          return { mine }
        }),
      vote: (id, i) =>
        set((s) => {
          if (s.votes?.[id]) return {}
          const votes = prune(s.votes ?? {})
          votes[id] = { i, at: Date.now() }
          return { votes }
        }),
      share: (id) =>
        set((s) => {
          const shared = prune(s.shared)
          shared[id] = { n: (shared[id]?.n ?? 0) + 1, at: Date.now() }
          return { shared }
        }),
    }),
    { name: 'feed-reactions', storage: createJSONStorage(() => AsyncStorage) },
  ),
)
