import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { dropOldSeerahVideos } from '@/services/seerahVideoFiles'

/**
 * The seerah's videos, listed in one file kept beside them on the server, so
 * they are added, renamed and put in order there, with no update to the app.
 *
 * seerah/list.json, shown in the order it is written:
 *   [ { "title": "…", "file": "v01.mp4" }, { "title": "…", "file": "v02.mp4" } ]
 * `file` is a name in the same folder, or a whole link. A line with no title
 * or no file is not shown. A video replaced needs a new file name: the link is
 * how a phone knows its saved copy is still the right one. With no line to
 * show ([]), the app says the videos are coming soon.
 */
const BASE = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/seerah/'

interface SeerahVideosState {
  /** The video's number (from 1) → its link. */
  videos: Record<string, string>
  /** Its number → its title. */
  titles: Record<string, string>
  fetchedAt: number
}

export const useSeerahVideos = create<SeerahVideosState>()(
  persist(
    (): SeerahVideosState => ({ videos: {}, titles: {}, fetchedAt: 0 }),
    // Kept on the phone, so the video still opens with no network.
    { name: 'wird-seerah-videos', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

type Listed = Pick<SeerahVideosState, 'videos' | 'titles'>

const text = (x: unknown) => (typeof x === 'string' ? x.trim() : '')
const isLink = (x: string) => /^https?:\/\//.test(x)

/** list.json as the store keeps it. */
export function parseList(json: unknown): Listed {
  const out: Listed = { videos: {}, titles: {} }
  if (!Array.isArray(json)) return out
  let n = 0
  for (const row of json as ({ title?: unknown; file?: unknown } | null)[]) {
    const title = text(row?.title)
    const file = text(row?.file)
    if (!title || !file) continue
    const key = String(++n)
    out.videos[key] = isLink(file) ? file : BASE + encodeURIComponent(file)
    out.titles[key] = title
  }
  return out
}

/** The list, read from the server. Throws when it cannot be. */
async function read(): Promise<unknown> {
  // A query that changes each half hour gets round any cache on the way.
  const r = await fetch(`${BASE}list.json?t=${Math.floor(Date.now() / 1_800_000)}`)
  if (!r.ok) throw new Error(String(r.status))
  // Some editors open the file with a hidden mark, and a comma is easily left
  // after the last line; neither is JSON, so both are dropped.
  return JSON.parse((await r.text()).replace(/^\uFEFF/, '').replace(/,(\s*[}\]])/g, '$1'))
}

/** Fetches the list again, at most every half hour. */
export async function refreshSeerahVideos(): Promise<void> {
  // Before the saved copy is back, it would land on top of what is fetched.
  if (!useSeerahVideos.persist.hasHydrated()) {
    const off = useSeerahVideos.persist.onFinishHydration(() => { off(); void refreshSeerahVideos() })
    return
  }
  const { titles, fetchedAt } = useSeerahVideos.getState()
  // Nothing listed yet: asked each time, so the first video shows at once.
  if (Object.keys(titles).length && Date.now() - fetchedAt < 30 * 60_000) return
  try {
    const json = await read()
    // Not a list at all is a mistake in the file; an empty one means no videos for now.
    if (!Array.isArray(json)) return
    const got = parseList(json)
    useSeerahVideos.setState({ ...got, fetchedAt: Date.now() })
    // While nothing is listed, the copies on the phone are left: they cannot be had again.
    if (Object.keys(got.videos).length) dropOldSeerahVideos(Object.values(got.videos))
  } catch { /* no network: the copy on the phone stands */ }
}

export interface SeerahVideo {
  /** Its number, from 1. */
  key: string
  title: string
}

/** The videos to show, in order. */
export function seerahVideoList({ videos, titles }: Listed): SeerahVideo[] {
  return Object.keys(videos)
    .sort((a, b) => Number(a) - Number(b))
    .map((key) => ({ key, title: titles[key] ?? '' }))
    .filter((x) => x.title)
}

/** The video of a number, counted from 0, or undefined. */
export const useSeerahVideo = (index: number) => useSeerahVideos((s) => s.videos[String(index + 1)])
