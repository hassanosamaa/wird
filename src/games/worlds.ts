import { SURAH_NAMES } from '@/api'
import { CATEGORIES } from '@/trivia'
import questionsRaw from '../../assets/questions.json'
import {
  AYAT, COMPANION_PAIRS, HADITH_CLUES, HADITH_SAYINGS, HADITH_WORDS, HIJRA_ORDER, NARRATOR_PAIRS,
  ONE_WORD_SURAHS, PLACES, PRAYER_TIME_PAIRS, PROPHETS, PROPHET_CLUES, PROPHET_ORDERS, PROPHET_PAIRS,
  PROPHET_STORIES, QURAN_CLUES, SEERAH_CLUES, SEERAH_ORDERS, SEERAH_STORIES, SEERAH_WORDS,
  WORSHIP_CLUES, WORSHIP_ORDERS, WORSHIP_TIME_PAIRS, WORSHIP_WORDS,
  type Clue, type OrderSet, type Pair, type Passage, type Place, type Story,
} from './content'
import { NAWAWI_PAIRS, NAWAWI_PASSAGES, SEERAH_PASSAGES, TAJWEED_PAIRS, TAJWEED_WORDS, nawawiQuiz, seerahOrder, seerahQuiz, tajweedQuiz, whichSurah } from './bank'

// ── the shapes of a round ─────────────────────────────────────────────────

export type GameKind = 'scramble' | 'wordsearch' | 'fillblank' | 'crossword' | 'order' | 'map' | 'match' | 'quiz'

export interface QuizItem { question: string; options: string[]; correct: number; explanation: string }
export interface BlankItem { before: string; after: string; answer: string; options: string[]; ref: string }

export type Round =
  | { kind: 'scramble'; words: string[] }
  | { kind: 'wordsearch'; words: string[] }
  | { kind: 'fillblank'; items: BlankItem[] }
  | { kind: 'crossword'; clues: Clue[] }
  | { kind: 'order'; sets: OrderSet[] }
  | { kind: 'map'; places: Place[]; stories: Story[] }
  | { kind: 'match'; pairs: Pair[] }
  | { kind: 'quiz'; items: QuizItem[] }

/** What a game reports when it is over. */
export interface Outcome {
  /** Wrong taps or answers along the way. */
  mistakes: number
  /** For the games answered once each: how many were right, of how many. */
  correct: number
  total: number
}

export interface Stage {
  id: string
  kind: GameKind
  title: string
  /** One line on what to do. */
  how: string
  /** Deals a round at a level of difficulty; `n`, where given, is how many questions it asks. */
  build: (level: number, n?: number) => Round
}

export interface World {
  id: WorldId
  name: string
  /** Where its island sits on the map picture, 0–1 across and down. */
  at: { x: number; y: number }
  stages: Stage[]
}

export type WorldId = 'quran' | 'prophets' | 'seerah' | 'hadith' | 'worship'

// ── helpers ───────────────────────────────────────────────────────────────

export function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const pick = <T,>(list: readonly T[], n: number): T[] => shuffle(list).slice(0, n)

/** Letters only: no harakat, no tatweel, and the alifs and taa marbuta read as one. */
export function plain(s: string): string {
  return s
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-ي\s]/g, '')
    .trim()
}

/** Pairs whose answers are all different, so a match round has one right reading. */
function distinctPairs(pairs: Pair[], n: number): Pair[] {
  const seen = new Set<string>()
  const out: Pair[] = []
  for (const p of shuffle(pairs)) {
    if (seen.has(p.answer)) continue
    seen.add(p.answer)
    out.push(p)
    if (out.length === n) break
  }
  return out
}

/**
 * Hides one word of a passage and offers it among three others. The others
 * come from other passages, of a like length, and never read as the answer
 * once the marks are set aside.
 */
/** Particles and pronouns: never the hidden word, never a wrong option. */
const PARTICLES = new Set(
  ['على', 'الى', 'الي', 'في', 'من', 'عن', 'الذي', 'التي', 'الذين', 'هذا', 'هذه', 'ذلك', 'تلك', 'ان', 'انه', 'انها', 'لان',
    'كان', 'كانت', 'ثم', 'حتى', 'اذا', 'اذ', 'لما', 'لم', 'لن', 'لا', 'ما', 'ماذا', 'هو', 'هي', 'هم', 'فيه', 'فيها', 'عليه',
    'عليها', 'عليهم', 'منه', 'منها', 'منهم', 'له', 'لها', 'لهم', 'به', 'بها', 'قد', 'كل', 'بعض', 'غير', 'او', 'ام', 'بل',
    'لكن', 'ولا', 'وما', 'ومن', 'وهو', 'فهو', 'فان', 'وان', 'قال', 'يا', 'الا', 'الله', 'لنا', 'لكم', 'لهما', 'انما', 'كما', 'انتم', 'وانتم', 'نحن', 'انا'].map((w) => plain(w)),
)
const meaningful = (w: string) => {
  const k = plain(w).replace(/[^ء-ي]/g, '')
  return k.length >= 3 && !PARTICLES.has(k)
}

