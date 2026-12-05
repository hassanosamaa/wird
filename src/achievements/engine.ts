import { usePoints } from '@/store/points'
import { useGames } from '@/store/games'
import { useAchievements, type Award } from '@/store/achievements'
import { WORLDS } from '@/games/worlds'
import { TRACKS, medalName, pointsOf, poundsOf, threshold, type Ctx, type Track } from './tracks'

/**
 * Reads the ledger, and gives every medal it has reached that is not given yet.
 *
 * Nothing is counted twice: a medal is kept under its track and step, so the
 * second time the same height is reached — the next launch, the next sync —
 * there is nothing new to give.
 */

function dayNum(key: string): number | null {
  const m = /(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86_400_000 : null
}

export function buildCtx(ledger: Record<string, number>, bests: Record<string, number>, lifetime = 0): Ctx {
  const entries = Object.entries(ledger)
  const cache = new Map<string, [string, number][]>()
  const under = (prefix: string) => {
    let hit = cache.get(prefix)
    if (!hit) { hit = entries.filter(([k]) => k.startsWith(prefix)); cache.set(prefix, hit) }
    return hit
  }
  const g = useGames.getState()
  const levels = g.path ?? {}
  return {
    sum: (prefix, cap) => under(prefix).reduce((a, [, v]) => a + (cap ? Math.min(cap, v) : v), 0),
    days: (prefix, min = 1) => under(prefix).filter(([, v]) => v >= min).length,
    run: (prefix, min = 1) => {
      const days = under(prefix).filter(([, v]) => v >= min).map(([k]) => dayNum(k)).filter((n): n is number => n != null).sort((a, b) => a - b)
      let best = 0, cur = 0, prev = NaN
      for (const n of days) {
        cur = n === prev + 1 ? cur + 1 : n === prev ? cur : 1
        prev = n
        best = Math.max(best, cur)
      }
      return best
    },
    keys: (prefix) => under(prefix).length,
    best: (key) => bests[key] ?? 0,
    games: {
      worlds: g.medals ?? {},
      journey: Math.min(...WORLDS.map((w) => g.medals?.[w.id] ?? 0)),
      levels,
      passed: Object.values(levels).filter((t) => t > 0).length,
    },
    lifetime,
  }
}

/** The steps a track has reached for a number: 0 for none, 3 for bronze, silver and gold. */
export function reached(t: Track, value: number): number {
  let k = 0
  for (; k < 500; k++) {
    const at = threshold(t, k)
    if (at == null || value < at) break
  }
  return k
}

function award(t: Track, k: number, at: number): Award {
  return { id: `${t.id}#${k}`, track: t.id, step: k, name: medalName(t, k), cat: t.cat, points: pointsOf(t, k), pounds: poundsOf(t, k), at }
}

export function evaluateAchievements() {
  const { ledger, bests } = usePoints.getState()
  const store = useAchievements.getState()
  const have = store.awards
  const now = Date.now()
  const fresh: Award[] = []

  const ctx = buildCtx(ledger, bests)
  for (const t of TRACKS) {
    if (t.cat === 'points') continue
    const n = reached(t, t.value(ctx))
    for (let k = 0; k < n; k++) if (!have[`${t.id}#${k}`]) fresh.push(award(t, k, now))
  }

  // The points medals last, on every other medal's points over all time — their own not among them.
  let lifetime = 0
  for (const a of Object.values(have)) if (a.cat !== 'points') lifetime += a.points
  for (const a of fresh) lifetime += a.points
  const pts = TRACKS.find((t) => t.cat === 'points')!
  const n = reached(pts, lifetime)
  for (let k = 0; k < n; k++) if (!have[`${pts.id}#${k}`]) fresh.push(award(pts, k, now))

  if (fresh.length || !store.seeded) store.grant(fresh)
}

/** Where a track stands: its number, the steps won, and what the next asks. */
export function standing(t: Track, ctx: Ctx) {
  const value = t.value(ctx)
  const won = reached(t, value)
  const next = threshold(t, won)
  const prev = won > 0 ? threshold(t, won - 1) ?? 0 : 0
  return { value, won, next, prev }
}
