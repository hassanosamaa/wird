// ─────────────────────────────────────────────────────────────────────────────
// The seerah's videos kept on the phone, to play with no network.
//
// Files live in the app's document directory (never the cache, which the OS
// may purge), under `seerah-video/`. Each is known by its link, not by its
// place in the list, so the list can be put in another order without losing
// what is on the phone. A new cut of a video comes under a new link.
//
// They are large (up to 240 MB), and a line that goes quiet for a moment is
// no reason to lose them: each arrives as `part-…`, is tried again by itself
// when the connection drops, and on Android goes on from where it stopped,
// even after the app was closed. An iPhone goes on from there only after a
// stop by hand; its system waits out a dropped line on its own.
//
// One at a time, in a queue: a slow line is not split between them.
// ─────────────────────────────────────────────────────────────────────────────

import { Platform } from 'react-native'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Directory, DownloadTask, File, Paths } from 'expo-file-system'
import { appVisible, onAppVisible } from '@/appVisible'
import { showAlert } from '@/components/AppAlert'
import { canStoreFiles } from '@/services/storage'

const FOLDER = 'seerah-video'
/** A 200 can still be an error page; a few KB is not a video. */
const MIN_BYTES = 100 * 1024
/** Failures in a row, with nothing new arriving between them, before it gives up. */
const TRIES = 5
/** Left free on the phone after a video is saved. */
const SPARE_BYTES = 50 * 1024 * 1024

interface Saved { url: string; uri: string; size: number }

interface State {
  /** Link → the file on the phone. */
  saved: Record<string, Saved>
  /** The links asked for and not here yet, the one arriving first. Not kept. */
  queue: string[]
  /** How far the one arriving is, 0–1; -1 while its size is unknown. Not kept. */
  progress: Record<string, number>
  /** Why the last try at a link failed, to show on its row. Not kept. */
  error: Record<string, string>
}

export const useSeerahVideoFiles = create<State>()(
  persist(
    (): State => ({ saved: {}, queue: [], progress: {}, error: {} }),
    {
      name: 'wird-seerah-video-files',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ saved: s.saved }),
      version: 1,
      // They were kept by their place in the list.
      migrate: (old) => {
        const was = Object.values((old as Partial<State> | undefined)?.saved ?? {})
        return { saved: Object.fromEntries(was.map((s) => [s.url, s])) } as State
      },
    },
  ),
)

function patch<K extends 'saved' | 'progress' | 'error'>(field: K, url: string, value: State[K][string] | undefined) {
  useSeerahVideoFiles.setState((s) => {
    const next = { ...(s[field] as Record<string, unknown>) }
    if (value === undefined) delete next[url]
    else next[url] = value
    return { [field]: next } as Partial<State>
  })
}

/* ── the files ── */

function dir(): Directory {
  const d = new Directory(Paths.document, FOLDER)
  if (!d.exists) d.create({ intermediates: true })
  return d
}

