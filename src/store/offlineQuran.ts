import { create } from 'zustand'
import { appVisible } from '@/appVisible'
import { askDownload } from '@/downloadConsent'
import {
  APPROX_TOTAL_BYTES, downloadOfflineQuran, offlineState, removeOfflineQuran,
} from '@/services/offlineQuran'
import {
  downloadSimpleTafsir, SIMPLE_APPROX_BYTES, isSimpleTafsirDownloaded, removeSimpleTafsir, simpleTafsirBytes,
} from '@/services/simpleTafsir'

type Status = 'idle' | 'downloading' | 'ready' | 'error'

interface OfflineQuranStore {
  status: Status
  /** 0–1 while downloading. */
  progress: number
  /** What is happening right now, in words. */
  label: string
  bytes: number
  savedAt: number | null
  error: string | null

  /** Reads the device and brings the state into line with it. */
  refresh: () => void
  start: () => void
  cancel: () => void
  remove: () => void
}

/**
 * The mushaf's share of the one progress bar; the simple tafsir — many more,
 * smaller files — takes the rest.
 */
const MUSHAF_SHARE = 0.4

/**
 * The state of the offline copy of the Quran — the text with Al-Muyassar,
 * and the simple tafsir alongside it, fetched by one button.
 *
 * Nothing here is persisted: what is on the device is the truth, and this is
 * read from it on startup. It lives outside the settings screen only so that
 * walking away mid-download does not abandon it — the transfer keeps going and
 * the screen picks it back up on return.
 *
 * "Ready" means both are here. A device that has only the mushaf (downloaded
 * before the simple tafsir existed, or stopped half way) shows the button
 * again, and pressing it fetches only what is missing.
 */
export const useOfflineQuran = create<OfflineQuranStore>()((set, get) => {
  let cancelCurrent: (() => void) | null = null
  /** Bumped on every start or cancel, so a stale run cannot write state. */
  let run = 0

  const totalBytes = () => offlineState().bytes + simpleTafsirBytes()

  return {
    status: 'idle',
    progress: 0,
    label: '',
    bytes: 0,
    savedAt: null,
    error: null,

    refresh: () => {
      // Mid-download the device is in pieces and says nothing useful.
      if (get().status === 'downloading') return
      const state = offlineState()
      const ready = state.ready && isSimpleTafsirDownloaded()
      set({
        status: ready ? 'ready' : 'idle',
        bytes: totalBytes(),
        savedAt: state.savedAt,
        progress: ready ? 1 : 0,
        error: null,
      })
    },

    start: () => {
      if (get().status === 'downloading') return
      const mine = ++run

      void (async () => {
        const mushafHere = offlineState().ready
        const agreed = await askDownload({
          what: mushafHere ? 'التفسير المبسّط' : 'المصحف كله بالتفسير',
          bytes: (mushafHere ? 0 : APPROX_TOTAL_BYTES) + SIMPLE_APPROX_BYTES,
        })
        if (!agreed || mine !== run) return false
        set({ status: 'downloading', progress: 0, label: '', error: null })

        // ── 1. the text and Al-Muyassar, unless already here ──
        if (!offlineState().ready) {
          const handle = downloadOfflineQuran(({ fraction, label }) => {
            if (mine === run && appVisible()) set({ progress: fraction * MUSHAF_SHARE, label })
          })
          cancelCurrent = handle.cancel
          try {
            await handle.promise
          } catch (err) {
            // A half-written mushaf is worth nothing: clear it.
            removeOfflineQuran()
            throw err
          }
        }
        if (mine !== run) return false

        // ── 2. the simple tafsir — whatever is missing of it ──
        set({ progress: MUSHAF_SHARE, label: 'التفسير المبسّط' })
        const simple = downloadSimpleTafsir((f) => {
          if (mine === run && appVisible()) set({ progress: MUSHAF_SHARE + f * (1 - MUSHAF_SHARE), label: 'التفسير المبسّط' })
        })
        cancelCurrent = simple.cancel
        // What has come down is kept: the next press carries on from there.
        await simple.promise
        return true
      })()
        .then((done) => {
          if (!done || mine !== run) return
          cancelCurrent = null
          set({
            status: 'ready',
            progress: 1,
            label: '',
            bytes: totalBytes(),
            savedAt: offlineState().savedAt,
          })
        })
        .catch((err: unknown) => {
          if (mine !== run) return
          cancelCurrent = null
          const cancelled = err instanceof Error && /cancel|abort/i.test(err.message)
          set({
            status: cancelled ? 'idle' : 'error',
            progress: 0,
            label: '',
            bytes: totalBytes(),
            savedAt: offlineState().savedAt,
            error: cancelled
              ? null
              : offlineState().ready
                ? 'المصحف اتحمّل، بس التفسير المبسّط ماكملش — اضغط تنزيل تاني يكمّل من مكانه.'
                : err instanceof Error
                  ? err.message
                  : 'تعذّر التنزيل',
          })
        })
    },

    cancel: () => {
      run++
      cancelCurrent?.()
      cancelCurrent = null
      // A mushaf cut off half way is cleared by its own failure path; the
      // simple tafsir keeps what it has so far.
      if (!offlineState().ready) removeOfflineQuran()
      set({ status: 'idle', progress: 0, label: '', bytes: totalBytes() })
    },

    remove: () => {
      get().cancel()
      removeOfflineQuran()
      removeSimpleTafsir()
      set({ status: 'idle', progress: 0, bytes: 0, savedAt: null, error: null })
    },
  }
})
