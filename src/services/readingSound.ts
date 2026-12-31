// ─────────────────────────────────────────────────────────────────────────────
// The soft sound under the reading, in every book of the library.
//
// One file on R2 (reading/background-2.mp3), downloaded once when it is first
// turned on, then looped from the phone for as long as a page is being read.
// To change the recording, upload it under a new name, put it in FILE and add
// the old name to OLD: the phones that have the old one go on playing it while
// the new comes down by itself, then change over and delete it. They are not
// asked again: they said yes to this sound when they first turned it on.
//
// A player of its own, outside the page, so going on to the next chapter does
// not start it over. It is silent whenever a voice is heard (a recitation, a
// lesson) and when the app leaves the screen.
// ─────────────────────────────────────────────────────────────────────────────

import { AppState } from 'react-native'
import { createAudioPlayer } from 'expo-audio'
import { Directory, File, Paths } from 'expo-file-system'
import { showAlert } from '@/components/AppAlert'
import { askDownload } from '@/downloadConsent'
import { canStoreFiles } from '@/services/storage'
import { useReadingSound } from '@/store/readingSound'

const FILE = 'background-2.mp3'
/** The names it had before. */
const OLD = ['background.mp3']
const URL = `https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/reading/${FILE}`

/* ── the file ── */

function dir(): Directory {
  const d = new Directory(Paths.document, 'reading')
  if (!d.exists) d.create({ intermediates: true })
  return d
}

/** What to play: the saved file, or in a browser, which keeps none, the address itself. */
function source(): string | null {
  if (!canStoreFiles()) return URL
  try {
    const f = new File(dir(), FILE)
    return f.exists && f.size > 1024 ? f.uri : null
  } catch {
    return null
  }
}

/** A recording from before, still on the phone. */
function oldSource(): string | null {
  if (!canStoreFiles()) return null
  try {
    return OLD.map((name) => new File(dir(), name)).find((f) => f.exists && f.size > 1024)?.uri ?? null
  } catch {
    return null
  }
}

function deleteOld() {
  if (!canStoreFiles()) return
  for (const name of OLD) {
    for (const n of [name, `part-${name}`]) {
      try {
        const f = new File(dir(), n)
        if (f.exists) f.delete()
      } catch { /* tried again the next time it plays */ }
    }
  }
}

/** `silent`: nobody is waiting for it, so its progress is not shown. */
async function download(silent = false): Promise<void> {
  const temp = new File(dir(), `part-${FILE}`)
  try { if (temp.exists) temp.delete() } catch { /* fresh start */ }
  const got = await File.downloadFileAsync(URL, temp, {
    idempotent: true,
    onProgress: ({ bytesWritten, totalBytes }) => {
      if (!silent) useReadingSound.setState({ progress: totalBytes > 0 ? bytesWritten / totalBytes : 0 })
    },
  })
  // A few hundred bytes is an error page, not a recording.
  if (got.size < 1024) {
    try { got.delete() } catch { /* best effort */ }
    throw new Error('not found')
  }
  const target = new File(dir(), FILE)
  if (target.exists) target.delete()
  await got.move(target)
}

let updating = false

/** Brings the new recording in place of the old one, which plays until it is here. */
async function update(): Promise<void> {
  if (updating) return
  updating = true
  try {
    await download(true)
    // The old one may be playing: let go of it, and the new starts in its place.
    release()
    deleteOld()
    settle()
  } catch {
    // No internet: the old one stays, and it is tried again another time.
  } finally {
    updating = false
  }
}

let asking = false

/** Turns it on, fetching the file first if it is not here; true once it is on. */
export async function turnOnReadingSound(): Promise<boolean> {
  if (asking) return false
  asking = true
  try {
    // With an old one here it plays at once, and the new comes by itself.
    if (!source() && !oldSource()) {
      if (!(await askDownload({ what: 'صوت القراءة', url: URL }))) return false
      useReadingSound.setState({ progress: 0 })
      await download()
    }
    useReadingSound.getState().setEnabled(true)
    return true
  } catch (e) {
    const missing = /404|not found/i.test(e instanceof Error ? e.message : String(e))
    showAlert(
      'الصوت ما اتحمّلش',
      missing ? 'الصوت مش موجود على السيرفر دلوقتي. جرّب بعد شوية.' : 'اتأكد إن النت شغّال وجرّب تاني.',
    )
    return false
  } finally {
    asking = false
    useReadingSound.setState({ progress: null })
  }
}

/* ── the player ── */

/** Before it starts: a gap between two ayat or two tracks is not silence to fill. */
const START_MS = 500
/** After the last page closes: the next chapter opens within this. */
const LINGER_MS = 700
/** How long a change of volume is heard outside a book. */
const PREVIEW_MS = 4000

type Player = ReturnType<typeof createAudioPlayer>
let player: Player | null = null
/** The pages open now, each with whether a voice is being heard on it. */
const pages = new Map<string, boolean>()
let starting: ReturnType<typeof setTimeout> | null = null
let ending: ReturnType<typeof setTimeout> | null = null
let previewing: ReturnType<typeof setTimeout> | null = null
let visible = AppState.currentState !== 'background'

/** The ear hears loudness by ratios: squared, the bar's low half is soft enough to read over. */
const loudness = () => useReadingSound.getState().volume ** 2

function cancel(timer: ReturnType<typeof setTimeout> | null): null {
  if (timer) clearTimeout(timer)
  return null
}

function start() {
  starting = null
  try {
    if (!player) {
      const current = source()
      const uri = current ?? oldSource()
      if (!uri) {
        // Its file is gone from the phone: turning it on again fetches it.
        useReadingSound.getState().setEnabled(false)
        return
      }
      player = createAudioPlayer({ uri })
      player.loop = true
      if (current) deleteOld()
      else void update()
    }
    player.volume = loudness()
    if (!player.playing) player.play()
  } catch {
    release()
  }
}

function pause() {
  starting = cancel(starting)
  ending = cancel(ending)
  try { player?.pause() } catch { /* already released */ }
}

function release() {
  pause()
  const old = player
  player = null
  try { old?.remove() } catch { /* already released */ }
}

/** Plays or stops it, by all that has a say. */
function settle() {
  if (!useReadingSound.getState().enabled) return release()
  if (!visible || [...pages.values()].some(Boolean)) return pause()
  if (pages.size) {
    ending = cancel(ending)
    starting ??= setTimeout(start, START_MS)
  } else {
    starting = cancel(starting)
    ending ??= setTimeout(pause, LINGER_MS)
  }
}

/** A page being read; `quiet` while a voice is heard on it. */
export function readingOn(page: string, quiet: boolean) {
  pages.set(page, quiet)
  settle()
}

export function readingOff(page: string) {
  pages.delete(page)
  settle()
}

const PREVIEW = 'preview'

/** Lets it be heard for a moment where no book is open, to set its volume by ear. */
export function previewReadingSound() {
  previewing = cancel(previewing)
  previewing = setTimeout(() => { previewing = null; readingOff(PREVIEW) }, PREVIEW_MS)
  if (!pages.has(PREVIEW)) readingOn(PREVIEW, false)
}

useReadingSound.subscribe((now, was) => {
  if (now.enabled !== was.enabled) settle()
  if (now.volume !== was.volume && player) {
    try { player.volume = loudness() } catch { /* already released */ }
  }
})

AppState.addEventListener('change', (state) => {
  const next = state !== 'background'
  if (next === visible) return
  visible = next
  settle()
})
