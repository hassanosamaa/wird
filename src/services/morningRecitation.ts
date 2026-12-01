// ─────────────────────────────────────────────────────────────────────────────
// «ورد الصبح» — Sheikh Mahmoud Ali al-Banna, a surah a morning.
//
// The recitation has to be on the phone: at six in the morning there may be
// no connection, and the alarm service plays a file, not a stream. Files are
// kept in the document directory under `morning-banna/`, one per style and
// surah, so changing the surah back does not mean downloading it again.
// ─────────────────────────────────────────────────────────────────────────────

import { Directory, File, Paths } from 'expo-file-system'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'

/** mp3quran's two al-Banna recordings: r1 مرتل, r2 مجوّد. */
export type BannaStyle = 'r1' | 'r2'

export const BANNA_STYLES: { id: BannaStyle; label: string }[] = [
  { id: 'r1', label: 'مرتل' },
  { id: 'r2', label: 'مجوّد' },
]

const BASE = 'https://cdn.mp3quran.net/audio/mahmoud-banna/'
const pad = (n: number) => String(n).padStart(3, '0')

export function bannaUrl(style: BannaStyle, surah: number): string {
  return `${BASE}${style}/${pad(surah)}.mp3`
}

function folder(): Directory {
  const dir = new Directory(Paths.document, 'morning-banna')
  if (!dir.exists) dir.create({ intermediates: true })
  return dir
}

function fileFor(style: BannaStyle, surah: number): File {
  return new File(folder(), `${style}-${pad(surah)}.mp3`)
}

/** The saved file's URI, or null when it is not on the phone. */
export function savedRecitation(style: BannaStyle, surah: number): string | null {
  if (!canStoreFiles()) return null
  try {
    const f = fileFor(style, surah)
    return f.exists && f.size > 1024 ? f.uri : null
  } catch {
    return null
  }
}

/** Every saved file, as "r1-067" keys — for marking the surah list. */
export function savedKeys(): Set<string> {
  const out = new Set<string>()
  if (!canStoreFiles()) return out
  try {
    for (const e of folder().list()) {
      if (e instanceof File && e.size > 1024) out.add(e.name.replace(/\.mp3$/, ''))
    }
  } catch { /* nothing saved yet */ }
  return out
}

export const savedKey = (style: BannaStyle, surah: number) => `${style}-${pad(surah)}`

/** Downloads one surah; resolves with the file's URI. */
export function downloadRecitation(
  style: BannaStyle,
  surah: number,
  onProgress: (fraction: number) => void,
): { promise: Promise<string>; cancel: () => void } {
  const controller = new AbortController()
  const promise = (async () => {
    if (!canStoreFiles()) throw new Error(NO_STORAGE_REASON)
    const target = fileFor(style, surah)
    if (target.exists && target.size > 1024) return target.uri
    const got = await File.downloadFileAsync(bannaUrl(style, surah), target, {
      idempotent: true,
      signal: controller.signal,
      onProgress: ({ bytesWritten, totalBytes }) =>
        onProgress(totalBytes > 0 ? bytesWritten / totalBytes : -1),
    })
    // A few hundred bytes is an error page, not a recitation.
    if (got.size < 1024) {
      try { got.delete() } catch { /* best effort */ }
      throw new Error('تعذّر تحميل التلاوة')
    }
    return got.uri
  })()
  return { promise, cancel: () => controller.abort() }
}

export function deleteRecitation(style: BannaStyle, surah: number): void {
  try {
    const f = fileFor(style, surah)
    if (f.exists) f.delete()
  } catch { /* already gone */ }
}
