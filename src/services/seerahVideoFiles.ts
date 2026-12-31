// ─────────────────────────────────────────────────────────────────────────────
// The seerah's videos kept on the phone, to play with no network.
//
// Files live in the app's document directory (never the cache, which the OS
// may purge), under `seerah-video/`, one per chapter. The store remembers
// each file with the link it came from: when the link on the server changes
// (a new cut of the video), the old file is dropped and offered again.
// ─────────────────────────────────────────────────────────────────────────────

import { create } from 'zustand'
import { appVisible } from '@/appVisible'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Directory, File, Paths } from 'expo-file-system'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'

const FOLDER = 'seerah-video'

interface Saved { url: string; uri: string; size: number }

interface State {
  /** Chapter number (from 1) → the file on the phone. */
  saved: Record<string, Saved>
  /** In flight, not persisted: chapter → 0–1, or -1 while the size is unknown. */
  progress: Record<string, number>
  /** The last failure, per chapter, to show under the button. */
  error: Record<string, string>
}

export const useSeerahVideoFiles = create<State>()(
  persist(
    () => ({ saved: {}, progress: {}, error: {} }),
    {
      name: 'wird-seerah-video-files',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ saved: s.saved }),
    },
  ),
)

const handles: Record<string, AbortController> = {}

function dir(): Directory {
  const d = new Directory(Paths.document, FOLDER)
  if (!d.exists) d.create({ intermediates: true })
  return d
}

function fileFor(key: string, url: string): File {
  const ext = /\.(mp4|m4v|mov|webm)$/i.exec(url.split('?')[0])?.[1]?.toLowerCase() ?? 'mp4'
  return new File(dir(), `${key.padStart(2, '0')}.${ext}`)
}

function patch<K extends keyof State>(field: K, key: string, value: State[K][string] | undefined) {
  useSeerahVideoFiles.setState((s) => {
    const next = { ...(s[field] as Record<string, unknown>) }
    if (value === undefined) delete next[key]
    else next[key] = value
    return { [field]: next } as Partial<State>
  })
}

/** The file on the phone for a chapter's current link, if it is there and whole. */
export function localVideo(key: string, url: string | undefined): string | null {
  const s = useSeerahVideoFiles.getState().saved[key]
  if (!s || !url || s.url !== url || !canStoreFiles()) return null
  try {
    const f = new File(s.uri)
    return f.exists && f.size > 0 ? s.uri : null
  } catch {
    return null
  }
}

/** Downloads a chapter's video. Safe to call twice: the second waits on nothing. */
export async function downloadSeerahVideo(key: string, url: string): Promise<void> {
  if (handles[key]) return
  if (!canStoreFiles()) { patch('error', key, NO_STORAGE_REASON); return }
  const ctl = new AbortController()
  handles[key] = ctl
  patch('error', key, undefined)
  patch('progress', key, -1)
  try {
    // An older cut of this chapter goes first.
    const old = useSeerahVideoFiles.getState().saved[key]
    if (old && old.url !== url) { deleteFile(old.uri); patch('saved', key, undefined) }

    const target = fileFor(key, url)
    if (target.exists) target.delete()
    const file = await File.downloadFileAsync(url, target, {
      idempotent: true,
      signal: ctl.signal,
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (appVisible()) patch('progress', key, totalBytes > 0 ? bytesWritten / totalBytes : -1)
      },
    })
    // A 200 can still be an error page; a few KB is not a video.
    if (file.size < 100 * 1024) {
      deleteFile(file.uri)
      throw new Error('bad file')
    }
    patch('saved', key, { url, uri: file.uri, size: file.size })
  } catch {
    if (!ctl.signal.aborted) patch('error', key, 'التحميل ما كملش، اتأكد من النت وجرّب تاني')
    try { const t = fileFor(key, url); if (t.exists) t.delete() } catch { /* best effort */ }
  } finally {
    delete handles[key]
    patch('progress', key, undefined)
  }
}

export function cancelSeerahVideo(key: string): void {
  handles[key]?.abort()
}

export function deleteSeerahVideo(key: string): void {
  const s = useSeerahVideoFiles.getState().saved[key]
  if (s) deleteFile(s.uri)
  patch('saved', key, undefined)
}

/*
 * Every chapter at once, from the button over the seerah's cover: each one
 * downloaded in turn, so a slow line is not split thirty ways, locked or not
 * — a chapter that opens later then plays with no network too.
 */
let allStopped = false
let allRunning = false

/** The chapters (number → link) whose current video is not on the phone. */
export function missingSeerahVideos(videos: Record<string, string>): string[] {
  return Object.keys(videos)
    .filter((k) => !!videos[k] && !localVideo(k, videos[k]))
    .sort((a, b) => Number(a) - Number(b))
}

/** Downloads every chapter's video that is not here yet, one after another. */
export async function downloadAllSeerahVideos(videos: Record<string, string>): Promise<void> {
  if (allRunning) return
  allRunning = true
  allStopped = false
  try {
    for (const key of missingSeerahVideos(videos)) {
      if (allStopped) return
      await downloadSeerahVideo(key, videos[key])
      // A failure (no network) stops the round; the rest would fail the same way.
      if (useSeerahVideoFiles.getState().error[key]) return
    }
  } finally {
    allRunning = false
  }
}

/** Stops the round, and the file in flight with it. */
export function cancelAllSeerahVideos(): void {
  allStopped = true
  Object.keys(handles).forEach((k) => handles[k]?.abort())
}

/** Takes off the phone the files whose link is no longer the listed one: they would never play again. */
export function dropOldSeerahVideos(videos: Record<string, string>): void {
  for (const [key, s] of Object.entries(useSeerahVideoFiles.getState().saved)) {
    if (videos[key] !== s.url && !handles[key]) deleteSeerahVideo(key)
  }
}

/** Takes every chapter's video off the phone. */
export function deleteAllSeerahVideos(): void {
  Object.keys(useSeerahVideoFiles.getState().saved).forEach(deleteSeerahVideo)
}

function deleteFile(uri: string) {
  try { const f = new File(uri); if (f.exists) f.delete() } catch { /* already gone */ }
}

/** "٥١ ميجا" */
export function megabytes(bytes: number): string {
  const mb = Math.max(1, Math.round(bytes / (1024 * 1024)))
  return `${String(mb).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])} ميجا`
}
