import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import built from '../assets/habib-episodes.json'
import type { AudioItem } from '@/data'
import { clock } from '@/prophetStories'

/**
 * «الحبيب… كأنك تراه»: Dr Hesham Esmat's podcast on the seerah.
 *
 * On R2 at habib/audio/<file>.m4a, and played from there or from the phone
 * once downloaded. The list of them is read from a file beside them, so a new
 * episode needs no update to the app: put its recording in assets/الحبيب, run
 * `npm run build:habib`, and upload what it leaves in r2/habib: the new
 * recording, then episodes.json.
 *
 * To replace a recording already out, upload it under a new file name: the
 * name is also what a phone knows its saved copy by.
 */
const HOST = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/habib/'
const BASE = `${HOST}audio/`
const LIST_URL = `${HOST}episodes.json`

export const HABIB_TITLE = 'الحبيب… كأنك تراه'
export const HABIB_READER = 'د. هشام عصمت'

/** file, what the episode tells of, length in seconds, size in bytes */
type Row = [file: string, title: string, seconds: number, bytes: number]

/** The episodes out when the app was built, for a phone that has not read the list yet. */
const ROWS: Row[] = built.map((e) => [e.file, e.title, e.seconds, e.bytes])

/** Kept with the other downloads but managed on the podcast's own page, not the downloads tab. */
export const isHabibSlug = (slug: string) => slug.startsWith('habib-')

export interface HabibEpisodes {
  /** Every episode, in order. */
  items: AudioItem[]
  /** The size of an episode's file, for saying what a download will take. */
  bytesOf: (slug: string) => number
  /** How long an episode is, in seconds. */
  secondsOf: (slug: string) => number
  /** How many there are, in words: Arabic counts three to ten in the plural. */
  count: string
}

function episodes(rows: Row[]): HabibEpisodes {
  const items: AudioItem[] = rows.map(([file, title, seconds, bytes], i) => ({
    slug: `habib-${file}`,
    title,
    sheikh: HABIB_READER,
    category: 'lectures',
    parentId: 'habib',
    order: i + 1,
    duration: clock(seconds),
    size: String(Math.round(bytes / (1024 * 1024))),
    description: '',
    published: true,
    version: 1,
    url: `${BASE}${file}.m4a`,
  }))
  const sizes = new Map(items.map((it, i) => [it.slug, rows[i][3]]))
  const lengths = new Map(items.map((it, i) => [it.slug, rows[i][2]]))
  const n = String(rows.length).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
  return {
    items,
    bytesOf: (slug) => sizes.get(slug) ?? 0,
    secondsOf: (slug) => lengths.get(slug) ?? 0,
    count: `${n} ${rows.length > 10 ? 'حلقة' : 'حلقات'}`,
  }
}

interface HabibState {
  /** The list as last read from the server; null until then. */
  rows: Row[] | null
  fetchedAt: number
}

const useHabibList = create<HabibState>()(
  persist(
    (): HabibState => ({ rows: null, fetchedAt: 0 }),
    // Kept on the phone, so the newer episodes stay listed with no network.
    { name: 'wird-habib-episodes', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

let made: { rows: Row[]; list: HabibEpisodes } | null = null

/** The episodes, as the server last listed them. The same object until the list changes. */
export function useHabibEpisodes(): HabibEpisodes {
  const rows = useHabibList((s) => s.rows) ?? ROWS
  if (made?.rows !== rows) made = { rows, list: episodes(rows) }
  return made.list
}

/** Whether the server's list has been read, now or before: until then the list is the one the app was built with. */
export const useHabibListed = () => useHabibList((s) => s.rows != null)

/** Reads the server's list; null if any line is not an episode, so a damaged file changes nothing. */
function parse(json: unknown): Row[] | null {
  if (!Array.isArray(json) || !json.length) return null
  const rows: Row[] = []
  for (const e of json as Record<string, unknown>[]) {
    if (typeof e?.file !== 'string' || !/^[\w-]+$/.test(e.file)) return null
    if (typeof e.title !== 'string' || !e.title.trim()) return null
    if (typeof e.seconds !== 'number' || !(e.seconds > 0) || typeof e.bytes !== 'number' || !(e.bytes > 0)) return null
    rows.push([e.file, e.title.trim(), e.seconds, e.bytes])
  }
  return new Set(rows.map((r) => r[0])).size === rows.length ? rows : null
}

/** Fetches the list again, at most every half hour. */
export async function refreshHabib(): Promise<void> {
  // Before the saved copy is back, it would land on top of what is fetched.
  if (!useHabibList.persist.hasHydrated()) {
    const off = useHabibList.persist.onFinishHydration(() => { off(); void refreshHabib() })
    return
  }
  const { rows: had, fetchedAt } = useHabibList.getState()
  if (Date.now() - fetchedAt < 30 * 60_000) return
  try {
    // A query that changes each half hour gets round any cache on the way.
    const r = await fetch(`${LIST_URL}?t=${Math.floor(Date.now() / 1_800_000)}`)
    if (!r.ok) return
    const rows = parse(await r.json())
    if (!rows) return
    const same = JSON.stringify(rows) === JSON.stringify(had)
    useHabibList.setState({ rows: same ? had : rows, fetchedAt: Date.now() })
  } catch { /* no network: the copy on the phone stands */ }
}