function nameFor(url: string): string {
  const name = url.split(/[?#]/)[0].replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_').slice(-120)
  return /\.(mp4|m4v|mov|webm)$/i.test(name) ? name : `${name}.mp4`
}

const partName = (url: string) => `part-${nameFor(url)}`
const baseName = (uri: string) => uri.split('/').pop() ?? ''

/** By its name in the folder: an iPhone moves the app's folder with each update. */
const savedFile = (s: Saved) => new File(dir(), baseName(s.uri))

function deleteFile(name: string) {
  try { const f = new File(dir(), name); if (f.exists) f.delete() } catch { /* already gone */ }
}

/** The file on the phone for a link, if it is there and whole. */
export function localVideo(url: string | undefined): string | null {
  const s = url ? useSeerahVideoFiles.getState().saved[url] : undefined
  if (!s || !canStoreFiles()) return null
  try {
    const f = savedFile(s)
    return f.exists && f.size > 0 ? f.uri : null
  } catch {
    return null
  }
}

export function deleteSeerahVideo(url: string): void {
  const s = useSeerahVideoFiles.getState().saved[url]
  if (s) deleteFile(baseName(s.uri))
  patch('saved', url, undefined)
}

/** Takes every video off the phone. */
export function deleteAllSeerahVideos(): void {
  Object.keys(useSeerahVideoFiles.getState().saved).forEach(deleteSeerahVideo)
}

/** Takes off the phone what is no longer listed, and what an older download left half done. */
export function dropOldSeerahVideos(links: string[]): void {
  // Before the store is read, every file would look like nobody's.
  if (!canStoreFiles() || !useSeerahVideoFiles.persist.hasHydrated()) return
  const { saved, queue } = useSeerahVideoFiles.getState()
  const wanted = new Set([...links, ...queue])
  Object.keys(saved).filter((url) => !wanted.has(url)).forEach(deleteSeerahVideo)
  const keep = new Set([
    ...Object.values(useSeerahVideoFiles.getState().saved).map((s) => baseName(s.uri)),
    ...[...wanted].map(partName),
  ])
  try {
    for (const f of dir().list()) if (f instanceof File && !keep.has(baseName(f.uri))) f.delete()
  } catch { /* tried again with the next list */ }
}

/* ── one download ── */

interface Job {
  url: string
  stopped: boolean
  task?: DownloadTask
  pausing?: Promise<void>
  /** Ends the wait before the next try. */
  wake?: () => void
}

let job: Job | null = null
/** iPhone: what the system needs to go on with a download stopped by hand. */
const resumeData = new Map<string, string>()

class Failure extends Error {
  /** `all`: the ones after it would fail the same way. */
  constructor(readonly text: string, readonly all: boolean) { super(text) }
}

const NO_SPACE = 'مفيش مساحة كفاية على الموبايل'

function pauseTask(j: Job) {
  // Paused, not cancelled: what has arrived is kept, and a cancelled one on
  // Android can be left with no answer at all.
  if (j.task?.state === 'active') j.pausing = j.task.pauseAsync().catch(() => {})
}

function makeTask(j: Job, part: File, onBytes: (written: number, total: number) => void): { task: DownloadTask; resumed: boolean } {
  const options = {
    onProgress: ({ bytesWritten, totalBytes }: { bytesWritten: number; totalBytes: number }) => {
      // Stopped in the instant it was starting.
      if (j.stopped) pauseTask(j)
      else onBytes(bytesWritten, totalBytes)
    },
  }
  const from = Platform.OS === 'android'
    ? (part.exists && part.size > 0 ? String(part.size) : undefined)
    : resumeData.get(j.url)
  resumeData.delete(j.url)
  if (!from) return { task: new DownloadTask(j.url, part, options), resumed: false }
  return {
    task: DownloadTask.fromSavable({ url: j.url, fileUri: part.uri, isDirectory: false, resumeData: from }, options),
    resumed: true,
  }
}

/** Waits, or less if it is stopped. */
function pauseFor(j: Job, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(done, ms)
    function done() { clearTimeout(timer); j.wake = undefined; resolve() }
    j.wake = done
  })
}

/** Waits for the app to be on screen, or for a stop. */
function untilVisible(j: Job): Promise<void> {
  if (appVisible()) return Promise.resolve()
  return new Promise((resolve) => {
    const off = onAppVisible(done)
    function done() { off(); j.wake = undefined; resolve() }
    j.wake = done
  })
}

