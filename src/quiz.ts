import {
  getJuzAyahs, getQuranSurah, stripLeadingBismillah, juzOfQuarter,
  type QuranJuzAyah,
} from '@/quranApi'
import { SURAH_NAMES } from '@/api'
import QUARTER_STARTS from '@/data/quarterStarts.json'

// ─────────────────────────────────────────────────────────────────────────────
// What is being tested, and over what
// ─────────────────────────────────────────────────────────────────────────────

export type QuizScope = 'juz' | 'hizb' | 'rub'

export type QuizMode = 'ayah' | 'words' | 'listen' | 'tafsir'

export const MODE_LABEL: Record<QuizMode, { title: string; hint: string }> = {
  ayah: {
    title: 'آيات مخفية',
    hint: 'تُعرض الآية قبلها، وتقول أنت التي تليها ثم تكشفها',
  },
  words: {
    title: 'أكمل الكلمات',
    hint: 'تُحذف كلمات من الآية وتضعها من حفظك',
  },
  listen: {
    title: 'اقرأ واسمع',
    hint: 'الآية أمامك — اقرأها، ثم اسمعها مجوَّدة بصوت الحصري وقارن',
  },
  tafsir: {
    title: 'التفسير',
    hint: 'آية، وتذكر معناها ثم تقارنه بالتفسير',
  },
}

export const SCOPE_LABEL: Record<QuizScope, string> = {
  juz: 'جزء',
  hizb: 'حزب',
  rub: 'ربع',
}

// ─────────────────────────────────────────────────────────────────────────────
// Questions
// ─────────────────────────────────────────────────────────────────────────────

export interface QuizQuestion {
  /** Stable across shuffles, so React keeps its place. */
  key: string
  ayah: QuranJuzAyah
  /** Shown before the reader answers. */
  prompt: string
  /** The verse as it is set while hidden; null when the verse itself is shown. */
  masked: string | null
  /** Revealed on demand. Loaded lazily for tafsir, which needs the network. */
  answer: string | null
  /** A line under the answer — the rule's description, the reference. */
  note: string | null
  /** For the words test: the verse's words and which of them are blanked. */
  words?: string[]
  hidden?: number[]
}

/** Mulberry32: a small seeded generator, so a test can be repeated exactly. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Round marks read as blobs at body size; the page drops them and so does this. */
const ROUND_MARKS = /[۞۟۠۬]/gu
/** For a whole verse, where the ends can be tidied. */
const clean = (s: string) => s.replace(ROUND_MARKS, '').trim()

/**
 * For one run of a verse, where they cannot.
 *
 * The runs are joined back together afterwards, and a space at the edge of
 * one is the space between two words — trimming it runs the words together.
 */
const clipMarks = (s: string) => s.replace(ROUND_MARKS, '')

const arabicNum = (n: number) =>
  String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

const place = (a: QuranJuzAyah) => `${a.surahName} · ${arabicNum(a.numberInSurah)}`

/**
 * Hides whole verses, each shown with the one before it as the cue.
 *
 * The first verse of the range has nothing before it in the set, so it is the
 * cue for the second rather than a question of its own.
 */
function ayahQuestions(ayahs: QuranJuzAyah[], seed: number): QuizQuestion[] {
  const pick = rng(seed)
  const out: QuizQuestion[] = []

  for (let i = 1; i < ayahs.length; i++) {
    // Roughly half the verses, so the passage still reads as a passage.
    if (pick() > 0.5) continue
    const prev = ayahs[i - 1]
    const ayah = ayahs[i]
    out.push({
      key: `a${ayah.number}`,
      ayah,
      prompt: clean(prev.text),
      masked: null,
      answer: clean(ayah.text),
      note: `ما الآية التي تلي هذه؟ — ${place(ayah)}`,
    })
  }
  return out
}

/**
 * Blanks words out of a verse.
 *
 * Short verses lose one word and long ones lose more, but never the first:
 * with nothing to start from the question stops being recall and becomes a
 * guess at which verse is meant.
 */
