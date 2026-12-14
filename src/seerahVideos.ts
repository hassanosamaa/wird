import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import rawScenes from '../assets/seerah-scenes.json'

/**
 * A video for each chapter of the seerah, read from one file kept beside the
 * videos on the server, so a new chapter's video is a new line in that file
 * and no update to the app.
 *
 * The file, keyed by the chapter's number from 1:
 *   { "1": "https://…/seerah/01.mp4", "2": "https://…/seerah/02.mp4" }
 *
 * A chapter may also carry its scenes, each played alone and stopped at its
 * end; a time is seconds or "m:ss.s":
 *   { "2": { "video": "https://…/seerah/02.mp4",
 *            "scenes": [ { "title": "…", "start": "0:00", "end": "0:12.5" },
 *                        { "title": "…", "start": "0:12.5", "end": "0:40", "verse": "سورة … · ٣٧" } ] } }
 *
 * Scenes in the file win; without them, those kept in the app
 * (assets/seerah-scenes.json); without either, the video plays whole.
 * A chapter missing from the file opens on its text.
 */
export const SEERAH_VIDEOS_URL = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/seerah/videos.json'

export interface Scene {
  title: string
  /** Seconds into the video. */
  start: number
  end: number
  /** A scene that recites a verse: where it is from, and a button to hear it again. */
  verse?: string
}

interface SeerahVideosState {
  /** Chapter number (from 1) → the video's link. */
  videos: Record<string, string>
  /** Chapter number → its scenes, when the file gives them. */
  scenes: Record<string, Scene[]>
  fetchedAt: number
  setVideos: (v: Record<string, string>, scenes: Record<string, Scene[]>) => void
}

/** Seconds, from a number or "m:ss.s" / "h:mm:ss". */
function seconds(x: unknown): number | null {
  if (typeof x === 'number') return Number.isFinite(x) && x >= 0 ? x : null
  if (typeof x !== 'string' || !/^\d+(:\d{1,2})*(\.\d+)?$/.test(x.trim())) return null
  return x.trim().split(':').reduce((a, p) => a * 60 + Number(p), 0)
}

/** Keeps only well-formed scenes, in order; fewer than two is no scenes at all. */
export function parseScenes(raw: unknown): Scene[] | null {
  if (!Array.isArray(raw)) return null
  const out: Scene[] = []
  for (const r of raw as Record<string, unknown>[]) {
    const start = seconds(r?.start)
    const end = seconds(r?.end)
    if (typeof r?.title !== 'string' || !r.title.trim() || start == null || end == null || end <= start) continue
    out.push({
      title: r.title.trim(),
      start,
      end,
      verse: typeof r.verse === 'string' && r.verse.trim() ? r.verse.trim() : undefined,
    })
  }
  out.sort((a, b) => a.start - b.start)
  return out.length >= 2 ? out : null
}

const LOCAL_SCENES: Record<string, Scene[]> = {}
for (const [k, v] of Object.entries(rawScenes as Record<string, unknown>)) {
  const s = parseScenes(v)
  if (s) LOCAL_SCENES[k] = s
}

export const useSeerahVideos = create<SeerahVideosState>()(
  persist(
    (set) => ({
      videos: {},
      scenes: {},
      fetchedAt: 0,
      setVideos: (videos, scenes) => set({ videos, scenes, fetchedAt: Date.now() }),
    }),
    // Kept on the phone, so the video still opens with no network.
    { name: 'wird-seerah-videos', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/** Fetches the file again, at most every half hour unless forced. */
export async function refreshSeerahVideos(force = false): Promise<void> {
  if (!SEERAH_VIDEOS_URL) return
  const s = useSeerahVideos.getState()
  if (!force && Date.now() - s.fetchedAt < 30 * 60_000) return
  try {
    // A query that changes each half hour gets round any cache on the way.
    const r = await fetch(`${SEERAH_VIDEOS_URL}?t=${Math.floor(Date.now() / 1_800_000)}`)
    if (!r.ok) return
    // A comma left after the last line (easy to leave when adding a chapter by
    // hand) is not JSON; dropped here so the whole file is not lost to it.
    const json = JSON.parse((await r.text()).replace(/,(\s*[}\]])/g, '$1'))
    if (!json || typeof json !== 'object' || Array.isArray(json)) return
    const videos: Record<string, string> = {}
    const scenes: Record<string, Scene[]> = {}
    for (const [k, v] of Object.entries(json as Record<string, unknown>)) {
      if (!/^\d+$/.test(k)) continue
      const key = String(Number(k))
      const entry = typeof v === 'string' ? { video: v } : (v as { video?: unknown; scenes?: unknown } | null)
      const url = typeof entry?.video === 'string' ? entry.video.trim() : ''
      if (!/^https?:\/\//.test(url)) continue
      videos[key] = url
      const sc = parseScenes(entry?.scenes)
      if (sc) scenes[key] = sc
    }
    useSeerahVideos.getState().setVideos(videos, scenes)
  } catch { /* no network: the copy on the phone stands */ }
}

/** The video of a chapter, by its index from 0, or undefined. */
export const useChapterVideo = (index: number) => useSeerahVideos((s) => s.videos[String(index + 1)])

/** The scenes of a chapter, by its index from 0: the file's, else the app's own, else none. */
export function useChapterScenes(index: number): Scene[] | null {
  const fromFile = useSeerahVideos((s) => s.scenes?.[String(index + 1)])
  return fromFile ?? LOCAL_SCENES[String(index + 1)] ?? null
}
