import { useCallback, useEffect, useRef, useState } from 'react'
import { Directory, File, Paths } from 'expo-file-system'
import { createAudioPlayer, type AudioStatus } from 'expo-audio'
import { create } from 'zustand'
import { remoteUrl } from '@/services/ayahAudio'
import { askDownload, MB } from '@/downloadConsent'
import { canStoreFiles } from '@/services/storage'
import { TAJWEED_AYAT } from '@/tajweedLessons'

/**
 * The sound of the tajweed lessons: every ayah they play, in Al-Husary's
 * murattal, kept in a folder of its own.
 *
 * A pack apart from the mushaf's voices on purpose — downloading or deleting
 * the whole mushaf never touches it, and it is a few megabytes, not hundreds.
 * The lessons open only once it is all on the device, so a lesson never
 * stalls on a connection halfway through.
 */
const FOLDER = 'tajweed-husary'
/** Roughly, for the download button: ~120 KB an ayah at 64 kbps. */
export const PACK_APPROX_MB = 5
export const PACK_TOTAL = TAJWEED_AYAT.length

const pad = (n: number) => String(n).padStart(3, '0')
const nameOf = (s: number, a: number) => `${pad(s)}${pad(a)}.mp3`

function dir(): Directory {
  const d = new Directory(Paths.document, FOLDER)
  if (!d.exists) d.create({ intermediates: true })
  return d
}

/** A few hundred bytes is an error page, not a verse. */
const saved = (f: File) => f.exists && f.size > 1024

/** Where one lesson ayah plays from: the pack, or the network where files cannot be kept (web). */
export function packUri(s: number, a: number): string {
  if (!canStoreFiles()) return remoteUrl('husary', s, a)
  const f = new File(dir(), nameOf(s, a))
  // Missing from the pack (deleted mid-lesson): heard from the network instead of failing.
  return saved(f) ? f.uri : remoteUrl('husary', s, a)
}

function countSaved(): number {
  if (!canStoreFiles()) return PACK_TOTAL
  try {
    const have = new Set<string>()
    for (const e of dir().list()) if (e instanceof File && e.size > 1024) have.add(e.name)
    return TAJWEED_AYAT.filter(([s, a]) => have.has(nameOf(s, a))).length
  } catch {
    return 0
  }
}

interface PackState {
  /** How many of the pack's ayat are on the device. */
  saved: number
  /** Set while a download runs: how far it has got. */
  progress: number | null
  failed: number
  refresh: () => void
  /** Asks first, unless `asked` says the reader already agreed. */
  download: (asked?: boolean) => Promise<void>
  cancel: () => void
  remove: () => void
}

let abort: AbortController | null = null

/**
 * One store for the pack, so the lessons, the map and the downloads tab all
 * see the same progress — a download started on one carries on and shows on
 * the others.
 */
export const useTajweedPack = create<PackState>()((set, get) => ({
  saved: 0,
  progress: null,
  failed: 0,
  refresh: () => set({ saved: countSaved() }),

  download: async (asked = false) => {
    if (get().progress != null) return
    const left = 1 - countSaved() / PACK_TOTAL
    if (!asked && !(await askDownload({ what: 'صوت دروس التجويد', bytes: PACK_APPROX_MB * left * MB }))) return
    if (get().progress != null) return
    abort = new AbortController()
    const signal = abort.signal
    const d = dir()
    const missing = TAJWEED_AYAT.filter(([s, a]) => !saved(new File(d, nameOf(s, a))))
    let done = PACK_TOTAL - missing.length
    let failed = 0
    set({ progress: done, failed: 0 })
    let next = 0
    const worker = async () => {
      while (!signal.aborted && next < missing.length) {
        const [s, a] = missing[next++]
        try {
          const got = await File.downloadFileAsync(remoteUrl('husary', s, a), new File(d, nameOf(s, a)), { idempotent: true, signal })
          if (saved(got)) done++
          else { failed++; try { got.delete() } catch { /* best effort */ } }
        } catch {
          if (signal.aborted) return
          failed++
        }
        set({ progress: done })
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker))
    abort = null
    set({ progress: null, failed, saved: countSaved() })
  },

  cancel: () => { abort?.abort() },

  remove: () => {
    abort?.abort()
    try {
      const d = new Directory(Paths.document, FOLDER)
      if (d.exists) d.delete()
    } catch { /* already gone */ }
    set({ saved: canStoreFiles() ? 0 : PACK_TOTAL, progress: null })
  },
}))

/** The pack's state, read fresh from the device when a screen opens. */
export function usePack() {
  const pack = useTajweedPack()
  const refresh = useTajweedPack((s) => s.refresh)
  useEffect(() => { refresh() }, [refresh])
  return { ...pack, ready: pack.saved >= PACK_TOTAL }
}

/* ───────────────────────────── playback ───────────────────────────── */

type Player = ReturnType<typeof createAudioPlayer>

/**
 * One lesson ayah at a time, from the pack, heard `times` times over.
 *
 * A player of its own, like the mushaf's ayah voice: the lesson is not a
 * track for the player bar. The main player is paused first.
 */
export function useLessonVoice(pauseMain: () => void) {
  const playerRef = useRef<Player | null>(null)
  const subRef = useRef<{ remove: () => void } | null>(null)
  const [playing, setPlaying] = useState<{ key: string; rep: number; times: number } | null>(null)
  const stateRef = useRef(playing)
  stateRef.current = playing

  const stop = useCallback(() => {
    subRef.current?.remove()
    subRef.current = null
    const p = playerRef.current
    playerRef.current = null
    if (p) {
      try { p.pause() } catch { /* released */ }
      try { p.remove() } catch { /* released */ }
    }
    setPlaying(null)
  }, [])

  useEffect(() => stop, [stop])

  const play = useCallback((key: string, s: number, a: number, times = 1) => {
    stop()
    pauseMain()
    const player = createAudioPlayer({ uri: packUri(s, a) })
    playerRef.current = player
    let armed = false
    subRef.current = player.addListener('playbackStatusUpdate', (st: AudioStatus) => {
      if (st.playing) armed = true
      if (!st.didJustFinish || !armed) return
      armed = false
      const cur = stateRef.current
      if (cur && cur.rep < cur.times) {
        setPlaying({ ...cur, rep: cur.rep + 1 })
        player.seekTo(0).then(() => player.play()).catch(() => stop())
      } else {
        stop()
      }
    })
    setPlaying({ key, rep: 1, times })
    player.play()
  }, [stop, pauseMain])

  return { playing, play, stop }
}
