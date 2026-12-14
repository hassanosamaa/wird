/**
 * What the reader recited, held against the mushaf, word by word.
 *
 * The recognizer writes in the ordinary spelling with full vowels
 * («الصَّلَاةَ»), the mushaf in the Uthmani rasm («ٱلصَّلَوٰةَ»). So the two are
 * not compared letter for letter: each word is cut down to a skeleton — no
 * vowels, no hamza seats, no alif at all, the letters that differ only in
 * spelling made one — and two skeletons close enough count as the same word.
 *
 * Then the words are lined up (an edit distance over words), so a skipped
 * word, an added one and a wrong one are each told apart. The reader may stop
 * anywhere: what comes after the last word they reached is "not yet", never a
 * mistake.
 *
 * Only the words are judged. The vowels and tajweed are beyond what the
 * recognizer can be trusted with, and a wrong "you erred" on the Quran is
 * worse than silence.
 */

export type WordVerdict =
  /** Said as written. */
  | { kind: 'ok' }
  /** Something else said in its place: what was heard. */
  | { kind: 'wrong'; heard: string }
  /** Skipped. */
  | { kind: 'missed' }
  /** After the last word the reader reached: not judged. */
  | { kind: 'pending' }

export interface ExpectedWord {
  /** The word as the mushaf writes it. */
  text: string
  /** Which ayah it is in (its number in the surah). */
  ayah: number
}

export interface CheckResult {
  verdicts: WordVerdict[]
  /** Words said that the mushaf does not have there, and the index of the word they come before. */
  extras: { heard: string; before: number }[]
  /** How many expected words the reader reached. */
  reached: number
  /** Of those reached, how many were said right. */
  correct: number
}

/** Vowels, Quranic annotation marks, tatweel. */
const MARKS = /[ؐ-ًؚ-ٟۖ-ۭـ]/g

/**
 * A word cut down to what the two spellings share.
 *
 * The rasm's own habits are undone first, each one exactly, so that no
 * looseness is needed afterwards — a looser match would also pass «رزقناكم»
 * for «رزقناهم»:
 *   وٰ  a waw written for an alif: الصلوٰة، الزكوٰة، الحيوٰة
 *   ۧ   a small ya the ordinary spelling writes in full: إبرٰهـۧم، النبيـۧن
 *   صۜ  a sad read as sin: يبصۜط، بصۜطة
 * Then the alif goes altogether (الرحمٰن / الرحمن, السمٰوٰت / السماوات) and the
 * hamza with every seat it sits on (يسـَٔلون / يسألون، رءوف / رؤوف).
 */
export function skeleton(word: string): string {
  return word
    .replace(/وٰ/g, 'ا')
    // يُحْىِۦ، يُحْىِ: one ya in the rasm, two in the ordinary spelling (يحيي).
    .replace(/ىِۦ$/, 'يي')
    .replace(/^يُحْىِ$/, 'يحيي')
    // ىٰ inside a word is an alif: أدرىٰك، التورىٰة، هدىٰهم (at the end it stays: هدىٰ / هدًى).
    .replace(/ىٰ(?=[^\s]*[ء-ي])/g, 'ا')
    // The small waw and ya inside a word are letters the ordinary spelling
    // writes out (داوۥد، يحىۦ، إبرٰهۦم، النبيۦن); at its end they only lengthen
    // a vowel (لهُۥ، بإذنهۦ) and are not written.
    .replace(/ۥ(?=[^\s]*[ء-ي])/g, 'و')
    .replace(/ۦ(?=[^\s]*[ء-ي])/g, 'ي')
    .replace(/ۧ/g, 'ي')
    // A ya under the small round zero is written and not read: ملإي۟ه، أفإي۟ن.
    .replace(/ي۟/g, '')
    .replace(/صۜ/g, 'س')
    // The dagger alif (ٰ) and alif wasla (ٱ) are alifs, and alifs are dropped below.
    .replace(/[ٰٱ]/g, 'ا')
    .replace(MARKS, '')
    .replace(/[أإآا]/g, '')
    .replace(/[ءئؤ]/g, '')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^ء-ي]/g, '')
}

