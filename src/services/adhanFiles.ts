// ─────────────────────────────────────────────────────────────────────────────
// The adhans that are not in the app but on R2 (the `adhan/` folder), and the
// dua said after them.
//
// The alarm service plays a file, not a stream, and an adhan cannot wait on a
// connection: so each is downloaded once, when it is chosen, and kept in the
// document directory, which Android does not empty the way it does the cache.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { DUA_AFTER_ADHAN, REMOTE_ADHANS, type RemoteAdhan } from '@/sounds'

const R2 = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/adhan/'

export const remoteAdhan = (id: string): RemoteAdhan | undefined => [...REMOTE_ADHANS, DUA_AFTER_ADHAN].find((a) => a.id === id)

export const adhanUrl = (a: RemoteAdhan) => R2 + a.file

function dir(): Directory {
  const d = new Directory(Paths.document, 'adhan')
  if (!d.exists) d.create({ intermediates: true })
  return d
}

/** Kept under its id, which is how the bookings tell whose adhan a path is. */
const fileOf = (id: string) => new File(dir(), `${id}.mp3`)

/** The saved adhan's URI, or null when it is not on the phone. */
export function savedAdhan(id: string): string | null {
  if (!canStoreFiles()) return null
  try {
    const f = fileOf(id)
    return f.exists && f.size > 1024 ? f.uri : null
  } catch {
    return null
  }
}

/** One download at a time for each, shared by whoever asks. */
const running = new Map<string, Promise<string>>()

/** Downloads an adhan unless it is already here; resolves with its URI once it is whole. */
export function downloadAdhan(id: string, onProgress?: (fraction: number) => void): Promise<string> {
  const busy = running.get(id)
  if (busy) return busy
  const job = (async () => {
    if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)
    const adhan = remoteAdhan(id)
    if (!adhan) throw new Error('أذان غير معروف')
    const here = savedAdhan(id)
    if (here) return here
    const temp = new File(dir(), `part-${id}.mp3`)
    try { if (temp.exists) temp.delete() } catch { /* fresh start */ }
    const got = await File.downloadFileAsync(adhanUrl(adhan), temp, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress?.(totalBytes > 0 ? bytesWritten / totalBytes : 0),
    })
    // A few hundred bytes is an error page, not a recording.
    if (got.size < 1024) {
      try { got.delete() } catch { /* best effort */ }
      throw new Error('تعذّر التحميل')
    }
    const target = fileOf(id)
    if (target.exists) target.delete()
    got.move(target)
    return target.uri
  })().finally(() => { running.delete(id) })
  running.set(id, job)
  return job
}

export function deleteAdhan(id: string): void {
  try {
    const f = fileOf(id)
    if (f.exists) f.delete()
  } catch { /* already gone */ }
}
