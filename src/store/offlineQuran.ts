import { create } from 'zustand'
import {
  downloadOfflineQuran, offlineState, removeOfflineQuran,
  type DownloadHandle,
} from '@/services/offlineQuran'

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
 * The state of the offline copy of the Quran.
 *
 * Nothing here is persisted: what is on the device is the truth, and this is
 * read from it on startup. It lives outside the settings screen only so that
 * walking away mid-download does not abandon it — the transfer keeps going and
 * the screen picks it back up on return.
 */
export const useOfflineQuran = create<OfflineQuranStore>()((set, get) => {
  let handle: DownloadHandle | null = null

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
      set({
        status: state.ready ? 'ready' : 'idle',
        bytes: state.bytes,
        savedAt: state.savedAt,
        progress: state.ready ? 1 : 0,
        error: null,
      })
    },

    start: () => {
      if (get().status === 'downloading') return
      set({ status: 'downloading', progress: 0, label: '', error: null })

      handle = downloadOfflineQuran(({ fraction, label, bytes }) => {
        set({ progress: fraction, label, bytes })
      })

      handle.promise
        .then(() => {
          handle = null
          const state = offlineState()
          set({
            status: 'ready',
            progress: 1,
            label: '',
            bytes: state.bytes,
            savedAt: state.savedAt,
          })
        })
        .catch((err: unknown) => {
          handle = null
          const cancelled = err instanceof Error && /cancel|abort/i.test(err.message)
          // A cancelled download leaves nothing behind worth keeping.
          removeOfflineQuran()
          set({
            status: cancelled ? 'idle' : 'error',
            progress: 0,
            label: '',
            bytes: 0,
            savedAt: null,
            error: cancelled
              ? null
              : err instanceof Error
                ? err.message
                : 'تعذّر التنزيل',
          })
        })
    },

    cancel: () => {
      handle?.cancel()
      handle = null
      // The promise's catch does the clearing up; this only stops the wait.
      set({ status: 'idle', progress: 0, label: '' })
    },

    remove: () => {
      get().cancel()
      removeOfflineQuran()
      set({ status: 'idle', progress: 0, bytes: 0, savedAt: null, error: null })
    },
  }
})