/**
 * «ٱلَّيْل»: the rasm writes one lam where the ordinary spelling writes two
 * (الليل، اللاتي). Only where the mushaf itself has «ٱلَّ», so «له» still
 * does not pass for «لله».
 */
function doubledLam(written: string, a: string, b: string): boolean {
  if (!written.includes('ٱلّ') && !written.includes('ٱلَّ')) return false
  const i = b.indexOf('لل')
  return i >= 0 && b.slice(0, i) + b.slice(i + 1) === a
}

/** Whether a heard word is the written one: the same skeleton, nothing looser. */
export function sameWord(written: string, heard: string): boolean {
  const a = skeleton(written)
  const b = skeleton(heard)
  if (a === b) return true
  if (!a || !b) return false
  return doubledLam(written, a, b)
}

/** The words of a stretch of text, without the verse-end marks. */
export function wordsOf(text: string): string[] {
  return text
    .replace(/[۝﴾﴿٠-٩0-9۞۩]/g, ' ')
    .split(/\s+/)
    .filter((w) => skeleton(w).length > 0)
}

/**
 * The heard words, with the vocative joined to what it calls as the mushaf
 * joins it: «يا أيها» is one word there (يَٰٓأَيُّهَا), as are «يا قوم»,
 * «ويا قوم» and «ها أنتم».
 */
function heardWordsOf(text: string): string[] {
  const words = wordsOf(text)
  const out: string[] = []
  for (let i = 0; i < words.length; i++) {
    if (/^[وف]?[يه]ا$/.test(words[i].replace(MARKS, '')) && i + 1 < words.length) {
      out.push(words[i] + words[i + 1])
      i++
    } else {
      out.push(words[i])
    }
  }
  return out
}

/**
 * Lines up what was heard against what is written.
 *
 * A word-level edit distance where the written text may end early (the
 * reader stopped there) at no cost. Ties are broken toward a match, then a
 * wrong word, so one wrong word reads as wrong rather than as one skipped and
 * one added.
 */
export function checkRecitation(expected: ExpectedWord[], heardText: string): CheckResult {
  const heard = heardWordsOf(heardText)
  const n = heard.length
  const m = expected.length
  const same: boolean[][] = heard.map((h) => expected.map((e) => sameWord(e.text, h)))

  // cost[i][j]: the best lining-up of the first i heard words with the first j written.
  const cost: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  const step: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  const DIAG = 1, UP = 2, LEFT = 3 // UP: an added word; LEFT: a skipped one
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      if (i === 0 && j === 0) continue
      let best = Infinity
      let how = 0
      if (i > 0 && j > 0) {
        const c = cost[i - 1][j - 1] + (same[i - 1][j - 1] ? 0 : 1)
        if (c < best) { best = c; how = DIAG }
      }
      if (i > 0) {
        const c = cost[i - 1][j] + 1
        if (c < best) { best = c; how = UP }
      }
      if (j > 0) {
        const c = cost[i][j - 1] + 1
        if (c < best) { best = c; how = LEFT }
      }
      cost[i][j] = best
      step[i][j] = how
    }
  }

  // Where the reader stopped: the cheapest end, the furthest along on a tie.
  let end = 0
  for (let j = 0; j <= m; j++) if (cost[n][j] <= cost[n][end]) end = j

  const verdicts: WordVerdict[] = expected.map(() => ({ kind: 'pending' }))
  const extras: { heard: string; before: number }[] = []
  let i = n
  let j = end
  while (i > 0 || j > 0) {
    const how = step[i][j]
    if (how === DIAG) {
      verdicts[j - 1] = same[i - 1][j - 1] ? { kind: 'ok' } : { kind: 'wrong', heard: heard[i - 1] }
      i--; j--
    } else if (how === UP) {
      extras.unshift({ heard: heard[i - 1], before: j })
      i--
    } else {
      verdicts[j - 1] = { kind: 'missed' }
      j--
    }
  }

  // A word skipped at the very end is where the reader stopped, not a mistake.
  let reached = end
  while (reached > 0 && verdicts[reached - 1].kind === 'missed') {
    verdicts[reached - 1] = { kind: 'pending' }
    reached--
  }
  const correct = verdicts.slice(0, reached).filter((v) => v.kind === 'ok').length
  return { verdicts, extras: extras.filter((x) => x.before <= reached), reached, correct }
}
