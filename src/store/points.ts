import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useDaily } from '@/store/daily'
import { useQuranStore } from '@/store/quran'
import { useMemorize } from '@/store/memorize'
import { useTasbih } from '@/store/tasbih'
import { useUnlocks } from '@/store/unlocks'
import { useGames } from '@/store/games'
import { TAJWEED_KEY } from '@/tajweedLessons'
import { WORLDS, type WorldId } from '@/games/worlds'

/**
 * The reader's points, and the medals and level they add up to.
 *
 * Kept as a ledger of what was done, by source and day — «pages:2026-12-03»
 * → 12 — and only ever raised, never lowered. The stores the points come
 * from forget: a khatmah starts over, a memorization plan is cleared, the
 * beads count from nothing every morning. The ledger is what remembers, so
 * points once earned stay earned.
 */

interface PointsState {
  /** What was done, by «source:key». Raw amounts: pages, beads, ayat, or 1. */
  ledger: Record<string, number>
  /** Bests that are not points: the longest run of days. */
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

// ── what each thing is worth ─────────────────────────────────────────────

export type PointSource = 'games' | 'quran' | 'wird' | 'tasbih' | 'memorize' | 'tajweed'

export const SOURCE_NAME: Record<PointSource, string> = {
  games: 'الألعاب',
  quran: 'ورد القرآن',
  wird: 'الالتزام بالورد',
  tasbih: 'التسبيح',
  memorize: 'الحفظ',
  tajweed: 'التجويد',
}

/** How each line of the ledger is worth in points, and where it counts. */
function worth(key: string, n: number): { source: PointSource; points: number } {
  const kind = key.slice(0, key.indexOf(':'))
  switch (kind) {
    case 'game': return { source: 'games', points: 10 }
    case 'world': return { source: 'games', points: 50 }
    case 'pages': return { source: 'quran', points: 2 * n }
    case 'wird': return { source: 'wird', points: 10 }
    case 'streak': return { source: 'wird', points: 30 }
    // One for each hundred, and no more than twenty a day: the beads are for remembering, not for tapping.
    case 'beads': return { source: 'tasbih', points: Math.min(20, Math.floor(n / 100)) }
    case 'mem': return { source: 'memorize', points: 3 * n }
    case 'tajweed': return { source: 'tajweed', points: 5 }
    default: return { source: 'wird', points: 0 }
  }
}

export interface Tally {
  total: number
  bySource: Record<PointSource, number>
  /** Games points by world, every level together. */
  byWorld: Record<WorldId, number>
  pages: number
  beads: number
  ayat: number
}

export function tally(ledger: Record<string, number>): Tally {
  const bySource: Record<PointSource, number> = { games: 0, quran: 0, wird: 0, tasbih: 0, memorize: 0, tajweed: 0 }
  const byWorld = Object.fromEntries(WORLDS.map((w) => [w.id, 0])) as Record<WorldId, number>
  let total = 0, pages = 0, beads = 0, ayat = 0
  for (const [key, n] of Object.entries(ledger)) {
    const { source, points } = worth(key, n)
    total += points
    bySource[source] += points
    if (source === 'games') {
      // «game:2:quran-3» and «world:2:quran»: the world is the last part's head.
      const world = key.split(':')[2]?.split('-')[0] as WorldId
      if (world in byWorld) byWorld[world] += points
    }
    if (key.startsWith('pages:')) pages += n
    if (key.startsWith('beads:')) beads += n
    if (key.startsWith('mem:')) ayat += n
  }
  return { total, bySource, byWorld, pages, beads, ayat }
}

// ── the levels ───────────────────────────────────────────────────────────

const RANKS = [
  { name: 'ناشئ', at: 0 },
  { name: 'طالب علم', at: 100 },
  { name: 'مجتهد', at: 300 },
  { name: 'مثابر', at: 700 },
  { name: 'متقن', at: 1500 },
  { name: 'ربّاني', at: 3000 },
]
/** Past the last level, a star for every three thousand more. */
const STAR_EVERY = 3000

export interface Rank {
  name: string
  /** Where this level starts and the next begins. */
  from: number
  to: number
  nextName: string
}

export function rankOf(points: number): Rank {
  const last = RANKS[RANKS.length - 1]
  if (points >= last.at) {
    const stars = Math.floor((points - last.at) / STAR_EVERY)
    const label = (k: number) => (k === 0 ? last.name : `${last.name} ${'★'.repeat(Math.min(k, 3))}${k > 3 ? ` ${k}` : ''}`)
    return { name: label(stars), from: last.at + stars * STAR_EVERY, to: last.at + (stars + 1) * STAR_EVERY, nextName: label(stars + 1) }
  }
  let i = 0
  while (i + 1 < RANKS.length && points >= RANKS[i + 1].at) i++
  return { name: RANKS[i].name, from: RANKS[i].at, to: RANKS[i + 1].at, nextName: RANKS[i + 1].name }
}

// ── the medals ───────────────────────────────────────────────────────────

export const TIER_NAME = ['', 'برونزي', 'فضي', 'ذهبي'] as const

export type MedalGlyph = 'book' | 'palm' | 'crescent' | 'pen' | 'mosque' | 'star' | 'read' | 'beads' | 'memorize' | 'flame'

export interface MedalDef {
  id: string
  name: string
  /** One line on how it is won. */
  how: string
  ribbon: string
  glyph: MedalGlyph
  /** For the medals of a count: what each tier asks, and the unit it is in. */
  steps?: [number, number, number]
  unit?: string
}

const WORLD_MEDAL: Record<WorldId, Omit<MedalDef, 'id' | 'how'>> = {
  quran: { name: 'وسام حامل القرآن', ribbon: '#2F6B45', glyph: 'book' },
  prophets: { name: 'وسام قصص الأنبياء', ribbon: '#2F5D8A', glyph: 'palm' },
  seerah: { name: 'وسام محبّ السيرة', ribbon: '#8A5A2B', glyph: 'crescent' },
  hadith: { name: 'وسام راوي الحديث', ribbon: '#8A2F35', glyph: 'pen' },
  worship: { name: 'وسام المتعبّد', ribbon: '#2B7A78', glyph: 'mosque' },
}

export const MEDALS: MedalDef[] = [
  ...WORLDS.map((w) => ({
    id: w.id,
    ...WORLD_MEDAL[w.id],
    how: `خلّص ${w.name}: برونزي في المستوى الأول، فضي في التاني، ذهبي في التالت`,
  })),
  { id: 'journey', name: 'وسام الرحلة الكاملة', ribbon: '#B8892B', glyph: 'star', how: 'خلّص العوالم الخمسة كلها. لما كل أوسمتها تبقى دهبي يبقى هو كمان دهبي' },
  { id: 'reader', name: 'وسام القارئ', ribbon: '#3E5C3A', glyph: 'read', how: 'اقرا من وردك في المصحف', steps: [100, 500, 1500], unit: 'صفحة' },
  { id: 'tasbih', name: 'وسام المسبّح', ribbon: '#5B4A8A', glyph: 'beads', how: 'سبّح بالسبحة', steps: [10000, 50000, 100000], unit: 'تسبيحة' },
  { id: 'hafiz', name: 'وسام الحافظ', ribbon: '#7A4E2B', glyph: 'memorize', how: 'احفظ آيات من خطة الحفظ', steps: [50, 300, 1000], unit: 'آية' },
  { id: 'steadfast', name: 'وسام الملتزم', ribbon: '#A0522D', glyph: 'flame', how: 'كمّل وردك اليومي أيام ورا بعض', steps: [7, 30, 100], unit: 'يوم ورا بعض' },
]

export interface MedalState {
  def: MedalDef
  /** 0 not yet, then bronze, silver, gold. */
  tier: number
  /** The points that went into it. */
  points: number
  /** For a count: where it stands, and what the next tier asks. */
  have?: number
  next?: number
}

export function medalStates(t: Tally, worldMedals: Partial<Record<WorldId, number>>, bests: Record<string, number>): MedalState[] {
  const step = (have: number, steps: [number, number, number]) => steps.filter((s) => have >= s).length
  return MEDALS.map((def) => {
    if (def.id in WORLD_MEDAL) {
      return { def, tier: worldMedals[def.id as WorldId] ?? 0, points: t.byWorld[def.id as WorldId] ?? 0 }
    }
    if (def.id === 'journey') {
      const tier = Math.min(...WORLDS.map((w) => worldMedals[w.id] ?? 0))
      return { def, tier, points: t.bySource.games }
    }
    const have =
      def.id === 'reader' ? t.pages
      : def.id === 'tasbih' ? t.beads
      : def.id === 'hafiz' ? t.ayat
      : bests.streak ?? 0
    const points =
      def.id === 'reader' ? t.bySource.quran
      : def.id === 'tasbih' ? t.bySource.tasbih
      : def.id === 'hafiz' ? t.bySource.memorize
      : t.bySource.wird
    const tier = step(have, def.steps!)
    return { def, tier, points, have, next: def.steps![Math.min(2, tier)] }
  })
}

/** Everything a screen needs, kept in step with the stores. */
export function usePointsSummary() {
  const ledger = usePoints((s) => s.ledger)
  const bests = usePoints((s) => s.bests)
  const worldMedals = useGames((s) => s.medals)
  const t = tally(ledger)
  const medals = medalStates(t, worldMedals, bests)
  return { tally: t, rank: rankOf(t.total), medals, earned: medals.filter((m) => m.tier > 0) }
}

// ── keeping the ledger written ───────────────────────────────────────────

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dayBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(y, m - 1, d - 1)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}