function blanks(source: Passage[], n: number): BlankItem[] {
  const chosen = pick(source, n)
  const pool = source.flatMap((p) => p.text.split(/\s+/)).filter(meaningful)
  return chosen.map((p) => {
    const words = p.text.split(/\s+/)
    const candidates = words.map((w, i) => ({ w, i })).filter(({ w }) => meaningful(w))
    const { w: answer, i } = candidates[Math.floor(Math.random() * candidates.length)] ?? { w: words[0], i: 0 }
    const others: string[] = []
    const used = new Set([plain(answer)])
    for (const w of shuffle(pool)) {
      const k = plain(w)
      if (used.has(k) || Math.abs(k.length - plain(answer).length) > 3) continue
      used.add(k)
      others.push(w.replace(/[،,.]$/, ''))
      if (others.length === 3) break
    }
    const clean = answer.replace(/[،,.]$/, '')
    const tail = answer.slice(clean.length)
    return {
      before: words.slice(0, i).join(' '),
      after: (tail + ' ' + words.slice(i + 1).join(' ')).trim(),
      answer: clean,
      options: shuffle([clean, ...others]),
      ref: p.ref,
    }
  })
}

interface RawQuestion {
  category: string
  difficulty: 1 | 2 | 3
  type: 'mcq' | 'tf'
  question_ar: string
  options_ar?: string[]
  correct: number
  explanation_ar: string
}
const QUESTIONS = (questionsRaw as unknown as { questions: RawQuestion[] }).questions

function quiz(categories: string[], levels: number[], L = 1, n = 5, exact?: number): QuizItem[] {
  // Each level up moves the questions one step harder, and asks one more.
  const at = [...new Set(levels.map((l) => Math.min(3, l + L - 1)))]
  const count = exact ?? n + (L - 1)
  let pool = QUESTIONS.filter((q) => categories.includes(q.category) && at.includes(q.difficulty))
  if (pool.length < count) pool = QUESTIONS.filter((q) => categories.includes(q.category))
  return pick(pool, count).map((q) => ({
    question: q.question_ar,
    options: q.type === 'tf' ? ['صح', 'خطأ'] : q.options_ar ?? [],
    correct: q.correct,
    explanation: q.explanation_ar,
  }))
}

/** Two makers' questions shuffled together, half from each. */
function mix(n: number, a: (k: number) => QuizItem[], b: (k: number) => QuizItem[]): QuizItem[] {
  const half = Math.ceil(n / 2)
  return shuffle([...a(half), ...b(n - half)])
}

/** Surahs to set in the mushaf's order: five, spread over the whole book. */
function surahOrder(L = 1): OrderSet {
  const ids = pick(Array.from({ length: 114 }, (_, i) => i + 1), 4 + L).sort((a, b) => a - b)
  return { title: 'رتّب السور كما في المصحف', items: ids.map((id) => `سورة ${SURAH_NAMES[id]}`), source: 'ترتيب المصحف' }
}

/** Words that fit the grid: up to seven letters. */
const fits = (w: string) => w.length >= 3 && w.length <= 7

/** n at the first level, one more at each level after. */
const more = (n: number, L: number) => n + (L - 1)

/** Words for the letters game: longer ones as the levels climb, while there are enough. */
function letters(pool: string[], L: number): string[] {
  const n = more(4, L)
  const longer = pool.filter((w) => plain(w).length >= 3 + L)
  return pick(longer.length >= n ? longer : pool, n)
}

// ── the five worlds ───────────────────────────────────────────────────────

const S = (id: string, kind: GameKind, title: string, how: string, build: (L: number, n?: number) => Round): Stage => ({ id, kind, title, how, build })

