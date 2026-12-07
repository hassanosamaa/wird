import { TAJWEED_STAGES, WORLDS, type GameKind, type Outcome, type Round, type Stage } from './worlds'

/**
 * The games' road: seven gates on the map, thirty levels behind each.
 *
 * Every gate climbs the same three steps of ten:
 * - levels 1–10: five slips allowed, and forty-five seconds for each question;
 * - levels 11–20: three slips, and thirty seconds for each question;
 * - levels 21–30: two slips, and twenty seconds for each question.
 * The questions grow in number as the levels climb while the time for each
 * stays the same. Every tenth level is a challenge: the gate's hardest game,
 * with two questions more.
 *
 * Each gate's levels are its own games in turn; the bridge's take every
 * gate's in turn.
 */

export interface Tier {
  name: string
  /** Wrong answers allowed before the level is tried again. */
  slips: number
  /** Seconds for each question; null for no clock. */
  perQ: number | null
}

/** The three steps of every gate. Change the numbers here to make them easier or harder. */
export const TIERS: Tier[] = [
  { name: '٤٥ ثانية للسؤال', slips: 5, perQ: 45 },
  { name: '٣٠ ثانية للسؤال', slips: 3, perQ: 30 },
  { name: '٢٠ ثانية للسؤال', slips: 2, perQ: 20 },
]

export const GATE_SIZE = 30
export const TIER_SIZE = 10

export interface Gate {
  name: string
  from: number
  to: number
  /** Its games, the last its challenge; none for the bridge, which takes every gate's in turn. */
  stages: Stage[] | null
  /** Whether its texts are ayat, set in the mushaf's face. */
  quran: boolean
}

const worldStages = (id: string) => (WORLDS.find((w) => w.id === id) ?? WORLDS[0]).stages

const GATE_LIST: Omit<Gate, 'from' | 'to'>[] = [
  { name: 'جزيرة القرآن', stages: worldStages('quran'), quran: true },
  { name: 'باب التجويد', stages: TAJWEED_STAGES, quran: false },
  { name: 'الأنبياء', stages: worldStages('prophets'), quran: false },
  { name: 'السيرة', stages: worldStages('seerah'), quran: false },
  { name: 'الحديث', stages: worldStages('hadith'), quran: false },
  { name: 'العبادات', stages: worldStages('worship'), quran: false },
  { name: 'التحدّي الأخير', stages: null, quran: false },
]

/**
 * Where each gate of the old order (tajweed last) stands now, so levels
 * passed before the map put tajweed second keep their place.
 */
export const GATE_MOVED_V3 = [0, 2, 3, 4, 5, 6, 1]

export const GATES: Gate[] = GATE_LIST.map((g, i) => ({ ...g, from: i * GATE_SIZE + 1, to: (i + 1) * GATE_SIZE }))

export const ROAD_LENGTH = GATES.length * GATE_SIZE

export const gateOf = (level: number): number => Math.min(GATES.length - 1, Math.max(0, Math.floor((level - 1) / GATE_SIZE)))
/** The level's place in its gate, 1–30. */
export const stepOf = (level: number) => level - GATES[gateOf(level)].from + 1
export const tierOf = (level: number): number => Math.min(TIERS.length - 1, Math.floor((stepOf(level) - 1) / TIER_SIZE))
export const isChallenge = (level: number) => stepOf(level) % TIER_SIZE === 0

/** A gate opens once the last level of the one before it is passed. */
export const gateOpen = (path: Record<number, number>, g: number) => levelOpen(path, GATES[g].from)

export const gateProgress = (path: Record<number, number>, g: number) => {
  const { from, to } = GATES[g]
  let passed = 0
  for (let n = from; n <= to; n++) if ((path[n] ?? 0) > 0) passed++
  return { passed, total: to - from + 1, done: passed === to - from + 1 }
}

/** Every gate's ordinary games, taken in turn, for the bridge. */
const MIXED: { stage: Stage; quran: boolean }[] = (() => {
  const out: { stage: Stage; quran: boolean }[] = []
  const own = GATES.filter((g) => g.stages)
  const deepest = Math.max(...own.map((g) => g.stages!.length - 1))
  for (let i = 0; i < deepest; i++) {
    for (const g of own) if (i < g.stages!.length - 1) out.push({ stage: g.stages![i], quran: g.quran })
  }
  return out
})()

export interface RoadLevel {
  level: number
  gate: number
  /** Its place in the gate, 1–30. */
  step: number
  tier: Tier
  challenge: boolean
  stage: Stage
  quran: boolean
  questions: number
  slips: number
  perQ: number | null
  /** The difficulty the games are dealt at. */
  L: number
}

export function roadLevel(level: number): RoadLevel {
  const gi = gateOf(level)
  const gate = GATES[gi]
  const step = stepOf(level)
  const ti = tierOf(level)
  const tier = TIERS[ti]
  const challenge = isChallenge(level)
  // More questions as the levels climb; the time for each stays the same.
  const questions = 5 + Math.floor((step - 1) / 4) + (challenge ? 2 : 0)
  const base = { level, gate: gi, step, tier, challenge, questions, slips: tier.slips, perQ: tier.perQ, L: Math.min(3, ti + 1 + (challenge ? 1 : 0)) }
  if (gate.stages) {
    if (challenge) return { ...base, stage: gate.stages[gate.stages.length - 1], quran: gate.quran }
    const games = gate.stages.slice(0, -1)
    // The ordinary levels before this one in the gate, the challenges left out.
    const before = step - 1 - Math.floor((step - 1) / TIER_SIZE)
    return { ...base, stage: games[before % games.length], quran: gate.quran }
  }
  if (challenge) {
    const own = GATES.filter((g) => g.stages)
    const g = own[(step / TIER_SIZE - 1) % own.length]
    return { ...base, stage: g.stages![g.stages!.length - 1], quran: g.quran }
  }
  const before = step - 1 - Math.floor((step - 1) / TIER_SIZE)
  const m = MIXED[before % MIXED.length]
  return { ...base, stage: m.stage, quran: m.quran }
}

const answered = (kind: GameKind) => kind === 'quiz' || kind === 'fillblank'

export function dealLevel(r: RoadLevel): Round {
  return r.stage.build(r.L, answered(r.stage.kind) ? r.questions : undefined)
}

/**
 * The medal a try won: 0 none, 1 bronze, 2 silver, 3 gold.
 *
 * Questions are judged by the share right: three in five at least, and no
 * more wrong than the tier allows. The games played to their end are always
 * solved, so they are judged by the slips on the way.
 */
export function gradeLevel(r: RoadLevel, o: Outcome): { tier: 0 | 1 | 2 | 3; wrong: number } {
  const ask = answered(r.stage.kind)
  const wrong = ask ? Math.max(0, o.total - o.correct) : o.mistakes
  const share = ask ? (o.total ? o.correct / o.total : 0) : 1
  if (wrong > r.slips || share < 0.6) return { tier: 0, wrong }
  if (wrong === 0) return { tier: 3, wrong }
  if (ask ? share >= 0.8 : wrong <= 1) return { tier: 2, wrong }
  return { tier: 1, wrong }
}

/** A level opens once the one before it is passed. */
export const levelOpen = (path: Record<number, number>, level: number) => level <= 1 || (path[level - 1] ?? 0) > 0
