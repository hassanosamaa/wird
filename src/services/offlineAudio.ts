// ─────────────────────────────────────────────────────────────────────────────
// Offline audio — real file downloads backed by expo-file-system.
//
// Files live in the app's document directory (never the cache, which the OS
// may purge), under `audio/`. The store in `@/store/downloads` holds the
// metadata and is persisted, so downloads survive a restart.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import type { AudioItem } from '@/data'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'

const FOLDER = 'audio'

/** Filesystem-safe filename for an item, preserving the source extension. */
function fileNameFor(item: AudioItem): string {
  const fromUrl = item.url?.split('?')[0].split('/').pop() ?? ''
  const ext = /\.(mp3|m4a|aac|ogg|wav)$/i.exec(fromUrl)?.[1]?.toLowerCase() ?? 'mp3'
  const safe = item.slug.replace(/[^a-zA-Z0-9_-]/g, '_')
  return `${safe}.${ext}`
}

function audioDir(): Directory {
  const dir = new Directory(Paths.document, FOLDER)
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

export function localFileFor(item: AudioItem): File {
  return new File(audioDir(), fileNameFor(item))
}

/** True when the item's audio is already on disk. */
export function isDownloaded(item: AudioItem): boolean {
  if (!canStoreFiles()) return false
  try {
    const file = localFileFor(item)
    return file.exists && file.size > 0
  } catch {
    return false
  }
}

export interface DownloadResult {
  uri: string
  size: number
}

export interface DownloadHandle {
  /** Resolves when the file is on disk. */
  promise: Promise<DownloadResult>
  /** Abort the transfer; the promise then rejects. */
  cancel: () => void
}

/**
 * Download an item's audio to permanent storage.
 * Throws when the item has no URL, or when the request fails.
 *
 * `onProgress` receives 0–1, or `-1` while the server withholds Content-Length.
 */
export function downloadAudio(
  item: AudioItem,
  onProgress?: (fraction: number, written: number, total: number) => void,
): DownloadHandle {
  const controller = new AbortController()

  const promise = (async (): Promise<DownloadResult> => {
    if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)
    if (!item.url) throw new Error('لا يوجد رابط لهذا المقطع')
    if (item.duration === 'مباشر') throw new Error('لا يمكن تحميل بث مباشر')

    const target = localFileFor(item)

    // Already on disk and non-empty — nothing to do.
    if (target.exists && target.size > 0) {
      return { uri: target.uri, size: target.size }
    }

    const saved = await File.downloadFileAsync(item.url, target, {
      idempotent: true,
      signal: controller.signal,
      onProgress: onProgress
        ? ({ bytesWritten, totalBytes }) => {
            onProgress(
              totalBytes > 0 ? bytesWritten / totalBytes : -1,
              bytesWritten,
              totalBytes,
            )
          }
        : undefined,
    })

    // A 200 response can still be an error page; a few KB is not audio.
    const size = saved.size
    if (size < 1024) {
      try { saved.delete() } catch { /* best effort */ }
      throw new Error('تعذّر تحميل الملف بشكل صحيح')
    }

    return { uri: saved.uri, size }
  })()

  return { promise, cancel: () => controller.abort() }
}

/** Remove an item's audio from disk. Safe to call when it isn't there. */
export function deleteAudio(item: AudioItem): void {
  if (!canStoreFiles()) return
  deleteAudioAt(localFileFor(item).uri)
}

/** Delete a file by the URI recorded at download time. */
export function deleteAudioAt(uri: string | undefined | null): void {
  if (!uri) return
  try {
    const file = new File(uri)
    if (file.exists) file.delete()
  } catch {
    // Already gone, or the directory was cleared by the user.
  }
}

/** Total bytes currently held by downloaded audio. */
export function usedBytes(): number {
  if (!canStoreFiles()) return 0
  try {
    return audioDir()
      .list()
      .reduce((sum, entry) => sum + (entry instanceof File ? entry.size : 0), 0)
  } catch {
    return 0
  }
}

/** Delete every downloaded file. Returns how many were removed. */
export function clearAll(): number {
  if (!canStoreFiles()) return 0
  try {
    const entries = audioDir().list()
    let removed = 0
    for (const entry of entries) {
      try { entry.delete(); removed += 1 } catch { /* keep going */ }
    }
    return removed
  } catch {
    return 0
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '٠'
  const mb = bytes / (1024 * 1024)
  if (mb >= 1) return toArabicNum(mb.toFixed(1)) + ' م.ب'
  return toArabicNum(Math.max(1, Math.round(bytes / 1024))) + ' ك.ب'
}

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}
