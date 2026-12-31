// ─────────────────────────────────────────────────────────────────────────────
// The adhans that are not in the app but on R2 (the `adhan/` folder), and the
// dua said after them, and the ones the reader adds from their own phone.
//
// The alarm service plays a file, not a stream, and an adhan cannot wait on a
// connection: so each is downloaded once, when it is chosen, and kept in the
// document directory, which Android does not empty the way it does the cache.
// ─────────────────────────────────────────────────────────────────────────────

import { createAudioPlayer } from 'expo-audio'
import { Directory, File, Paths } from 'expo-file-system'
import { canStoreFiles, NO_STORAGE_REASON } from '@/services/storage'
import { DUA_AFTER_ADHAN, REMOTE_ADHANS, type RemoteAdhan } from '@/sounds'
import { useReminders, type MyAdhan } from '@/store/reminders'

const R2 = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/adhan/'

export const remoteAdhan = (id: string): RemoteAdhan | undefined => [...REMOTE_ADHANS, DUA_AFTER_ADHAN].find((a) => a.id === id)

export const adhanUrl = (a: RemoteAdhan) => R2 + a.file

function dir(): Directory {
  const d = new Directory(Paths.document, 'adhan')
  if (!d.exists) d.create({ intermediates: true })
  return d
}

export const myAdhan = (id: string): MyAdhan | undefined => useReminders.getState().myAdhans.find((a) => a.id === id)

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
    await got.move(target)
    return target.uri
  })().finally(() => { running.delete(id) })
  running.set(id, job)
  return job
}

/**
 * The longest adhan taken from the phone, in minutes. The iqama comes ten
 * minutes after Maghrib and would cut a longer one off, with its dua.
 */
export const MY_ADHAN_MOST_MINUTES = 8

const MY_ADHAN_MOST_BYTES = 120 * 1024 * 1024

/** Why a file could not be added; `message` is for the reader. */
export class MyAdhanError extends Error {}

/** How long a recording runs, in seconds; 0 when it does not open as sound. */
async function secondsOf(uri: string): Promise<number> {
  const player = createAudioPlayer({ uri })
  try {
    for (let waited = 0; waited < 8000; waited += 100) {
      if (player.isLoaded && player.duration > 0) return player.duration
      await new Promise((done) => setTimeout(done, 100))
    }
    return 0
  } finally {
    player.remove()
  }
}

/**
 * Lets the reader pick a recording from their phone and copies it in, so it
 * still calls after the original is moved or deleted. Null when they back out.
 */
export async function addAdhanFromPhone(): Promise<MyAdhan | null> {
  if (!canStoreFiles()) throw new MyAdhanError(NO_STORAGE_REASON)
  const picked = await File.pickFileAsync({ mimeTypes: 'audio/*' })
  if (picked.canceled) return null
  if (picked.result.size > MY_ADHAN_MOST_BYTES) throw new MyAdhanError('الملف كبير قوي. اختار ملف أصغر.')
  const id = `adhan_my_${Date.now()}`
  // «.mp3» whatever it is inside: the players go by the contents, and the bookings by the name.
  const kept = fileOf(id)
  try {
    await picked.result.copy(kept)
    const seconds = Math.ceil(await secondsOf(kept.uri))
    if (!seconds) throw new MyAdhanError('الملف ده مش راضي يشتغل. جرّب ملف صوت تاني، زي mp3.')
    if (seconds > MY_ADHAN_MOST_MINUTES * 60) {
      throw new MyAdhanError('التسجيل أطول من ٨ دقايق، والإقامة هتقطعه. اختار أذان أقصر.')
    }
    const adhan: MyAdhan = { id, label: labelOf(picked.result.uri), seconds, mine: true }
    useReminders.getState().addMyAdhan(adhan)
    return adhan
  } catch (e) {
    deleteAdhan(id)
    throw e
  }
}

/** The file's own name where its address carries one; Android often gives only a number. */
function labelOf(uri: string): string {
  let path = uri
  try { path = decodeURIComponent(uri) } catch { /* as it is */ }
  const name = /([^/:]+)\.[a-z0-9]{2,5}$/i.exec(path)?.[1].replace(/_+/g, ' ').trim()
  return name ? name.slice(0, 40) : 'أذان من موبايلي'
}

export function deleteAdhan(id: string): void {
  try {
    const f = fileOf(id)
    if (f.exists) f.delete()
  } catch { /* already gone */ }
}
