import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * «فيديو اليوم»: a short video each day, read from one file kept beside the
 * videos on the server, so a new video is a new line in that file and no
 * update to the app.
 *
 * The file:
 *   { "start": "2026-12-07",
 *     "items": [ "https://…/001.mp4", "https://…/002.mp4" ] }
 *
 * An item may also be { "video": "…", "title": "…", "text": "…" }.
 *
 * Day one is `start`; each day after takes the next item, the same for
 * everyone, and past the last it goes round again from the first.
 */

/** Where the file lives. Empty: the feature stays hidden. */
export const DAILY_URL = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/daily.json'

export interface DailyItem {
  video: string
  /** Optional: a name over the video, and a line under it. */
  title?: string
  text?: string
}

interface DailyFile { start: string; items: DailyItem[] }
/** As written on the server: each video a bare link, or an object with a title. */
type RawItem = string | { video?: unknown; title?: unknown; text?: unknown }

interface DailyState {
  file: DailyFile | null
  /** The last day today's video was opened, so the dot on the button goes out. */
  seen: string
  fetchedAt: number
  setFile: (f: DailyFile) => void
  markSeen: () => void
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const useDailyVideo = create<DailyState>()(
  persist(
    (set) => ({
      file: null,
      seen: '',
      fetchedAt: 0,
      setFile: (file) => set({ file, fetchedAt: Date.now() }),
      markSeen: () => set({ seen: todayKey() }),
    }),
    // Kept on the phone, so yesterday's list still opens with no network.
    { name: 'wird-daily-video', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

function valid(x: unknown): x is DailyFile {
  const f = x as DailyFile
  return !!f && typeof f.start === 'string' && Array.isArray(f.items)
}

/** Fetches the file again, at most every half hour unless forced. */
export async function refreshDaily(force = false): Promise<void> {
  if (!DAILY_URL) return
  const s = useDailyVideo.getState()
  if (!force && Date.now() - s.fetchedAt < 30 * 60_000) return
  try {
    // A query that changes each half hour gets round any cache on the way.
    const r = await fetch(`${DAILY_URL}?t=${Math.floor(Date.now() / 1_800_000)}`)
    if (!r.ok) return
    const json = await r.json()
    if (!valid(json)) return
    const items: DailyItem[] = []
    for (const raw of json.items as RawItem[]) {
      if (typeof raw === 'string') { if (raw.trim()) items.push({ video: raw.trim() }); continue }
      if (!raw || typeof raw.video !== 'string' || !raw.video.trim()) continue
      items.push({
        video: raw.video.trim(),
        title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : undefined,
        text: typeof raw.text === 'string' && raw.text.trim() ? raw.text.trim() : undefined,
      })
    }
    useDailyVideo.getState().setFile({ start: json.start, items })
  } catch { /* no network: the copy on the phone stands */ }
}

const dayNum = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** Today's item and the ones before it, newest first. */
export function dailyPlan(file: DailyFile | null, today = todayKey()) {
  const items = file?.items ?? []
  if (!file || !items.length || !/^\d{4}-\d{2}-\d{2}$/.test(file.start)) return { today: null, past: [] as { item: DailyItem; day: number }[], dayNo: 0 }
  const n = Math.max(0, dayNum(today) - dayNum(file.start))
  const at = (k: number) => items[k % items.length]
  const past: { item: DailyItem; day: number }[] = []
  // The days already gone, as far back as there are different videos.
  for (let k = n - 1; k >= 0 && past.length < items.length - 1; k--) past.push({ item: at(k), day: k + 1 })
  return { today: at(n), past, dayNo: n + 1 }
}

export const pageTitle = (_item?: DailyItem | null) => 'فيديو اليوم'
