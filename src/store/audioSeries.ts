import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { AudioItem } from '@/data'
import { useDownloads } from '@/store/downloads'

/** The recorded series with a page of their own, by the `parentId` on their items. */
export type SeriesId = 'nawawi' | 'prophets' | 'seerah' | 'habib'

/**
 * «تشغيل الكل», per series and remembered: on, a lesson that ends is
 * followed by the next; off, as it starts, the player stops at its end.
 */
/** The downloads page has the switch too, by the same `parentId`; on, as it starts. */
type PlayAllId = SeriesId | 'downloads'

interface PlayAll {
  on: Record<PlayAllId, boolean>
  toggle: (series: PlayAllId) => void
}

export const usePlayAll = create<PlayAll>()(
  persist(
    (set) => ({
      on: { nawawi: false, prophets: false, seerah: false, habib: false, downloads: true },
      toggle: (series) => set((s) => ({ on: { ...s.on, [series]: !s.on[series] } })),
    }),
    { name: 'islamic-play-all', storage: createJSONStorage(() => AsyncStorage), partialize: (s) => ({ on: s.on }),
      // A choice saved before a series was added has no word on it: it starts off.
      merge: (saved, now) => ({ ...now, on: { ...now.on, ...(saved as Partial<PlayAll> | undefined)?.on } }),
    }
  )
)

/** Whether the player should stop once this track ends, rather than go on to the next. */
export function stopsAtEnd(item: AudioItem): boolean {
  const { on } = usePlayAll.getState()
  return item.parentId in on && !on[item.parentId as PlayAllId]
}

/**
 * «حمّل الكل», per series.
 *
 * Kept here rather than in the page, so leaving the page does not lose hold
 * of it: the files go on arriving, and coming back shows how far they are
 * and can still stop them.
 */
interface SeriesDownload {
  /** The recording arriving now in each series being saved; null between two. */
  running: Partial<Record<SeriesId, { slug: string | null }>>
  start: (series: SeriesId, items: AudioItem[], download: (item: AudioItem) => Promise<boolean>) => Promise<void>
  stop: (series: SeriesId, cancel: (slug: string) => void) => void
}

export const useSeriesDownload = create<SeriesDownload>()((set, get) => {
  const mark = (series: SeriesId, value: { slug: string | null } | undefined) =>
    set((s) => ({ running: { ...s.running, [series]: value } }))
  return {
    running: {},

    start: async (series, items, download) => {
      if (get().running[series]) return
      mark(series, { slug: null })
      try {
        // One after another, so a slow line is not split between them. What is
        // already saved is skipped, so starting again carries on.
        for (const item of items) {
          if (useDownloads.getState().hasItem(item.slug)) continue
          mark(series, { slug: item.slug })
          // Failed or stopped: the rest would only fail the same way, and the
          // player has already said why.
          if (!(await download(item))) return
        }
      } finally {
        mark(series, undefined)
      }
    },

    stop: (series, cancel) => {
      // `running` is left to the loop, so it cannot be started twice over
      // while the file in flight is still being let go.
      const slug = get().running[series]?.slug
      if (slug) cancel(slug)
    },
  }
})
