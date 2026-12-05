import { WORLDS, type GameKind, type Outcome, type Round, type Stage, type World } from './worlds'

/**
 * «طريق المئة»: a hundred levels, one after another, dealt from the forty
 * games of the five worlds and harder every twenty.
 *
 * The ordinary levels take the worlds in turn — Quran, the prophets, the
 * seerah, hadith, worship, then Quran again — so no two levels running are
 * the same game. Every tenth is a challenge: the hardest quiz of one world,
 * with more questions and fewer slips than the levels round it.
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

export function roadLevel(level: number): RoadLevel {
  const band = bandOf(level)
  if (isChallenge(level)) {
    const world = WORLDS[(level / 10 - 1) % WORLDS.length]
    return {
      level, band, challenge: true, world, stage: world.stages[world.stages.length - 1],
      questions: band.questions + 3, slips: Math.max(1, band.slips - 1), L: Math.min(3, band.L + 1),
    }
  }
  const before = level - 1 - Math.floor((level - 1) / 10)
  const { world, stage } = ORDER[before % ORDER.length]
  return { level, band, challenge: false, world, stage, questions: band.questions, slips: band.slips, L: band.L }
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