function wordQuestions(ayahs: QuranJuzAyah[], seed: number): QuizQuestion[] {
  const pick = rng(seed)
  const out: QuizQuestion[] = []

  for (const ayah of ayahs) {
    const words = clean(ayah.text).split(/\s+/).filter(Boolean)
    if (words.length < 4) continue

    const holes = Math.max(1, Math.round(words.length / 5))
    const taken = new Set<number>()
    let guard = 0
    while (taken.size < holes && guard++ < 50) {
      const at = 1 + Math.floor(pick() * (words.length - 1))
      taken.add(at)
    }

    out.push({
      key: `w${ayah.number}`,
      ayah,
      prompt: words.map((w, i) => (taken.has(i) ? '…'.repeat(Math.min(4, w.length)) : w)).join(' '),
      masked: null,
      answer: words.join(' '),
      note: place(ayah),
      words,
      hidden: [...taken].sort((x, y) => x - y),
    })
  }
  return out
}


/**
 * A verse to read, and to hear read.
 *
 * The verse is in front of the reader the whole time: this is not a test of
 * recall but of how it is said. They read it aloud, then play it and hear
 * where their own reading differs.
 */
function listenQuestions(ayahs: QuranJuzAyah[], seed: number): QuizQuestion[] {
  const pick = rng(seed)
  return ayahs
    .filter(() => pick() > 0.5)
    .map((ayah) => ({
      key: `l${ayah.number}`,
      ayah,
      prompt: clean(ayah.text),
      masked: null,
      // Nothing to uncover: the verse is the question.
      answer: null,
      note: place(ayah),
    }))
}

/** A verse to explain; the tafsir itself is fetched when the answer is asked for. */
function tafsirQuestions(ayahs: QuranJuzAyah[], seed: number): QuizQuestion[] {
  const pick = rng(seed)
  return ayahs
    .filter(() => pick() > 0.6)
    .map((ayah) => ({
      key: `f${ayah.number}`,
      ayah,
      prompt: clean(ayah.text),
      masked: null,
      answer: null,
      note: place(ayah),
    }))
}

/**
 * Builds the questions for a run.
 *
 * Capped at thirty: a juz is a couple of hundred verses and a test that long
 * is one nobody finishes.
 */
export function buildQuiz(
  mode: QuizMode,
  ayahs: QuranJuzAyah[],
  seed: number,
  limit = 30
): QuizQuestion[] {
  const all =
    mode === 'ayah' ? ayahQuestions(ayahs, seed)
      : mode === 'words' ? wordQuestions(ayahs, seed)
        : mode === 'listen' ? listenQuestions(ayahs, seed)
          : tafsirQuestions(ayahs, seed)

  if (all.length <= limit) return all

  // Spread the cap across the range rather than taking the opening verses, so
  // the whole of what was chosen gets tested.
  const step = all.length / limit
  return Array.from({ length: limit }, (_, i) => all[Math.floor(i * step)])
}

// ─────────────────────────────────────────────────────────────────────────────
// The passage
// ─────────────────────────────────────────────────────────────────────────────

/** A verse as it is laid on the page, with the parts to recall marked. */
export interface PassagePart {
  ayah: QuranJuzAyah
  /** The verse split on whitespace, round marks already dropped. */
  words: string[]
  /** Indices into `words` that are covered; every index when the whole
   *  verse is. Empty when the verse is there to be read. */
  hidden: number[]
  /** Covering a whole verse reveals in one tap; words reveal one by one. */
  reveal: 'ayah' | 'word'
}

/**
 * The range as a continuous page with gaps in it.
 *
 * The same two tests as the cards, laid out as the mushaf lays them instead
 * of one at a time: what is around a verse is most of what brings it back,
 * and a card shows a verse with its surroundings taken away. Here the gap
 * sits in the passage and the reader fills it in place.
 */
export function buildPassage(
  mode: 'ayah' | 'words',
  ayahs: QuranJuzAyah[],
  seed: number
): PassagePart[] {
  const pick = rng(seed)

  return ayahs.map((ayah, i) => {
    const words = clean(ayah.text).split(/\s+/).filter(Boolean)

    if (mode === 'ayah') {
      // The opening verse is left standing: with nothing before it on the
      // page there is no run to recall it from.
      const covered = i > 0 && pick() > 0.5
      return {
        ayah,
        words,
        hidden: covered ? words.map((_, w) => w) : [],
        reveal: 'ayah' as const,
      }
    }

    if (words.length < 4) return { ayah, words, hidden: [], reveal: 'word' as const }

    const holes = Math.max(1, Math.round(words.length / 5))
    const taken = new Set<number>()
    let guard = 0
    while (taken.size < holes && guard++ < 50) {
      // Never the first word: it is what tells the reader which verse this is.
      taken.add(1 + Math.floor(pick() * (words.length - 1)))
    }
    return { ayah, words, hidden: [...taken], reveal: 'word' as const }
  })
}

