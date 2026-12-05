import { WORLDS, type GameKind, type Outcome, type Round, type Stage, type World } from './worlds'

/**
 * «طريق المئة»: a hundred levels, one after another, harder every twenty,
 * behind the six gates of the islands map (see GATES).
 *
 * An island's levels are its own world's games in turn; the bridge's take
 * every world in turn. Every tenth is a challenge: the hardest quiz of a
 * world, with more questions and fewer slips than the levels round it.
 */

export interface Band {
  name: string
  /** The first level of the band. */
  from: number
  /** Questions in a quiz or a fill-the-blank. */
  questions: number
  /** Wrong answers or slips allowed before the level is tried again. */
  slips: number
  /** The difficulty the games are dealt at: longer words, harder questions. */
  L: number
}

/** The five bands. Change the numbers here to make the road easier or harder. */
export const BANDS: Band[] = [
  { name: 'مبتدئ', from: 1, questions: 5, slips: 5, L: 1 },
  { name: 'سهل', from: 21, questions: 7, slips: 4, L: 1 },
  { name: 'متوسط', from: 41, questions: 10, slips: 3, L: 2 },
  { name: 'صعب', from: 61, questions: 12, slips: 2, L: 3 },
  { name: 'خبير', from: 81, questions: 15, slips: 2, L: 3 },
]

export const ROAD_LENGTH = 100

export const bandOf = (level: number): Band => [...BANDS].reverse().find((b) => level >= b.from) ?? BANDS[0]
export const isChallenge = (level: number) => level % 10 === 0

/** The ordinary games, the worlds taken in turn: each world's first, then each world's second, and on. */
const ORDER: { world: World; stage: Stage }[] = (() => {
  const out: { world: World; stage: Stage }[] = []
  const deepest = Math.max(...WORLDS.map((w) => w.stages.length - 1))
  for (let i = 0; i < deepest; i++) {
    for (const world of WORLDS) {
      // The last stage of each world is its challenge, kept for the tenth levels.
      if (i < world.stages.length - 1) out.push({ world, stage: world.stages[i] })
    }
  }
  return out
})()

export interface RoadLevel {
  level: number
  band: Band
  challenge: boolean
  world: World
  stage: Stage
  questions: number
  slips: number
  L: number
}

/**
 * The six gates of the islands map, the hundred levels shared among them in
 * order: one island for each world, its levels all of that world's games,
 * and the bridge last, mixing all five.
 */
export interface Gate {
  /** The world its games come from; none for the bridge, which takes them all in turn. */
  world: World | null
  name: string
  from: number
  to: number
}

const world = (id: string) => WORLDS.find((w) => w.id === id) ?? WORLDS[0]

export const GATES: Gate[] = [
  { world: world('quran'), name: 'جزيرة القرآن', from: 1, to: 17 },
  { world: world('prophets'), name: 'جزيرة الأنبياء', from: 18, to: 34 },
  { world: world('seerah'), name: 'جزيرة السيرة', from: 35, to: 51 },
  { world: world('hadith'), name: 'جزيرة الحديث', from: 52, to: 68 },
  { world: world('worship'), name: 'جزيرة العبادات', from: 69, to: 85 },
  { world: null, name: 'جسر التحدّي', from: 86, to: 100 },
]

export const gateOf = (level: number): number => Math.max(0, GATES.findIndex((g) => level >= g.from && level <= g.to))

/** A gate opens once the last level of the one before it is passed. */
export const gateOpen = (path: Record<number, number>, g: number) => levelOpen(path, GATES[g].from)

export const gateProgress = (path: Record<number, number>, g: number) => {
  const { from, to } = GATES[g]
  let passed = 0
  for (let n = from; n <= to; n++) if ((path[n] ?? 0) > 0) passed++
  return { passed, total: to - from + 1, done: passed === to - from + 1 }
}

export function roadLevel(level: number): RoadLevel {
  const band = bandOf(level)
  const gate = GATES[gateOf(level)]
  if (isChallenge(level)) {
    const w = gate.world ?? WORLDS[(level / 10 - 1) % WORLDS.length]
    return {
      level, band, challenge: true, world: w, stage: w.stages[w.stages.length - 1],
      questions: band.questions + 3, slips: Math.max(1, band.slips - 1), L: Math.min(3, band.L + 1),
    }
  }
  // An island's levels walk through its own world's games; the bridge takes every world in turn.
  const before = level - gate.from - Math.floor(level / 10) + Math.floor((gate.from - 1) / 10)
  if (gate.world) {
    const games = gate.world.stages.slice(0, -1)
    const stage = games[((before % games.length) + games.length) % games.length]
    return { level, band, challenge: false, world: gate.world, stage, questions: band.questions, slips: band.slips, L: band.L }
  }
  const { world: w, stage } = ORDER[Math.max(0, level - 1 - Math.floor((level - 1) / 10)) % ORDER.length]
  return { level, band, challenge: false, world: w, stage, questions: band.questions, slips: band.slips, L: band.L }
}

const answered = (kind: GameKind) => kind === 'quiz' || kind === 'fillblank'

export function dealLevel(r: RoadLevel): Round {
  return r.stage.build(r.L, answered(r.stage.kind) ? r.questions : undefined)
}

/**
 * The medal a try won: 0 none, 1 bronze, 2 silver, 3 gold.
 *
 * Questions are judged by the share right: three in five at least, and no
 * more wrong than the band allows. The games played to their end are always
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
