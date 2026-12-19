// ─────────────────────────────────────────────────────────────────────────────
// «تواشيح الفجر» — the recording, kept on the phone.
//
// Before dawn there may be no connection, and the alarm service plays a file,
// not a stream: so it is downloaded once, when the reminder is turned on, and
// kept in the document directory.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'

/** On R2, next to the seerah videos. */
export const TAWASHIH_URL = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/tawashih/fajr.mp3'

function fileOf(): File {
  const dir = new Directory(Paths.document, 'tawashih')
  if (!dir.exists) dir.create({ intermediates: true })
  return new File(dir, 'fajr.mp3')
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

/** One download at a time, shared by whoever asks. */
let running: Promise<string> | null = null

/** Downloads the recording; resolves with the file's URI. */
export function downloadTawashih(onProgress?: (fraction: number) => void): Promise<string> {
  if (running) return running
  running = (async () => {
    if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)
    const target = fileOf()
    if (target.exists && target.size > 1024) return target.uri
    const got = await File.downloadFileAsync(TAWASHIH_URL, target, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress?.(totalBytes > 0 ? bytesWritten / totalBytes : -1),
    })
    // A few hundred bytes is an error page, not a recording.
    if (got.size < 1024) {
      try { got.delete() } catch { /* best effort */ }
      throw new Error('تعذّر تحميل التواشيح')
    }
    return got.uri
  })().finally(() => { running = null })
  return running
}

export function deleteTawashih(): void {
  try {
    const f = fileOf()
    if (f.exists) f.delete()
  } catch { /* already gone */ }
}