export const WORLDS: World[] = [
  {
    id: 'quran',
    name: 'عالم القرآن',
    at: { x: 0.3, y: 0.22 },
    stages: [
      S('quran-1', 'scramble', 'الحروف المتناثرة', 'رتّب الحروف لتكوّن اسم السورة', (L) => ({ kind: 'scramble', words: letters(ONE_WORD_SURAHS.filter(fits), L) })),
      S('quran-2', 'fillblank', 'أكمل الآية', 'اختر الكلمة الناقصة من الآية', (L, n) => ({ kind: 'fillblank', items: blanks(AYAT, n ?? more(5, L)) })),
      S('quran-3', 'wordsearch', 'صائد السور', 'ابحث عن أسماء السور في الشبكة', (L) => ({ kind: 'wordsearch', words: pick(ONE_WORD_SURAHS.filter(fits), more(5, L)) })),
      S('quran-4', 'order', 'خريطة السور', 'رتّب السور كما في المصحف', (L) => ({ kind: 'order', sets: [surahOrder(L), surahOrder(L)] })),
      S('quran-5', 'quiz', 'من أي سورة؟', 'اعرف الآية من أنهي سورة', (L, n) => ({ kind: 'quiz', items: whichSurah(n ?? more(5, L)) })),
      S('quran-6', 'quiz', 'أسئلة القرآن', 'أجب عن الأسئلة', (L, n) => ({ kind: 'quiz', items: quiz(['quran'], [1, 2], L, 5, n) })),
      S('quran-7', 'fillblank', 'أكمل الآية ٢', 'اختر الكلمة الناقصة من الآية', (L, n) => ({ kind: 'fillblank', items: blanks(AYAT, n ?? more(6, L)) })),
      S('quran-8', 'quiz', 'التحدي الأخير', 'أسئلة أصعب في القرآن', (L, n) => ({ kind: 'quiz', items: mix(n ?? more(5, L), (k) => whichSurah(k), (k) => quiz(['quran'], [2, 3], L, 5, k)) })),
    ],
  },
  {
    id: 'prophets',
    name: 'عالم الأنبياء',
    at: { x: 0.8, y: 0.24 },
    stages: [
      S('prophets-1', 'scramble', 'الحروف المتناثرة', 'رتّب الحروف لتكوّن اسم النبي', (L) => ({ kind: 'scramble', words: letters(PROPHETS.filter((p) => fits(p) && p !== 'محمد'), L) })),
      S('prophets-2', 'match', 'صاحب القصة', 'صِل كل قصة بالنبي صاحبها', (L) => ({ kind: 'match', pairs: distinctPairs(PROPHET_PAIRS, more(5, L)) })),
      S('prophets-3', 'wordsearch', 'صائد الأنبياء', 'ابحث عن أسماء الأنبياء في الشبكة', (L) => ({ kind: 'wordsearch', words: pick(PROPHETS.filter(fits), more(5, L)) })),
      S('prophets-4', 'order', 'سلسلة الأنبياء', 'رتّب الأنبياء حسب زمانهم', (L) => ({ kind: 'order', sets: pick(PROPHET_ORDERS, 2) })),
      S('prophets-5', 'quiz', 'أسئلة الأنبياء', 'أجب عن الأسئلة', (L, n) => ({ kind: 'quiz', items: quiz(['prophets'], [1, 2], L, 5, n) })),
      S('prophets-6', 'map', 'أين وقعت القصة؟', 'اضغط على المكان الصحيح في الخريطة', (L) => ({ kind: 'map', places: PLACES, stories: pick(PROPHET_STORIES, more(4, L)) })),
      S('prophets-7', 'crossword', 'الكلمات المتقاطعة', 'اضغط على التلميح واكتب الإجابة', (L) => ({ kind: 'crossword', clues: pick(PROPHET_CLUES, more(6, L)) })),
      S('prophets-8', 'quiz', 'التحدي الأخير', 'أسئلة أصعب عن الأنبياء', (L, n) => ({ kind: 'quiz', items: quiz(['prophets'], [2, 3], L, 5, n) })),
    ],
  },
  {
    id: 'seerah',
    name: 'عالم السيرة',
    at: { x: 0.54, y: 0.41 },
    stages: [
      S('seerah-1', 'order', 'محطات السيرة', 'رتّب الأحداث زي ما جت في السيرة', (L) => ({ kind: 'order', sets: [seerahOrder(L)] })),
      S('seerah-2', 'map', 'أين وقعت القصة؟', 'اضغط على المكان الصحيح في الخريطة', (L) => ({ kind: 'map', places: PLACES, stories: pick(SEERAH_STORIES, more(5, L)) })),
      S('seerah-3', 'match', 'صاحب القصة', 'صِل كل وصف بالصحابي صاحبه', (L) => ({ kind: 'match', pairs: distinctPairs(COMPANION_PAIRS, more(5, L)) })),
      S('seerah-4', 'quiz', 'أسئلة السيرة', 'من كتاب السيرة النبوية في التطبيق', (L, n) => ({ kind: 'quiz', items: seerahQuiz(n ?? more(5, L)) })),
      S('seerah-5', 'order', 'بطاقات الهجرة', 'رتّب أحداث الهجرة النبوية', (L) => ({ kind: 'order', sets: [HIJRA_ORDER] })),
      S('seerah-6', 'crossword', 'الكلمات المتقاطعة', 'اضغط على التلميح واكتب الإجابة', (L) => ({ kind: 'crossword', clues: pick(SEERAH_CLUES, more(6, L)) })),
      S('seerah-7', 'fillblank', 'أكمل من السيرة', 'اختر الكلمة الناقصة من كتاب السيرة', (L, n) => ({ kind: 'fillblank', items: blanks(SEERAH_PASSAGES, n ?? more(5, L)) })),
      S('seerah-8', 'quiz', 'التحدي الأخير', 'ترتيب أحداث السيرة', (L, n) => ({ kind: 'quiz', items: seerahQuiz(n ?? more(5, L), true) })),
    ],
  },
  {
    id: 'hadith',
    name: 'عالم الحديث',
    at: { x: 0.28, y: 0.7 },
    stages: [
      S('hadith-1', 'match', 'صاحب الحديث', 'صِل كل حديث من الأربعين براويه', (L) => ({ kind: 'match', pairs: distinctPairs(NAWAWI_PAIRS, more(5, L)) })),
      S('hadith-2', 'fillblank', 'أكمل الحديث', 'اختر الكلمة الناقصة من الأربعين النووية', (L, n) => ({ kind: 'fillblank', items: blanks(NAWAWI_PASSAGES, n ?? more(5, L)) })),
      S('hadith-3', 'wordsearch', 'صائد الكلمات', 'ابحث عن الكلمات في الشبكة', (L) => ({ kind: 'wordsearch', words: pick(HADITH_WORDS.filter(fits), more(5, L)) })),
      S('hadith-4', 'scramble', 'الحروف المتناثرة', 'رتّب الحروف لتكوّن الكلمة', (L) => ({ kind: 'scramble', words: letters(HADITH_WORDS.filter(fits), L) })),
      S('hadith-5', 'crossword', 'الكلمات المتقاطعة', 'اضغط على التلميح واكتب الإجابة', (L) => ({ kind: 'crossword', clues: pick(HADITH_CLUES, more(6, L)) })),
      S('hadith-6', 'quiz', 'راوي الحديث', 'مين روى الحديث ده من الأربعين؟', (L, n) => ({ kind: 'quiz', items: nawawiQuiz(n ?? more(5, L)) })),
      S('hadith-7', 'fillblank', 'أكمل الحديث ٢', 'اختر الكلمة الناقصة من الأربعين النووية', (L, n) => ({ kind: 'fillblank', items: blanks(NAWAWI_PASSAGES, n ?? more(6, L)) })),
      S('hadith-8', 'quiz', 'التحدي الأخير', 'الأربعون النووية: الراوي والرقم', (L, n) => ({ kind: 'quiz', items: nawawiQuiz(n ?? more(5, L), true) })),
    ],
  },
  {
    id: 'worship',
    name: 'عالم العبادات',
    at: { x: 0.8, y: 0.7 },
    stages: [
      S('worship-1', 'order', 'خطوات الوضوء', 'رتّب خطوات الوضوء', (L) => ({ kind: 'order', sets: [WORSHIP_ORDERS[0]] })),
      S('worship-2', 'match', 'أوقات الصلاة', 'صِل كل صلاة بوقتها', (L) => ({ kind: 'match', pairs: PRAYER_TIME_PAIRS })),
      S('worship-3', 'order', 'أركان الإسلام', 'رتّب أركان الإسلام', (L) => ({ kind: 'order', sets: [WORSHIP_ORDERS[1]] })),
      S('worship-4', 'wordsearch', 'صائد العبادات', 'ابحث عن الكلمات في الشبكة', (L) => ({ kind: 'wordsearch', words: pick(WORSHIP_WORDS.filter(fits), more(5, L)) })),
      S('worship-5', 'order', 'أركان الإيمان', 'رتّب أركان الإيمان', (L) => ({ kind: 'order', sets: [WORSHIP_ORDERS[2]] })),
      S('worship-6', 'crossword', 'الكلمات المتقاطعة', 'اضغط على التلميح واكتب الإجابة', (L) => ({ kind: 'crossword', clues: pick(WORSHIP_CLUES, more(6, L)) })),
      S('worship-7', 'match', 'مواقيت العبادات', 'صِل كل عبادة بوقتها', (L) => ({ kind: 'match', pairs: WORSHIP_TIME_PAIRS })),
      S('worship-8', 'quiz', 'التحدي الأخير', 'أسئلة في المعلومات الدينية', (L, n) => ({ kind: 'quiz', items: quiz(['general'], [2, 3], L, 5, n) })),
    ],
  },
]

