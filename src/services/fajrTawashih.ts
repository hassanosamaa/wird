// ─────────────────────────────────────────────────────────────────────────────
// «تواشيح الفجر» — the recording, kept on the phone.
//
// Before dawn there may be no connection, and the alarm service plays a file,
// not a stream: so it is downloaded once, when the reminder is turned on, and
// kept in the document directory.
//
// It starts its own length before Fajr, so it ends as the adhan begins. That
// length is measured from the file itself, and the file on R2 is checked
// whenever the app opens: put a new recording there under the same name and
// every phone fetches it, measures it and moves its hour — no new version of
// the app needed.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import { createAudioPlayer } from 'expo-audio'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { useFajrTawashih } from '@/store/fajrTawashih'

/** On R2, next to the seerah videos. */
export const TAWASHIH_URL = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/tawashih/fajr.mp3'

/** Used only until the file on the phone has been measured. */
const FALLBACK_SECONDS = 15 * 60

/** How long the recording runs, in seconds: measured from the file. */
export function tawashihSeconds(): number {
  return useFajrTawashih.getState().seconds ?? FALLBACK_SECONDS
}

function dir(): Directory {
  const d = new Directory(Paths.document, 'tawashih')
  if (!d.exists) d.create({ intermediates: true })
  return d
}

function fileOf(): File {
  return new File(dir(), 'fajr.mp3')
}

/** The saved file's URI, or null when it is not on the phone. */
export function savedTawashih(): string | null {
  if (!canStoreFiles()) return null
  try {
    const f = fileOf()
    return f.exists && f.size > 1024 ? f.uri : null
  } catch {
    return null
  }
}

/**
 * What tells one upload from the next: R2's ETag, or failing that the size
 * and date. Null with no connection.
 */
async function remoteVersion(): Promise<string | null> {
  try {
    const r = await fetch(TAWASHIH_URL, { method: 'HEAD', cache: 'no-store' })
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
async function remember(uri: string, version: string | null): Promise<void> {
  const seconds = await measure(uri)
  const st = useFajrTawashih.getState()
  st.setFile(seconds ?? st.seconds, version ?? st.version)
}

/** One download at a time, shared by whoever asks. */
let running: Promise<string> | null = null

/**
 * Downloads the recording (again, with `fresh`, over the one kept); resolves
 * with the file's URI once it is saved and measured. The old file stays until
 * the new one is whole, so a failed download never leaves the phone with none.
 */
export function downloadTawashih(onProgress?: (fraction: number) => void, fresh = false): Promise<string> {
  if (running) return running
  running = (async () => {
    if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)
    const target = fileOf()
    if (!fresh && target.exists && target.size > 1024) return target.uri
    const version = await remoteVersion()
    const temp = new File(dir(), 'fajr.part.mp3')
    try { if (temp.exists) temp.delete() } catch { /* fresh start */ }
    const got = await File.downloadFileAsync(TAWASHIH_URL, temp, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress?.(totalBytes > 0 ? bytesWritten / totalBytes : -1),
    })
    // A few hundred bytes is an error page, not a recording.
    if (got.size < 1024) {
      try { got.delete() } catch { /* best effort */ }
      throw new Error('تعذّر تحميل التواشيح')
    }
    if (target.exists) target.delete()
    got.move(target)
    await remember(target.uri, version)
    return target.uri
  })().finally(() => { running = null })
  return running
}

/**
 * On every opening of the app, while the reminder is on: a new recording on
 * R2 is fetched and measured, and a file never measured is measured. Resolves
 * true when the length or the file changed, so the reminders are booked again.
 */
export async function refreshTawashih(): Promise<boolean> {
  const st = useFajrTawashih.getState()
  const uri = savedTawashih()
  if (!st.enabled || !uri) return false
  const before = st.seconds
  const version = await remoteVersion()
  if (version && st.version && version !== st.version) {
    try {
      await downloadTawashih(undefined, true)
    } catch {
      return false
    }
  } else if (st.seconds == null || (version && !st.version)) {
    await remember(uri, version)
  }
  return useFajrTawashih.getState().seconds !== before
}

export function deleteTawashih(): void {
  try {
    const f = fileOf()
    if (f.exists) f.delete()
  } catch { /* already gone */ }
  useFajrTawashih.getState().setFile(null, null)
}
