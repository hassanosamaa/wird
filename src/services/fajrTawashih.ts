// ─────────────────────────────────────────────────────────────────────────────
// «تواشيح الفجر» and «ابتهالات قبل المغرب» — the recordings, kept on the phone.
//
// At that hour there may be no connection, and the alarm service plays a
// file, not a stream: so each is downloaded once, when it is turned on, and
// kept in the document directory.
//
// Each starts its own length before its prayer, so it ends as the adhan
// begins. That length is measured from the file itself, and the file on R2
// (the `tawashih/` folder) is checked whenever the app opens: put a new
// recording there under the same name and every phone offers it; on a yes it
// is fetched and measured and its hour moves — no new version of the app needed.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import { createAudioPlayer } from 'expo-audio'
import { offerDownload } from '@/downloadConsent'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { RECITAL_STORES, type RecitalKind } from '@/store/fajrTawashih'

const R2 = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/tawashih/'

/** Everything that differs between the two. */
export const RECITALS: Record<RecitalKind, {
  file: string
  /** The prayer it leads into, by its key in the prayer times. */
  prayer: 'Fajr' | 'Maghrib'
  title: string
  body: string
  /** Its alarms' ids: «soft-»: any button stops it, and it never sounds over an adhan. */
  idPrefix: string
}> = {
  fajr: {
    file: 'fajr.mp3',
    prayer: 'Fajr',
    title: 'تواشيح الفجر',
    body: 'لحد أذان الفجر',
    idPrefix: 'soft-tawashih-',
  },
  maghrib: {
    file: 'maghrib.mp3',
    prayer: 'Maghrib',
    title: 'ابتهالات قبل المغرب',
    body: 'لحد أذان المغرب',
    idPrefix: 'soft-ibtihalat-',
  },
}

export const recitalUrl = (kind: RecitalKind) => R2 + RECITALS[kind].file

/** Used only until the file on the phone has been measured. */
const FALLBACK_SECONDS = 15 * 60

/** How long the recording runs, in seconds: measured from the file. */
export function recitalSeconds(kind: RecitalKind): number {
  return RECITAL_STORES[kind].getState().seconds ?? FALLBACK_SECONDS
}

function dir(): Directory {
  const d = new Directory(Paths.document, 'tawashih')
  if (!d.exists) d.create({ intermediates: true })
  return d
}

function fileOf(kind: RecitalKind): File {
  return new File(dir(), RECITALS[kind].file)
}

/** The saved file's URI, or null when it is not on the phone. */
export function savedRecital(kind: RecitalKind): string | null {
  if (!canStoreFiles()) return null
  try {
    const f = fileOf(kind)
    return f.exists && f.size > 1024 ? f.uri : null
  } catch {
    return null
  }
}

/**
 * What tells one upload from the next: R2's ETag, or failing that the size
 * and date. Null with no connection.
 */
async function remoteVersion(kind: RecitalKind): Promise<string | null> {
  try {
    const r = await fetch(recitalUrl(kind), { method: 'HEAD', cache: 'no-store' })
    if (!r.ok) return null
    const h = r.headers
    return h.get('etag') ?? `${h.get('content-length') ?? ''}|${h.get('last-modified') ?? ''}`
  } catch {
    return null
  }
}

/** The recording's length, read by loading it into a player; null if it would not load. */
async function measure(uri: string): Promise<number | null> {
  let player: ReturnType<typeof createAudioPlayer> | null = null
  try {
    player = createAudioPlayer({ uri })
    for (let i = 0; i < 50; i++) {
      const d = player.duration
      if (player.isLoaded && d > 0) return Math.round(d)
      await new Promise((r) => setTimeout(r, 200))
    }
    return null
  } catch {
    return null
  } finally {
    try { player?.remove() } catch { /* already released */ }
  }
}

/** Measures the saved file and keeps its length. */
async function remember(kind: RecitalKind, uri: string, version: string | null): Promise<void> {
  const seconds = await measure(uri)
  const st = RECITAL_STORES[kind].getState()
  st.setFile(seconds ?? st.seconds, version ?? st.version)
}

/** One download at a time for each, shared by whoever asks. */
const running: Partial<Record<RecitalKind, Promise<string>>> = {}

/**
 * Downloads the recording (again, with `fresh`, over the one kept); resolves
 * with the file's URI once it is saved and measured. The old file stays until
 * the new one is whole, so a failed download never leaves the phone with none.
 */
export function downloadRecital(
  kind: RecitalKind,
  onProgress?: (fraction: number) => void,
  fresh = false,
): Promise<string> {
  const busy = running[kind]
  if (busy) return busy
  const job = (async () => {
    if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)
    const target = fileOf(kind)
    if (!fresh && target.exists && target.size > 1024) return target.uri
    const version = await remoteVersion(kind)
    const temp = new File(dir(), `part-${RECITALS[kind].file}`)
    try { if (temp.exists) temp.delete() } catch { /* fresh start */ }
    const got = await File.downloadFileAsync(recitalUrl(kind), temp, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress?.(totalBytes > 0 ? bytesWritten / totalBytes : -1),
    })
    // A few hundred bytes is an error page, not a recording.
    if (got.size < 1024) {
      try { got.delete() } catch { /* best effort */ }
      throw new Error('تعذّر التحميل')
    }
    if (target.exists) target.delete()
    got.move(target)
    await remember(kind, target.uri, version)
    return target.uri
  })().finally(() => { delete running[kind] })
  running[kind] = job
  return job
}

/**
 * On every opening of the app, while it is on: a new recording on R2 is
 * offered, and on a yes fetched and measured, and a file never measured is measured. Resolves true
 * when the length or the file changed, so the reminders are booked again.
 */
export async function refreshRecital(kind: RecitalKind): Promise<boolean> {
  const store = RECITAL_STORES[kind]
  const st = store.getState()
  const uri = savedRecital(kind)
  if (!st.enabled || !uri) return false
  const before = st.seconds
  const version = await remoteVersion(kind)
  if (version && st.version && version !== st.version) {
    const ok = await offerDownload(`recital-${kind}-${version}`, {
      what: `التسجيل الجديد من «${RECITALS[kind].title}»`,
      url: recitalUrl(kind),
      note: 'لو مش عايزه، التسجيل اللي عندك هيفضل شغّال زي ما هو.',
    })
    if (!ok) return false
    try {
      await downloadRecital(kind, undefined, true)
    } catch {
      return false
    }
  } else if (st.seconds == null || (version && !st.version)) {
    await remember(kind, uri, version)
  }
  return store.getState().seconds !== before
}

export function deleteRecital(kind: RecitalKind): void {
  try {
    const f = fileOf(kind)
    if (f.exists) f.delete()
  } catch { /* already gone */ }
  RECITAL_STORES[kind].getState().setFile(null, null)
}
