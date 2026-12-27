import raw from '../assets/questions.json'
import seerahRaw from '../assets/seerah-quiz.json'

export interface TriviaCategory {
  id: string
  nameAr: string
}

export type Difficulty = 1 | 2 | 3

export interface TriviaQuestion {
  id: string
  category: string
  difficulty: Difficulty
  question: string
  /** Four for an ordinary question, two — "صح" / "خطأ" — for a true/false one. */
  options: string[]
  correctIndex: number
  explanation: string
}

interface RawQuestion {
  id: string
  category: string
  difficulty: Difficulty
  type: 'mcq' | 'tf'
  question_ar: string
  options_ar?: string[]
  correct: number
  explanation_ar: string
}

/** The file is the questions alone; the names of their categories live here. */
const data = raw as unknown as RawQuestion[]

export const CATEGORIES: TriviaCategory[] = [
  { id: 'general', nameAr: 'معلومات دينية' },
  { id: 'seerah', nameAr: 'السيرة النبوية' },
]

const CATEGORY_NAME: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.nameAr]),
)

export function categoryName(id: string): string {
  return CATEGORY_NAME[id] ?? id
}

/** A true/false entry carries no options of its own — these stand in for it. */
const TF_OPTIONS = ['صح', 'خطأ']

/** The bank writes 286 and 571; the reader is shown ٢٨٦ and ٥٧١. */
const arabicDigits = (t: string) => t.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

function normalize(q: RawQuestion): TriviaQuestion {
  return {
    id: q.id,
    category: q.category,
    difficulty: q.difficulty,
    question: arabicDigits(q.question_ar),
    options: q.type === 'tf' ? TF_OPTIONS : (q.options_ar ?? []).map(arabicDigits),
    correctIndex: q.correct,
    explanation: arabicDigits(q.explanation_ar),
  }
}

/** The seerah's chapter questions, keyed by chapter: `level` is the difficulty, the right answer at `answer`. */
interface SeerahRaw { q: string; options: string[]; answer: number; level?: Difficulty; note?: string }

/**
 * The seerah's questions climbed here too, each at its own `level` — the
 * same file the chapters' «الأسئلة» are read from. A question asked twice
 * (two chapters ask the idols round the Ka'ba) is taken once.
 */
function seerahQuestions(): TriviaQuestion[] {
  const seen = new Set<string>()
  const out: TriviaQuestion[] = []
  for (const [chapter, items] of Object.entries(seerahRaw as unknown as Record<string, SeerahRaw[]>)) {
    items.forEach((x, i) => {
      if (seen.has(x.q) || x.options?.length !== 4 || !(x.answer >= 0 && x.answer < 4)) return
      seen.add(x.q)
      out.push({
        id: `seerah-${chapter}-${i}`,
        category: 'seerah',
        difficulty: x.level === 1 || x.level === 3 ? x.level : 2,
        question: arabicDigits(x.q),
        options: x.options.map(arabicDigits),
        correctIndex: x.answer,
        explanation: arabicDigits(x.note ?? ''),
      })
    })
  }
  return out
}

export const QUESTIONS: TriviaQuestion[] = [...data.map(normalize), ...seerahQuestions()]

function shuffled<T>(items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * The same question with its options reordered and `correctIndex` moved to
 * match. The bank itself puts the right answer first almost every time, so
 * without this a reader could win the whole climb by always tapping the top
 * option — this is what keeps the game honest.
 */
function shuffleOptions(q: TriviaQuestion): TriviaQuestion {
  const order = shuffled(q.options.map((_, i) => i))
  return { ...q, options: order.map((i) => q.options[i]), correctIndex: order.indexOf(q.correctIndex) }
}

/** Fifteen questions, five at each of the bank's three difficulties — the same shape the show itself has. */
export const LADDER_LENGTH = 15
const TIER_SIZE = 5

/** The three stages of every climb, five questions each. */
export const STAGE_NAMES = ['سهل', 'متوسط', 'صعب']

/**
 * The levels: the same fifteen questions, the clock shorter and the tries
 * fewer as they climb — the seconds and tries of each stage, easy to hard.
 * Winning the gold medal opens the next. Change the numbers here to make them
 * easier or harder, or add a level at the end.
 */
export interface Level { secs: [number, number, number]; tries: [number, number, number] }
export const LEVELS: Level[] = [
  { secs: [30, 20, 15], tries: [2, 2, 1] },
  { secs: [25, 17, 12], tries: [2, 2, 1] },
  { secs: [20, 15, 10], tries: [2, 1, 1] },
  { secs: [17, 12, 9], tries: [2, 1, 1] },
  { secs: [15, 10, 8], tries: [1, 1, 1] },
  // One try from here on; only the clock is left to shorten.
  { secs: [14, 10, 7], tries: [1, 1, 1] },
  { secs: [13, 9, 7], tries: [1, 1, 1] },
  { secs: [12, 9, 6], tries: [1, 1, 1] },
  { secs: [11, 8, 6], tries: [1, 1, 1] },
  { secs: [10, 7, 6], tries: [1, 1, 1] },
]

export interface Stage { name: string; secs: number; tries: number }
/** The stage of question `index` (from 0) at `level` (from 1). */
export const stageOf = (index: number, level = 1): Stage => {
  const k = Math.min(2, Math.floor(index / TIER_SIZE))
  const L = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level - 1))]
  return { name: STAGE_NAMES[k], secs: L.secs[k], tries: L.tries[k] }
}

