import { create } from 'zustand'
import { appVisible } from '@/appVisible'
import { askDownload } from '@/downloadConsent'
import { MADANI_PAGES } from '@/madani'
import {
  countMadaniSaved, deleteMadani, downloadMadani, MADANI_BYTES,
} from '@/services/madaniFonts'

interface MadaniStore {
  status: 'idle' | 'downloading' | 'done'
  /** Pages on the phone. */
  done: number
  failed: number
  refresh: () => void
  start: () => Promise<void>
  pause: () => void
  remove: () => void
}

/**
 * The Madani mushaf on the phone. Here rather than in the settings page so a
 * download carries on after leaving it; what is on the disk is the truth, so
 * nothing is persisted.
 */
export const useMadani = create<MadaniStore>()((set, get) => {
  let controller: AbortController | null = null
  const settle = (failed = 0) => {
    const done = countMadaniSaved()
    set({ done, failed, status: done >= MADANI_PAGES ? 'done' : 'idle' })
  }
  return {
    status: 'idle',
    done: 0,
    failed: 0,
    refresh: () => { if (get().status !== 'downloading') settle(get().failed) },
    start: async () => {
      if (get().status === 'downloading') return
      const agreed = await askDownload({
        what: 'مصحف المدينة كله (٦٠٤ صفحة)',
        bytes: MADANI_BYTES * (1 - countMadaniSaved() / MADANI_PAGES),
        note: 'الأفضل تكون على واي فاي.',
      })
      if (!agreed || get().status === 'downloading') return
      const mine = new AbortController()
      controller = mine
      set({ status: 'downloading', failed: 0 })
      let last = 0
      downloadMadani((done) => {
        const now = Date.now()
        if (mine.signal.aborted || now - last < 300 || !appVisible()) return
        last = now
        set({ done })
      }, mine.signal)
        .then(({ failed }) => { if (!mine.signal.aborted) settle(failed) })
        .catch(() => { if (!mine.signal.aborted) settle() })
    },
    pause: () => {
      controller?.abort()
      controller = null
      settle()
    },
    remove: () => {
      controller?.abort()
      controller = null
      deleteMadani()
      settle()
    },
  }
})
