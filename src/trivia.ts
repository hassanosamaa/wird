import raw from '../assets/questions.json'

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

interface RawFile {
  categories: { id: string; name_ar: string }[]
  questions: RawQuestion[]
}

const data = raw as unknown as RawFile

export const CATEGORIES: TriviaCategory[] = data.categories.map((c) => ({
  id: c.id,
  nameAr: c.name_ar,
}))

const CATEGORY_NAME: Record<string, string> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.nameAr]),
)

export function categoryName(id: string): string {
  return CATEGORY_NAME[id] ?? id
}

/** A true/false entry carries no options of its own — these stand in for it. */
const TF_OPTIONS = ['صح', 'خطأ']

function normalize(q: RawQuestion): TriviaQuestion {
  return {
    id: q.id,
    category: q.category,
    difficulty: q.difficulty,
    question: q.question_ar,
    options: q.type === 'tf' ? TF_OPTIONS : (q.options_ar ?? []),
    correctIndex: q.correct,
    explanation: q.explanation_ar,
  }
}

export const QUESTIONS: TriviaQuestion[] = data.questions.map(normalize)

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

/** The two rungs a wrong answer afterwards cannot take back, the show's own pair. */
export const SAFE_LEVELS = [5, 10]

/** What the ladder calls a rung reached, in place of a sum of money. */
export const RANKS: string[] = [
  'بداية الطريق',
  'طالب علم',
  'مجتهد',
  'حافظ آيات',
  'فقيه مبتدئ',
  'عارف بالسيرة',
  'راوي حديث',
  'مفسِّر',
  'صاحب حجة',
  'عالم',
  'علّامة',
  'بحر في العلم',
  'حجة الإسلام',
  'شيخ الإسلام',
  'وارث الأنبياء',
]

/** One random climb: easiest five, then the middle five, then the hardest. */
export function newLadder(): TriviaQuestion[] {
  // Four answers every time, as on the show — the true/false ones have two,
  // and 50:50 means nothing on them.
  const tier = (d: Difficulty) =>
    shuffled(QUESTIONS.filter((q) => q.difficulty === d && q.options.length === 4))
      .slice(0, TIER_SIZE)
  return [...tier(1), ...tier(2), ...tier(3)].map(shuffleOptions)
}

/**
 * What a wrong answer leaves behind: the highest safe rung already passed,
 * or none at all. `passed` is how many questions were answered correctly
 * before the one just missed — not meaningful for a finished climb, which
 * keeps the top rank outright rather than falling back to this rule.
 */
export function guaranteedRank(passed: number): number {
  let rank = 0
  for (const safe of SAFE_LEVELS) if (passed >= safe) rank = safe
  return rank
}

/** The two wrong options 50:50 takes away, picked at random. */
export function fiftyFifty(q: TriviaQuestion, rand: () => number = Math.random): number[] {
  const wrong = q.options.map((_, i) => i).filter((i) => i !== q.correctIndex)
  const keep = wrong[Math.floor(rand() * wrong.length)]
  return wrong.filter((i) => i !== keep)
}

/** How sure the audience and the friend are, by how hard the question is. */
const SURE: Record<Difficulty, number> = { 1: 0.85, 2: 0.7, 3: 0.55 }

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

/** The friend's answer: usually right, less often the harder it gets. */
export function friendGuess(
  q: TriviaQuestion, hidden: number[], rand: () => number = Math.random,
): { index: number; sure: boolean } {
  const live = q.options.map((_, i) => i).filter((i) => !hidden.includes(i))
  if (rand() < SURE[q.difficulty]) {
    return { index: q.correctIndex, sure: q.difficulty === 1 }
  }
  const wrong = live.filter((i) => i !== q.correctIndex)
  return { index: wrong[Math.floor(rand() * wrong.length)] ?? q.correctIndex, sure: false }
}
