import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useDaily } from '@/store/daily'
import { useQuranStore } from '@/store/quran'
import { useMemorize } from '@/store/memorize'
import { useTasbih } from '@/store/tasbih'
import { useUnlocks } from '@/store/unlocks'
import { useGames } from '@/store/games'
import { useAchievements } from '@/store/achievements'
import { TAJWEED_KEY } from '@/tajweedLessons'
import { HADITHS } from '@/hadithNawawi'
import { NAMES } from '@/namesOfAllah'
import { WORLDS, type WorldId } from '@/games/worlds'
import { evaluateAchievements } from '@/achievements/engine'
import { evaluateWallet } from '@/wallet/engine'
import { useWallet } from '@/store/wallet'

/**
 * What the reader has done, written down so it is never forgotten.
 *
 * A ledger of «source:…:day» → amount, only ever raised, never lowered. The
 * stores it reads forget: a khatmah starts over, a memorization plan is
 * cleared, the beads count from nothing every morning, the wird's own log
 * keeps a year. The ledger is what remembers, and the medals are read from it.
 *
 *   done:<task>:<day>     a row of the wird ticked that day
 *   fajr:<day>            the Fajr prayer ticked
 *   dhikr:<id>:<day>      a dhikr counted on the beads
 *   beads:<day>           all the beads that day
 *   pages:<day>           pages of the khatmah read
 *   mem:<day>             ayat memorized
 *   wird:<day>            the whole wird finished
 *   khatmah:<started>     a khatmah read to its end
 *   tajweed:<n>           a tajweed lesson done
 */

interface PointsState {
  ledger: Record<string, number>
  /** Bests that are not by day: lessons done, books finished. */
  bests: Record<string, number>
  merge: (ledger: Record<string, number>, bests: Record<string, number>) => void
}

