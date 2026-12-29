import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * «ريلز»: short upright videos, in a row over the day's posts.
 *
 * On R2 at reels/<file>.mp4 with a poster beside each, <file>.jpg, and one
 * list of them all, newest first. A new reel is a new line in that list and
 * no update to the app: `npm run build:reels` readies the three of them.
 */
const BASE = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/reels/'

export interface Reel {
  file: string
  title: string
  /** Where the verse is from, or who recites. */
  note?: string
  seconds: number
}

export const reelVideo = (r: Reel) => `${BASE}${r.file}.mp4`
export const reelPoster = (r: Reel) => `${BASE}${r.file}.jpg`

interface ReelsState {
  /** As last read from the server, newest first. Empty: the row stays hidden. */
  reels: Reel[]
  fetchedAt: number
  /** The files opened, whose cards lose their gold edge. */
  seen: Record<string, true>
  muted: boolean
  markSeen: (file: string) => void
  toggleMuted: () => void
}

export const useReels = create<ReelsState>()(
  persist(
    (set) => ({
      reels: [],
      fetchedAt: 0,
      seen: {},
      muted: false,
      markSeen: (file) => set((s) => (s.seen[file] ? s : { seen: { ...s.seen, [file]: true } })),
      toggleMuted: () => set((s) => ({ muted: !s.muted })),
    }),
    {
      // Kept on the phone, so the row is there at once and with no network.
      name: 'wird-reels',
      storage: createJSONStorage(() => AsyncStorage),
      // The sound is back on with the next start: a reel silent for no reason seems broken.
      partialize: ({ reels, fetchedAt, seen }) => ({ reels, fetchedAt, seen }),
    },
  ),
)

/** The well-formed lines of the server's list; null if it is not a list at all. */
function parse(json: unknown): Reel[] | null {
  if (!Array.isArray(json)) return null
  const out: Reel[] = []
  const files = new Set<string>()
  for (const r of json as Record<string, unknown>[]) {
    if (typeof r?.file !== 'string' || !/^[\w-]+$/.test(r.file) || files.has(r.file)) continue
    if (typeof r.title !== 'string' || !r.title.trim()) continue
    files.add(r.file)
    out.push({
      file: r.file,
      title: r.title.trim(),
      note: typeof r.note === 'string' && r.note.trim() ? r.note.trim() : undefined,
      seconds: typeof r.seconds === 'number' ? r.seconds : 0,
    })
  }
  // A list with nothing readable in it is a damaged one; an empty one is meant.
  return json.length && !out.length ? null : out
}

/** Fetches the list again, at most every half hour. */
export async function refreshReels(): Promise<void> {
  // Before the saved copy is back, it would land on top of what is fetched.
  if (!useReels.persist.hasHydrated()) {
    const off = useReels.persist.onFinishHydration(() => { off(); void refreshReels() })
    return
  }
  if (Date.now() - useReels.getState().fetchedAt < 30 * 60_000) return
  try {
    // A query that changes each half hour gets round any cache on the way.
    const r = await fetch(`${BASE}list.json?t=${Math.floor(Date.now() / 1_800_000)}`)
    if (!r.ok) return
    const reels = parse(await r.json())
    if (reels) useReels.setState({ reels, fetchedAt: Date.now() })
  } catch { /* no network: the copy on the phone stands */ }
}