/** The ayahs of a hizb or a quarter, read out of the juz that holds them. */
export function narrow(
  ayahs: QuranJuzAyah[],
  scope: QuizScope,
  hizb: number,
  rub: number
): QuranJuzAyah[] {
  if (scope === 'juz') return ayahs
  if (scope === 'hizb') {
    const from = (hizb - 1) * 4 + 1
    return ayahs.filter((a) => a.hizbQuarter >= from && a.hizbQuarter <= from + 3)
  }
  const quarter = (hizb - 1) * 4 + rub
  return ayahs.filter((a) => a.hizbQuarter === quarter)
}

// ─────────────────────────────────────────────────────────────────────────────
// Ranges, worked out from the bundled quarter boundaries
// ─────────────────────────────────────────────────────────────────────────────

/** [surah, ayah] where each of the 240 quarters begins. */
const QS = QUARTER_STARTS as [number, number][]
type Pos = [number, number]
const before = (a: Pos, b: Pos) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])

/** The first and last quarter (1-240, inclusive) of what was chosen. */
export function quarterSpan(scope: QuizScope, juz: number, hizb: number, rub: number): [number, number] {
  if (scope === 'juz') return [(juz - 1) * 8 + 1, juz * 8]
  if (scope === 'hizb') return [(hizb - 1) * 4 + 1, hizb * 4]
  const q = (hizb - 1) * 4 + rub
  return [q, q]
}

/** The quarters a surah has verses in — known with no network at all. */
export function quartersOfSurah(surahId: number): number[] {
  const out: number[] = []
  for (let q = 1; q <= QS.length; q++) {
    const start = QS[q - 1]
    const next = QS[q] as Pos | undefined
    if (start[0] > surahId) break
    if (!next || before([surahId, 1], next)) out.push(q)
  }
  return out
}

/**
 * Every verse of a juz, hizb or quarter, in order.
 *
 * The juz is asked for first (one request, or the full download). When that
 * fails — no connection and never fetched — the range is put together from
 * its surahs instead, which the mushaf caches as it is read. `partial` says
 * some of those surahs could not be had, so only part of the range is there.
 */
export async function loadRange(
  scope: QuizScope, juz: number, hizb: number, rub: number,
): Promise<{ ayahs: QuranJuzAyah[]; partial: boolean }> {
  const [from, to] = quarterSpan(scope, juz, hizb, rub)
  const start = QS[from - 1]
  const end = QS[to] as Pos | undefined
  const inRange = (a: QuranJuzAyah) => {
    const p: Pos = [a.surahNumber, a.numberInSurah]
    return !before(p, start) && (!end || before(p, end))
  }
  // The juz edition glues the Bismillah onto each surah's first verse.
  const tidy = (a: QuranJuzAyah): QuranJuzAyah =>
    a.numberInSurah === 1 && a.surahNumber !== 1 && a.surahNumber !== 9
      ? { ...a, text: stripLeadingBismillah(a.text) }
      : a

  try {
    const all = await getJuzAyahs(juzOfQuarter(from))
    const got = all.filter(inRange).map(tidy)
    if (got.length) return { ayahs: got, partial: false }
  } catch { /* try the surahs below */ }

  const last = end ? (end[1] === 1 ? end[0] - 1 : end[0]) : 114
  const ids: number[] = []
  for (let id = start[0]; id <= last; id++) ids.push(id)

  const results = await Promise.allSettled(ids.map((id) => getQuranSurah(id)))
  const ayahs: QuranJuzAyah[] = []
  let partial = false
  results.forEach((r, i) => {
    if (r.status !== 'fulfilled') { partial = true; return }
    const id = ids[i]
    for (const a of r.value.ayahs) {
      const item: QuranJuzAyah = { ...a, surahNumber: id, surahName: SURAH_NAMES[id] ?? '' }
      if (inRange(item)) ayahs.push(tidy(item))
    }
  })
  if (!ayahs.length) throw new Error('offline')
  return { ayahs, partial }
}