export const usePoints = create<PointsState>()(
  persist(
    (set, get) => ({
      ledger: {},
      bests: {},
      merge: (add, bests) => {
        const s = get()
        let changed = false
        const ledger = { ...s.ledger }
        for (const [k, v] of Object.entries(add)) {
          if (v > (ledger[k] ?? 0)) { ledger[k] = v; changed = true }
        }
        const b = { ...s.bests }
        for (const [k, v] of Object.entries(bests)) {
          if (v > (b[k] ?? 0)) { b[k] = v; changed = true }
        }
        if (changed) set({ ledger, bests: b })
      },
    }),
    { name: 'islamic-points', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

// ── the games' own medals, which the certificate and the game screens draw ──

export const TIER_NAME = ['', 'برونزي', 'فضي', 'ذهبي'] as const

export type MedalGlyph = 'book' | 'palm' | 'crescent' | 'pen' | 'mosque' | 'star' | 'read' | 'beads' | 'memorize' | 'flame'

export interface MedalDef {
  id: string
  name: string
  how: string
  ribbon: string
  glyph: MedalGlyph
}

const WORLD_MEDAL: Record<WorldId, Omit<MedalDef, 'id' | 'how'>> = {
  quran: { name: 'وسام عالم القرآن', ribbon: '#2F6B45', glyph: 'book' },
  prophets: { name: 'وسام عالم الأنبياء', ribbon: '#2F5D8A', glyph: 'palm' },
  seerah: { name: 'وسام عالم السيرة', ribbon: '#8A5A2B', glyph: 'crescent' },
  hadith: { name: 'وسام عالم الحديث', ribbon: '#8A2F35', glyph: 'pen' },
  worship: { name: 'وسام عالم العبادات', ribbon: '#2B7A78', glyph: 'mosque' },
}

export const MEDALS: MedalDef[] = [
  ...WORLDS.map((w) => ({ id: w.id, ...WORLD_MEDAL[w.id], how: `خلّص ${w.name}` })),
  { id: 'journey', name: 'وسام الرحلة الكاملة', ribbon: '#B8892B', glyph: 'star', how: 'خلّص العوالم الخمسة كلها' },
]

// ── keeping the ledger written ───────────────────────────────────────────

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const bits = (n: number) => { let c = 0; for (let x = n; x; x &= x - 1) c++; return c }

type Persisted = { persist?: { hasHydrated: () => boolean } }
const SOURCES = [useDaily, useQuranStore, useMemorize, useTasbih, useUnlocks, useGames, usePoints, useAchievements, useWallet] as unknown as Persisted[]
const hydrated = () => SOURCES.every((s) => s.persist?.hasHydrated() ?? true)

/** Reads every store, writes down what it shows, and gives the medals it has earned. Safe to call as often as liked. */
export function syncPoints() {
  if (!hydrated()) return
  const add: Record<string, number> = {}
  const put = (k: string, v: number) => { if (v > 0) add[k] = Math.max(add[k] ?? 0, v) }

  // The wird: each day's rows, and the days it was finished whole.
  const daily = useDaily.getState()
  for (const day of daily.finished) put(`wird:${day}`, 1)
  for (const [day, log] of Object.entries(daily.log ?? {})) {
    put(`pages:${day}`, log.pages ?? 0)
    put(`beads:${day}`, log.beads ?? 0)
    for (const id of log.done ?? []) {
      put(`done:${id}:${day}`, 1)
      // The five prayers finished: Fajr among them.
      if (id === 'prayers') put(`fajr:${day}`, 1)
    }
  }
  // Today as it stands, before the log catches up with it.
  const d = today()
  const progress = daily.todayProgress()
  for (const t of daily.tasks) {
    const n = progress[t.id] ?? 0
    const reached = t.id === 'prayers' || t.id === 'after-prayer' ? bits(n) >= t.target : n >= t.target
    if (n > 0 && reached) put(`done:${t.id}:${d}`, 1)
  }
  if ((progress.prayers ?? 0) & 1) put(`fajr:${d}`, 1)

  // The khatmah: its pages each day, and the whole of it once read.
  const k = useQuranStore.getState().khatmah
  for (const [day, n] of Object.entries(k?.history ?? {})) put(`pages:${day}`, n)
  if (k && k.pagesRead.length >= 604) put(`khatmah:${k.startedAt ?? 0}`, 1)

  // The beads: each dhikr, and all of them together.
  const counts = useTasbih.getState().todayCounts()
  let beads = 0
  for (const [id, n] of Object.entries(counts)) { put(`dhikr:${id}:${d}`, n); beads += n }
  put(`beads:${d}`, beads)

  for (const [day, n] of Object.entries(useMemorize.getState().history ?? {})) put(`mem:${day}`, n)

  // The lists marked one by one: lessons, hadith, names, books.
  const u = useUnlocks.getState()
  const marked = (key: string) => Object.keys(u.marks[key] ?? {}).length
  for (const n of Object.keys(u.marks[TAJWEED_KEY] ?? {})) put(`tajweed:${n}`, 1)
  let books = 0
  for (const [key, laps] of Object.entries(u.laps)) if (key.startsWith('mybook:')) books += laps
  const bests = {
    seerahDone: marked('seerah'),
    hadithRead: (u.laps.hadith ?? 0) * HADITHS.length + marked('hadith'),
    namesLearned: (u.laps.names ?? 0) * NAMES.length + marked('names'),
    booksDone: books,
  }

  usePoints.getState().merge(add, bests)
  evaluateAchievements()
  evaluateWallet()
}

/** Keeps the ledger written and the medals given as the reader goes. Call once, at the root. */
export function startPointsSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const soon = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { timer = null; syncPoints() }, 1200)
  }
  const stores = [useDaily, useQuranStore, useMemorize, useTasbih, useUnlocks, useGames] as unknown as { subscribe: (f: () => void) => () => void }[]
  const offs = stores.map((s) => s.subscribe(soon))
  let tries = 0
  const first = setInterval(() => {
    if (hydrated() || ++tries > 40) { clearInterval(first); syncPoints() }
  }, 300)
  return () => {
    offs.forEach((off) => off())
    clearInterval(first)
    if (timer) clearTimeout(timer)
  }
}
