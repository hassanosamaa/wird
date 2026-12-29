import { File } from 'expo-file-system'
import type { Post } from '@/feed/feed'
import { useAyahAudio } from '@/store/ayahAudio'
import { useDownloads } from '@/store/downloads'

/**
 * The first page of the feed, drawn ahead while the reader is elsewhere, so
 * the page opens on its posts instead of on a loader.
 *
 * Drawing it opens the mushaf's text and every library the posts come from —
 * the slow part of opening the feed the first time — so it is done a piece at
 * a time, each in a quiet moment.
 */
export interface ReadyFeed {
  day: string
  /** The seed of the visit it was drawn for; the pages after it follow from the same. */
  visit: string
  posts: Post[]
  seen: Set<string>
}

let ready: (ReadyFeed & { voice: string }) | null = null
let working = false

export const newVisit = () => Math.floor(Math.random() * 1e9).toString(36)

/** Until nothing else is going on, or a moment has passed: the home page is seldom quite still. */
const quiet = () => new Promise<void>((res) => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => res(), { timeout: 200 })
  else setTimeout(res, 50)
})

/** The feed's code, and with it the libraries it reads: opened on first need, not with the app. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const feed = () => require('@/feed/feed') as typeof import('@/feed/feed')

/** «الاثنين ٢١ ديسمبر · ٧ جمادى الآخرة ١٤٤٨هـ». The Hijri half is left off where the phone cannot reckon it. */
function writeLine(now: Date): string {
  const greg = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  try {
    const hijri = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' })
      .format(now)
      .replace(/\s*هـ$/, '')
    return `${greg} · ${hijri}هـ`
  } catch {
    return greg
  }
}

let line: { day: string; text: string } | null = null
/** The day's line, written once a day: making its two calendars is slow on a phone. */
export function todayLine(now: Date): string {
  const day = now.toDateString()
  if (line?.day !== day) line = { day, text: writeLine(now) }
  return line.text
}

/** Draws the next visit's first page, unless one is waiting already. */
export async function prepareFeed(): Promise<void> {
  if (working) return
  working = true
  try {
    await quiet()
    todayLine(new Date())
    await quiet()
    const { buildPage, dayKey } = feed()
    const day = dayKey()
    if (ready?.day === day) return
    const visit = newVisit()
    const seen = new Set<string>()
    const voice = useAyahAudio.getState().voice
    const posts = await buildPage(`${day}~${visit}#0`, 0, seen, undefined, quiet)
    if (posts.length) ready = { day, visit, posts, seen, voice }
  } catch { /* the page draws its own */ } finally {
    working = false
  }
}

/** Whether what the post plays is still on the phone. */
function playable({ audio }: Post): boolean {
  if (!audio) return true
  if (audio.type === 'track') return useDownloads.getState().items.some((d) => d.id === audio.item.id)
  if (!audio.uri.startsWith('file:')) return true
  try { return new File(audio.uri).exists } catch { return false }
}

/**
 * The page drawn ahead; null when there is none, or it is from another day or
 * voice. Left where it is: React may render the screen twice before showing
 * it. `usedFeed` drops it, once the screen is up.
 */
export function readyFeed(): ReadyFeed | null {
  const mine = ready
  if (!mine || mine.day !== feed().dayKey() || mine.voice !== useAyahAudio.getState().voice) return null
  const posts = mine.posts.filter(playable)
  return posts.length ? { ...mine, posts } : null
}

/** A page is for one visit only. */
export function usedFeed() {
  ready = null
}
