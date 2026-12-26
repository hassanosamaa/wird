import { create } from 'zustand'
import type { AudioItem } from '@/data'
import { NAWAWI_AUDIO } from '@/nawawiAudio'
import { useDownloads } from '@/store/downloads'

/**
 * «حمّل الكل» for the Nawawi recordings.
 *
 * Kept here rather than in the page, so leaving the page does not lose hold
 * of it: the files go on arriving, and coming back shows how far they are
 * and can still stop them.
 */
interface NawawiDownload {
  /** The recording arriving now, or null when nothing is running. */
  slug: string | null
  running: boolean
  start: (download: (item: AudioItem) => Promise<boolean>) => Promise<void>
  stop: (cancel: (slug: string) => void) => void
}

export const useNawawiDownload = create<NawawiDownload>()((set, get) => ({
  slug: null,
  running: false,

  start: async (download) => {
    if (get().running) return
    set({ running: true })
    try {
      // One after another, so a slow line is not split between them. What is
      // already saved is skipped, so starting again carries on.
      for (const item of NAWAWI_AUDIO) {
        if (useDownloads.getState().hasItem(item.slug)) continue
        set({ slug: item.slug })
        // Failed or stopped: the rest would only fail the same way, and the
        // player has already said why.
        if (!(await download(item))) return
      }
    } finally {
      set({ running: false, slug: null })
    }
  },

  stop: (cancel) => {
    // `running` is left to the loop, so it cannot be started twice over
    // while the file in flight is still being let go.
    const { slug } = get()
    if (slug) cancel(slug)
  },
}))
