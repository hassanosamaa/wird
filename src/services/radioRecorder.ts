// ─────────────────────────────────────────────────────────────────────────────
// Recording إذاعة القرآن الكريم من القاهرة, to listen to later without a
// connection.
//
// A live stream never ends, so it is saved the way a download is — the
// bytes written straight to a file — and stopped by pausing that download:
// a paused download keeps what it has written. An MP3 stream is a run of
// self-contained frames, so whatever length was kept plays as it is.
// The finished file goes into the downloads list, and so into «التحميلات».
// ─────────────────────────────────────────────────────────────────────────────

import { create } from 'zustand'
import { appVisible } from '@/appVisible'
import * as Legacy from 'expo-file-system/legacy'
import { useDownloads } from '@/store/downloads'
import { CAIRO_QURAN_RADIO_URL } from '@/data/liveStations'

/** Below this it is a failed start, not a recording (≈16 s at 32 kbps). */
const MIN_BYTES = 64 * 1024

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** «السبت ٢٨/١١ · ٨:٣٠ م» — when the recording was made. */
function stamp(d: Date): string {
  const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
  const h = d.getHours()
  const h12 = h % 12 === 0 ? 12 : h % 12
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${days[d.getDay()]} ${toArabicNum(d.getDate())}/${toArabicNum(d.getMonth() + 1)} · ${toArabicNum(h12)}:${toArabicNum(m)} ${h < 12 ? 'ص' : 'م'}`
}

interface RecorderState {
  /** Set while recording. */
  startedAt: number | null
  /** When it stops on its own; null for "until I stop it". */
  until: number | null
  /** Bytes written so far. */
  written: number
  /** Starts recording for `minutes`, or until stopped when null. */
  start: (minutes: number | null) => Promise<void>
  /** Stops and keeps what was recorded. Resolves with the saved title, or null. */
  stop: () => Promise<string | null>
}

let job: Legacy.DownloadResumable | null = null
let fileUri: string | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let finishing = false

export const useRadioRecorder = create<RecorderState>()((set, get) => ({
  startedAt: null,
  until: null,
  written: 0,

  start: async (minutes) => {
    if (get().startedAt != null || !Legacy.documentDirectory) return
    const dir = Legacy.documentDirectory + 'radio-recordings/'
    await Legacy.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {})
    const now = Date.now()
    fileUri = `${dir}cairo-quran-${now}.mp3`
    job = Legacy.createDownloadResumable(
      CAIRO_QURAN_RADIO_URL,
      fileUri,
      {},
      ({ totalBytesWritten }) => { if (appVisible()) set({ written: totalBytesWritten }) },
    )
    set({ startedAt: now, until: minutes ? now + minutes * 60_000 : null, written: 0 })
    // A dropped connection ends the download by itself: keep what came.
    job.downloadAsync().then(() => { void get().stop() }, () => { void get().stop() })
    if (minutes) timer = setTimeout(() => { void get().stop() }, minutes * 60_000)
  },

  stop: async () => {
    if (finishing || get().startedAt == null) return null
    finishing = true
    if (timer) { clearTimeout(timer); timer = null }
    const startedAt = get().startedAt as number
    const uri = fileUri
    try { await job?.pauseAsync() } catch { /* already over */ }
    job = null
    fileUri = null
    set({ startedAt: null, until: null })
    let title: string | null = null
    try {
      const info = uri ? await Legacy.getInfoAsync(uri) : null
      const size = info && info.exists && !info.isDirectory ? info.size ?? 0 : 0
      if (uri && size >= MIN_BYTES) {
        const minutes = Math.max(1, Math.round((Date.now() - startedAt) / 60_000))
        title = `إذاعة القرآن الكريم · ${stamp(new Date(startedAt))}`
        useDownloads.getState().addItem({
          id: `rec-${startedAt}`,
          title,
          reciterName: `تسجيل ${toArabicNum(minutes)} دقيقة`,
          localUri: uri,
          size,
          downloadedAt: Date.now(),
        })
      } else if (uri) {
        await Legacy.deleteAsync(uri, { idempotent: true }).catch(() => {})
      }
    } finally {
      finishing = false
      set({ written: 0 })
    }
    return title
  },
}))
