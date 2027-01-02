import { create } from 'zustand'
import { appVisible } from '@/appVisible'
import { askDownload } from '@/downloadConsent'
import { MADANI_PAGES, type MadaniPrint } from '@/madani'
import {
  countMadaniSaved, deleteMadani, downloadMadani, madaniBytes,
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
 * One print of the Madani mushaf on the phone. Here rather than in the settings page so a
 * download carries on after leaving it; what is on the disk is the truth, so
 * nothing is persisted.
 */
const downloadsOf = (print: MadaniPrint) => create<MadaniStore>()((set, get) => {
  let controller: AbortController | null = null
  const settle = (failed = 0) => {
    const done = countMadaniSaved(print)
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
        what: print === 'tajweed'
          ? 'مصحف المدينة الملوّن كله (٦٠٤ صفحة)'
          : 'مصحف المدينة كله (٦٠٤ صفحة)',
        bytes: madaniBytes(print) * (1 - countMadaniSaved(print) / MADANI_PAGES),
        note: 'الأفضل تكون على واي فاي.',
      })
      if (!agreed || get().status === 'downloading') return
      const mine = new AbortController()
      controller = mine
      set({ status: 'downloading', failed: 0 })
      let last = 0
      downloadMadani(print, (done) => {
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
      deleteMadani(print)
      settle()
    },
  }
})

export const useMadani = downloadsOf('plain')
export const useMadaniTajweed = downloadsOf('tajweed')