/** Brings one video whole. Returns early when stopped; throws a Failure when it cannot. */
async function fetchVideo(j: Job): Promise<void> {
  const { url } = j
  let failures = 0
  let furthest = 0
  while (!j.stopped) {
    let noSpace = false
    let shown = -1
    let first = true
    try {
      const part = new File(dir(), partName(url))
      const { task, resumed } = makeTask(j, part, (written, total) => {
        if (first && total > 0) {
          first = false
          if (total - written + SPARE_BYTES > Paths.availableDiskSpace) { noSpace = true; pauseTask(j); return }
        }
        // More has come than ever before: the line works, however often it drops.
        if (written > furthest + 512 * 1024) { furthest = written; failures = 0 }
        const at = total > 0 ? Math.floor((written / total) * 100) / 100 : -1
        if (at !== shown && appVisible()) { shown = at; patch('progress', url, at) }
      })
      j.task = task
      const file = await (resumed ? task.resumeAsync() : task.downloadAsync())
      if (file) {
        if (file.size < MIN_BYTES) { deleteFile(partName(url)); throw new Error('not a video') }
        const size = file.size
        deleteFile(nameFor(url))
        const target = new File(dir(), nameFor(url))
        await file.move(target)
        patch('saved', url, { url, uri: target.uri, size })
        return
      }
      // Paused.
      await j.pausing
      const kept = task.state === 'paused' ? task.savable().resumeData : undefined
      if (Platform.OS !== 'android' && kept) resumeData.set(url, kept)
      if (noSpace) throw new Failure(NO_SPACE, true)
      if (j.stopped) return
    } catch (e) {
      if (e instanceof Failure) throw e
      if (j.stopped) return
      const said = e instanceof Error ? e.message : String(e)
      console.warn('[seerah video]', url, said)
      if (/ENOSPC|no space/i.test(said)) throw new Failure(NO_SPACE, true)
      if (/\b(403|404|410)\b/.test(said)) throw new Failure('الفيديو مش موجود على السيرفر دلوقتي', false)
      // The part does not fit the file on the server: from the start again.
      if (/\b416\b/.test(said)) deleteFile(partName(url))
    } finally {
      j.task = undefined
      j.pausing = undefined
    }
    if (++failures >= TRIES) {
      // With the screen off the phone may hold the network back: wait to be seen.
      if (appVisible()) throw new Failure('الاتصال بالسيرفر بيقطع. اضغط على التحميل تاني.', true)
      await untilVisible(j)
      failures = 0
    } else {
      await pauseFor(j, Math.min(15_000, 1000 * 2 ** failures))
    }
  }
}

/* ── the queue ── */

async function run() {
  if (job) return
  for (;;) {
    const url = useSeerahVideoFiles.getState().queue[0]
    if (!url) return
    const mine: Job = { url, stopped: false }
    job = mine
    patch('progress', url, -1)
    let failed: Failure | null = null
    try {
      if (!localVideo(url)) await fetchVideo(mine)
    } catch (e) {
      failed = e instanceof Failure ? e : new Failure('التحميل وقف. اضغط على التحميل تاني.', true)
      patch('error', url, failed.text)
    }
    job = null
    patch('progress', url, undefined)
    const all = failed?.all
    useSeerahVideoFiles.setState((s) => ({ queue: all ? [] : s.queue.filter((u) => u !== url) }))
    if (failed && appVisible()) showAlert('التحميل ما كملش', failed.text)
  }
}

/** Asks for these videos, after any already asked for. What is here, or on its way, is passed over. */
export function downloadSeerahVideos(links: string[]): void {
  if (!canStoreFiles()) return
  useSeerahVideoFiles.setState((s) => {
    const more = links.filter((url) => !s.queue.includes(url) && !localVideo(url))
    const error = { ...s.error }
    more.forEach((url) => { delete error[url] })
    return { queue: [...s.queue, ...more], error }
  })
  void run()
}

/** Stops one, arriving or waiting; what has arrived of it is kept for the next time. */
export function stopSeerahVideo(url: string): void {
  if (job?.url === url) {
    // It leaves the queue once it has let go of its file.
    job.stopped = true
    pauseTask(job)
    job.wake?.()
  } else {
    useSeerahVideoFiles.setState((s) => ({ queue: s.queue.filter((u) => u !== url) }))
  }
}

export function stopAllSeerahVideos(): void {
  useSeerahVideoFiles.setState((s) => ({ queue: s.queue.filter((u) => u === job?.url) }))
  if (job) stopSeerahVideo(job.url)
}
