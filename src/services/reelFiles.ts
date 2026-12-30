import { create } from 'zustand'
import { appVisible } from '@/appVisible'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Directory, File, Paths } from 'expo-file-system'
import { reelPoster, reelVideo, useReels, type Reel } from '@/reels'
import { canStoreFiles } from '@/services/storage'

/**
 * The reels kept on the phone, to watch with no network: each video with its
 * poster, under `reels/` in the app's documents, which the OS never purges.
 */
const FOLDER = 'reels'

interface State {
  /** Reel's file → its size in bytes. Written only once the whole of it is here. */
  saved: Record<string, number>
  /** In flight, not persisted: 0–1. */
  progress: Record<string, number>
  /** All of them are being fetched. Not persisted. */
  round: boolean
}

export const useReelFiles = create<State>()(
  persist(
    (): State => ({ saved: {}, progress: {}, round: false }),
    {
      name: 'wird-reel-files',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ saved }) => ({ saved }),
    },
  ),
)

/** Not in a browser. */
export const canSaveReels = canStoreFiles

function at(name: string): File {
  const dir = new Directory(Paths.document, FOLDER)
  if (!dir.exists) dir.create({ intermediates: true })
  return new File(dir, name)
}

function remove(name: string) {
  try { const f = at(name); if (f.exists) f.delete() } catch { /* already gone */ }
}

function local(file: string, ext: 'mp4' | 'jpg'): string | null {
  if (!useReelFiles.getState().saved[file] || !canStoreFiles()) return null
  try {
    const f = at(`${file}.${ext}`)
    return f.exists && f.size > 0 ? f.uri : null
  } catch {
    return null
  }
}

/** The video on the phone, or null to play it from the net. */
export const savedReelVideo = (r: Reel) => local(r.file, 'mp4')
/** The poster, from the phone where it is kept. */
export const posterOf = (r: Reel) => local(r.file, 'jpg') ?? reelPoster(r)

function without(map: Record<string, number>, file: string) {
  const { [file]: _, ...rest } = map
  return rest
}

export type Outcome = 'saved' | 'stopped' | 'failed'
const running = new Map<string, { ctl: AbortController; job: Promise<Outcome> }>()

/** Downloads one reel. Asked for twice, it is still fetched once. */
export function downloadReel(reel: Reel): Promise<Outcome> {
  const busy = running.get(reel.file)
  if (busy) return busy.job
  const ctl = new AbortController()
  const job = fetchReel(reel, ctl).finally(() => {
    running.delete(reel.file)
    useReelFiles.setState((s) => ({ progress: without(s.progress, reel.file) }))
  })
  running.set(reel.file, { ctl, job })
  return job
}

async function fetchReel(reel: Reel, ctl: AbortController): Promise<Outcome> {
  const { file } = reel
  if (savedReelVideo(reel)) return 'saved'
  const show = (n: number) => useReelFiles.setState((s) => ({ progress: { ...s.progress, [file]: n } }))
  show(0)
  try {
    const opts = { idempotent: true, signal: ctl.signal }
    await File.downloadFileAsync(reelPoster(reel), at(`${file}.jpg`), opts)
    const video = await File.downloadFileAsync(reelVideo(reel), at(`${file}.mp4`), {
      ...opts,
      onProgress: ({ bytesWritten, totalBytes }) => { if (totalBytes > 0 && appVisible()) show(bytesWritten / totalBytes) },
    })
    // A 200 can still be an error page; a few KB is not a video.
    if (video.size < 100 * 1024) throw new Error('bad file')
    if (ctl.signal.aborted) throw new Error('stopped')
    useReelFiles.setState((s) => ({ saved: { ...s.saved, [file]: video.size } }))
    return 'saved'
  } catch {
    remove(`${file}.mp4`)
    remove(`${file}.jpg`)
    return ctl.signal.aborted ? 'stopped' : 'failed'
  }
}

/**
 * The video as a file to hand to another app: the one kept on the phone, or
 * else a copy in the cache, which holds the last one shared and no more.
 * Rejects when it could not be fetched, or was stopped by `signal`.
 */
export async function reelToShare(reel: Reel, signal: AbortSignal, onProgress: (share: number) => void): Promise<string> {
  const kept = savedReelVideo(reel)
  if (kept) return kept
  const dir = new Directory(Paths.cache, 'reel-share')
  if (!dir.exists) dir.create({ intermediates: true })
  const ready = new File(dir, `${reel.file}.mp4`)
  if (ready.exists && ready.size > 0) return ready.uri
  for (const old of dir.list()) { try { old.delete() } catch { /* the next one gets it */ } }
  // Under another name until the whole of it is here, so half a video is never sent.
  const part = await File.downloadFileAsync(reelVideo(reel), new File(dir, `${reel.file}.part`), {
    idempotent: true,
    signal,
    onProgress: ({ bytesWritten, totalBytes }) => { if (totalBytes > 0) onProgress(bytesWritten / totalBytes) },
  })
  if (signal.aborted || part.size < 100 * 1024) throw new Error('bad file')
  await part.move(ready)
  return ready.uri
}

export function stopReel(file: string): void {
  running.get(file)?.ctl.abort()
}

export function deleteReel(file: string): void {
  // Out of the list first, so whatever is playing it lets go.
  useReelFiles.setState((s) => ({ saved: without(s.saved, file) }))
  remove(`${file}.mp4`)
  remove(`${file}.jpg`)
}

let round: AbortController | null = null

/** One after another, so a slow line is not split; the first failure ends it, as the rest would fail the same way. */
export async function downloadAllReels(reels: Reel[]): Promise<Outcome> {
  if (round) return 'stopped'
  const mine = round = new AbortController()
  useReelFiles.setState({ round: true })
  try {
    for (const r of reels) {
      if (mine.signal.aborted) return 'stopped'
      const out = await downloadReel(r)
      if (out !== 'saved') return out
    }
    return 'saved'
  } finally {
    round = null
    useReelFiles.setState({ round: false })
  }
}

export function stopAllReels(): void {
  round?.abort()
  running.forEach(({ ctl }) => ctl.abort())
}

export function deleteAllReels(): void {
  Object.keys(useReelFiles.getState().saved).forEach(deleteReel)
}

/** Drops from the phone what was taken down from the list. */
export function pruneReels(): void {
  const { reels } = useReels.getState()
  if (!reels.length) return
  const listed = new Set(reels.map((r) => r.file))
  Object.keys(useReelFiles.getState().saved).filter((f) => !listed.has(f)).forEach(deleteReel)
}
