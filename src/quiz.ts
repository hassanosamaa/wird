import type { QuranJuzAyah } from '@/quranApi'
import { parseTajweed, normaliseRasm, TAJWEED_STYLES, type TajweedRule } from '@/tajweed'

// ─────────────────────────────────────────────────────────────────────────────
// What is being tested, and over what
// ─────────────────────────────────────────────────────────────────────────────

export type QuizScope = 'juz' | 'hizb' | 'rub'

export type QuizMode = 'ayah' | 'words' | 'listen' | 'tajweed' | 'tafsir'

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
  tajweed: {
    title: 'التجويد',
    hint: 'موضع من الآية، وتقول حكمه قبل أن تكشف الإجابة',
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
    })
  }
  return out
}

/**
 * Asks for the rule at one marked place in a verse.
 *
 * Only the rules worth asking about are used. The three greys — a hamza of
 * connection, a sun laam, a letter written and not sounded — are spelling
 * rather than recitation, and a test made of them would be a test of the
 * printed page.
 */
const ASKABLE: TajweedRule[] = ['f', 'a', 'u', 'i', 'c', 'w', 'n', 'p', 'o', 'm', 'g', 'q']

function tajweedQuestions(
  ayahs: QuranJuzAyah[],
  tajweedText: Record<number, string>,
  seed: number
): QuizQuestion[] {
  const pick = rng(seed)
  const out: QuizQuestion[] = []

  for (const ayah of ayahs) {
    const raw = tajweedText[ayah.number]
    if (!raw) continue

    const segs = parseTajweed(raw)
      .map((s) => ({ ...s, text: clipMarks(normaliseRasm(s.text, s.rule)) }))
      .filter((s) => s.text.length > 0)

    const ruled = segs
      .map((s, i) => ({ seg: s, i }))
      .filter((x) => x.seg.rule && ASKABLE.includes(x.seg.rule))
    if (!ruled.length) continue

    const chosen = ruled[Math.floor(pick() * ruled.length)]
    const rule = chosen.seg.rule as TajweedRule
    const style = TAJWEED_STYLES[rule]

    // The verse with the asked-about stretch bracketed, so the reader can see
    // which place is meant without the colour giving the answer away.
    const prompt = segs
      .map((s, i) => (i === chosen.i ? `﴿${s.text}﴾` : s.text))
      .join('')
      .trim()

    out.push({
      key: `t${ayah.number}-${chosen.i}`,
      ayah,
      prompt,
      masked: null,
      answer: style.name,
      note: `${style.hint} — ${place(ayah)}`,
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
  tajweedText: Record<number, string>,
  seed: number,
  limit = 30
): QuizQuestion[] {
  const all =
    mode === 'ayah' ? ayahQuestions(ayahs, seed)
      : mode === 'words' ? wordQuestions(ayahs, seed)
        : mode === 'listen' ? listenQuestions(ayahs, seed)
        : mode === 'tajweed' ? tajweedQuestions(ayahs, tajweedText, seed)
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
