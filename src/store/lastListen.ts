import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { AudioItem } from '@/data'
import { isHabibSlug } from '@/habibAudio'
import { isSeerahAudioSlug } from '@/seerahAudio'
import { useHabibDone } from '@/store/habibDone'
import { useSeerahDone } from '@/store/seerahDone'

export interface LastListen {
  item: AudioItem
  /** Seconds into the track. */
  position: number
  /** The track's real length, in seconds — not the mm:ss label on the item. */
  duration: number
  savedAt: number
}

/** Where the listener is in a series' episodes. */
export interface SeriesPlace {
  slug: string
  position: number
  duration: number
  /** Heard to its end. */
  done?: boolean
}

/** The library's recordings, by the `parentId` on them. «الحبيب… كأنك تراه» is not among them: its own card on the home page says where it stopped. */
const LIBRARY_SERIES = ['seerah', 'prophets', 'nawawi']
export const isLibraryAudio = (item: AudioItem) => LIBRARY_SERIES.includes(item.parentId)

interface LastListenStore {
  entry: LastListen | null
  /**
   * The seerah keeps its own place: thirty half-hours are heard over weeks,
   * and a surah played in between takes `entry` over.
   */
  seerah: SeriesPlace | null
  /** «الحبيب… كأنك تراه» keeps its own too, for the same reason. */
  habib: SeriesPlace | null
  /** The last recording of each of the library's series, left midway. */
  library: Record<string, LastListen>
  /**
   * Remembers where playback was, so "تابع الاستماع" can pick it back up.
   *
   * Refused for anything that isn't really resumable: a live stream has no
   * position to return to, and a track with no measured length yet (still
   * buffering) would save a position against a duration of zero, which reads
   * back as "finished" the moment it is shown.
   */
  save: (item: AudioItem, position: number, duration: number) => void
  /** A track heard to its end: nothing left in it to resume into. */
  finish: (item: AudioItem) => void
}

export const useLastListen = create<LastListenStore>()(
  persist(
    (set) => ({
      entry: null,
      seerah: null,
      habib: null,
      library: {},

      save: (item, position, duration) => {
        if (!item.url || item.duration === 'مباشر' || duration <= 0) return
        const entry = { item, position, duration, savedAt: Date.now() }
        set((s) => ({
          entry,
          ...(isLibraryAudio(item) ? { library: { ...s.library, [item.parentId]: entry } } : null),
          ...(isSeerahAudioSlug(item.slug) ? { seerah: { slug: item.slug, position, duration } } : null),
          ...(isHabibSlug(item.slug) ? { habib: { slug: item.slug, position, duration } } : null),
        }))
      },

      finish: (item) => {
        if (isHabibSlug(item.slug)) useHabibDone.getState().mark(item.slug)
        if (isSeerahAudioSlug(item.slug)) useSeerahDone.getState().mark(item.slug)
        set((s) => ({
          entry: s.entry?.item.slug === item.slug ? null : s.entry,
          library: Object.fromEntries(Object.entries(s.library).filter(([, l]) => l.item.slug !== item.slug)),
          seerah: isSeerahAudioSlug(item.slug)
            ? { slug: item.slug, position: 0, duration: s.seerah?.duration ?? 0, done: true }
            : s.seerah,
          habib: isHabibSlug(item.slug)
            ? { slug: item.slug, position: 0, duration: s.habib?.duration ?? 0, done: true }
            : s.habib,
        }))
      },
    }),
    {
      name: 'islamic-last-listen',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