export function worldOf(id: string): World | undefined {
  return WORLDS.find((w) => w.id === id)
}

export function stageOf(id: string): { world: World; stage: Stage; index: number } | undefined {
  for (const world of WORLDS) {
    const index = world.stages.findIndex((s) => s.id === id)
    if (index >= 0) return { world, stage: world.stages[index], index }
  }
  return undefined
}

/**
 * Stars for a stage, and whether it opens the next one.
 *
 * The games played to the end (letters, grids, order, map, match) always end
 * solved, so they are judged by the slips on the way. The ones answered once
 * each (questions, blanks) pass at three in five.
 */
export function grade(kind: GameKind, o: Outcome, level = 1): { stars: 0 | 1 | 2 | 3; passed: boolean } {
  if (kind === 'quiz' || kind === 'fillblank') {
    const r = o.total ? o.correct / o.total : 0
    if (o.correct < needed(o.total, level)) return { stars: 0, passed: false }
    return { stars: r === 1 ? 3 : r >= 0.8 ? 2 : 1, passed: true }
  }
  // The higher levels allow fewer slips: past them the stage is tried again.
  if (o.mistakes > SLIPS_ALLOWED[level - 1]) return { stars: 0, passed: false }
  return { stars: o.mistakes === 0 ? 3 : o.mistakes <= 2 ? 2 : 1, passed: true }
}