type Persisted = { persist?: { hasHydrated: () => boolean } }
const SOURCES = [useDaily, useQuranStore, useMemorize, useTasbih, useUnlocks, useGames, usePoints] as unknown as Persisted[]
const hydrated = () => SOURCES.every((s) => s.persist?.hasHydrated() ?? true)

/** Reads every store and writes down what it shows. Safe to call as often as liked. */
export function syncPoints() {
  if (!hydrated()) return
  const add: Record<string, number> = {}
  const put = (k: string, v: number) => { if (v > 0) add[k] = Math.max(add[k] ?? 0, v) }

  // The daily wird: each finished day, and every seventh in a row.
  const daily = useDaily.getState()
  const finished = new Set(daily.finished)
  const run: Record<string, number> = {}
  let best = 0
  for (const day of [...finished].sort()) {
    run[day] = (run[dayBefore(day)] ?? 0) + 1
    best = Math.max(best, run[day])
    put(`wird:${day}`, 1)
    if (run[day] % 7 === 0) put(`streak:${day}`, 1)
  }
  for (const [day, log] of Object.entries(daily.log ?? {})) {
    put(`pages:${day}`, log.pages ?? 0)
    put(`beads:${day}`, log.beads ?? 0)
  }

  // The khatmah's pages, the beads today, the ayat memorized.
  for (const [day, n] of Object.entries(useQuranStore.getState().khatmah?.history ?? {})) put(`pages:${day}`, n)
  const counts = useTasbih.getState().todayCounts()
  put(`beads:${today()}`, Object.values(counts).reduce((a, b) => a + b, 0))
  for (const [day, n] of Object.entries(useMemorize.getState().history ?? {})) put(`mem:${day}`, n)

  // The tajweed lessons done.
  for (const n of Object.keys(useUnlocks.getState().marks[TAJWEED_KEY] ?? {})) put(`tajweed:${n}`, 1)

  // The games, at the level they were played at.
  const g = useGames.getState()
  for (const id of Object.keys(g.stars)) put(`game:${g.level}:${id}`, 1)
  for (const id of Object.keys(g.finishedAt)) put(`world:${g.level}:${id}`, 1)

  usePoints.getState().merge(add, { streak: best })
}

/** Keeps the ledger written as the reader goes. Call once, at the root. */
export function startPointsSync(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const soon = () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { timer = null; syncPoints() }, 1200)
  }
  const stores = [useDaily, useQuranStore, useMemorize, useTasbih, useUnlocks, useGames] as unknown as { subscribe: (f: () => void) => () => void }[]
  const offs = stores.map((s) => s.subscribe(soon))
  // The first write waits for every store to be read back from the phone.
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