/** The rungs a wrong answer afterwards cannot take back, each with its medal. */
export const SAFE_LEVELS = [5, 10, 15]

/** The medals of a level: bronze past question five, silver past ten, gold for all fifteen — the level won. */
export const MEDALS = [
  { tier: 1, at: 5, name: 'البرونزي', color: '#C8823F' },
  { tier: 2, at: 10, name: 'الفضي', color: '#C9CED6' },
  { tier: 3, at: 15, name: 'الدهبي', color: '#E8C46E' },
]

/** Seconds the «وقت إضافي» lifeline adds to the question in hand. */
export const EXTRA_SECS = 15

/** The medal kept after `passed` questions answered right: 0 none, 1 bronze, 2 silver, 3 gold. */
export const medalOf = (passed: number): number => MEDALS.filter((m) => passed >= m.at).length

/** One random climb: easiest five, then the middle five, then the hardest. */
export function newLadder(): TriviaQuestion[] {
  // Four answers every time, as on the show — the true/false ones have two,
  // and 50:50 means nothing on them.
  const tier = (d: Difficulty) =>
    shuffled(QUESTIONS.filter((q) => q.difficulty === d && q.options.length === 4))
      .slice(0, TIER_SIZE)
  return [...tier(1), ...tier(2), ...tier(3)].map(shuffleOptions)
}

/** The two wrong options 50:50 takes away, picked at random from those still showing. */
export function fiftyFifty(q: TriviaQuestion, gone: number[] = [], rand: () => number = Math.random): number[] {
  const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correctIndex && !gone.includes(i))
  const keep = wrong[Math.floor(rand() * wrong.length)]
  return wrong.filter((i) => i !== keep)
}

/** How sure the audience and the friend are, by how hard the question is: on the hard ones they slip too. */
const SURE: Record<Difficulty, number> = { 1: 0.85, 2: 0.65, 3: 0.45 }

/**
 * The audience's vote, in whole percents summing to 100. The right answer
 * usually leads, by less the harder the question; removed options get none.
 */
export function audienceVote(
  q: TriviaQuestion, hidden: number[], rand: () => number = Math.random,
): number[] {
  const live = q.options.map((_, i) => i).filter((i) => !hidden.includes(i))
  const weights = q.options.map(() => 0)
  const sure = SURE[q.difficulty]
  const correctShare = sure * (0.75 + rand() * 0.4)
  weights[q.correctIndex] = correctShare
  const others = live.filter((i) => i !== q.correctIndex)
  const rest = Math.max(0, 1 - correctShare)
  const raw = others.map(() => 0.2 + rand())
  const sum = raw.reduce((a, b) => a + b, 0) || 1
  others.forEach((i, k) => { weights[i] = (rest * raw[k]) / sum })
  const total = weights.reduce((a, b) => a + b, 0) || 1
  const pct = weights.map((w) => Math.round((w / total) * 100))
  // Rounding can leave the sum a point off; the lead takes the difference.
  const lead = pct.indexOf(Math.max(...pct))
  pct[lead] += 100 - pct.reduce((a, b) => a + b, 0)
  return pct
}

/** The friend's answer and how sure, in percent: usually right, less often and less sure the harder it gets. */
export function friendGuess(
  q: TriviaQuestion, hidden: number[], rand: () => number = Math.random,
): { index: number; confidence: number } {
  const live = q.options.map((_, i) => i).filter((i) => !hidden.includes(i))
  const wrong = live.filter((i) => i !== q.correctIndex)
  if (rand() < SURE[q.difficulty] || !wrong.length) {
    const top = { 1: 95, 2: 85, 3: 75 }[q.difficulty]
    return { index: q.correctIndex, confidence: Math.round((top - rand() * 20) / 5) * 5 }
  }
  return { index: wrong[Math.floor(rand() * wrong.length)], confidence: Math.round((40 + rand() * 25) / 5) * 5 }
}