/** Right answers needed to pass: three in five at first, then more. */
export function needed(total: number, level = 1): number {
  return Math.ceil(total * [0.6, 0.7, 0.8][Math.max(0, Math.min(2, level - 1))])
}

/** Slips a played-to-the-end game may have at each level. */
export const SLIPS_ALLOWED = [Infinity, 6, 3]

/** Level names, as the reader sees them. */
export const LEVEL_NAME = ['المستوى الأول', 'المستوى الثاني', 'المستوى الثالث']
export const MAX_LEVEL = 3

/**
 * «باب التجويد»: its own gate on the map, every game made from the tajweed
 * lessons in the app. Not one of the five worlds of the old journey, so it
 * is kept apart from WORLDS and the medals those carry.
 */
export const TAJWEED_STAGES: Stage[] = [
  S('tajweed-1', 'quiz', 'اسم الحكم', 'اقرا تعريف الحكم واختار اسمه', (L, n) => ({ kind: 'quiz', items: tajweedQuiz(n ?? more(5, L), false, 'what') })),
  S('tajweed-2', 'match', 'الحكم وتعريفه', 'صِل كل تعريف بحكمه', (L) => ({ kind: 'match', pairs: distinctPairs(TAJWEED_PAIRS, more(4, L)) })),
  S('tajweed-3', 'quiz', 'من المصحف', 'الكلمة دي فيها حكم إيه؟', (L, n) => ({ kind: 'quiz', items: tajweedQuiz(n ?? more(5, L), false, 'example') })),
  S('tajweed-4', 'wordsearch', 'صائد الأحكام', 'ابحث عن أسماء الأحكام في الشبكة', (L) => ({ kind: 'wordsearch', words: pick(TAJWEED_WORDS.filter(fits), more(5, L)) })),
  S('tajweed-5', 'quiz', 'حروف الأحكام', 'الحرف ده من حروف أنهي حكم؟', (L, n) => ({ kind: 'quiz', items: tajweedQuiz(n ?? more(5, L), false, 'letter') })),
  S('tajweed-6', 'scramble', 'الحروف المتناثرة', 'رتّب الحروف لتكوّن اسم الحكم', (L) => ({ kind: 'scramble', words: letters(TAJWEED_WORDS.filter(fits), L) })),
  S('tajweed-7', 'quiz', 'التجويد كله', 'أسئلة من كل الدروس', (L, n) => ({ kind: 'quiz', items: tajweedQuiz(n ?? more(5, L)) })),
  S('tajweed-8', 'quiz', 'التحدي الأخير', 'أصعب أسئلة التجويد', (L, n) => ({ kind: 'quiz', items: tajweedQuiz(n ?? more(5, L), true) })),
]

/** Kept for the screens that name a question's category. */
export const QUESTION_CATEGORIES = CATEGORIES
