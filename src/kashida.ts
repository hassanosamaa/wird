/**
 * Kashida: filling a mushaf line by drawing its words out, the way a printed
 * mushaf does, instead of leaving a gap at the line's end.
 *
 * Android's own justification widens the spaces, and on the reader's page it
 * got the line wrong — it drew the last word outside the box, and a word went
 * missing from the Quran. So the page is set flush to the start, measured,
 * and each line short of the box has tatweels (U+0640) put between joined
 * letters of its words until it nearly fills. A tatweel only lengthens the
 * join between two letters already joined: no letter changes, none is added
 * or lost, and the words read exactly as before.
 *
 * What is drawn is checked afterwards: if any line broke differently or ran
 * past the box, the page goes back to flush (see the reader's MushafPage).
 */

export const TATWEEL = '\u0640'

/** Letters that join the letter after them. */
const DUAL = new Set('بتثجحخسشصضطظعغفقكلمنهيىئٮڡٯ')
/** Letters that can be joined to from before. */
const JOINABLE = new Set('بتثجحخسشصضطظعغفقكلمنهيىئٮڡٯاأإآٱدذرزوؤة')
const ALEFS = new Set('اأإآٱ')
/** Harakat and the Uthmani small signs, which sit on the letter before. */
const MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/

/** Where in `text` a tatweel may go: before the index given. */
export function kashidaPoints(text: string): number[] {
  const out: number[] = []
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (!DUAL.has(c)) continue
    let j = i + 1
    while (j < text.length && MARK.test(text[j])) j++
    if (j >= text.length) break
    const next = text[j]
    if (!JOINABLE.has(next)) continue
    // Lam before alef is one ligature; pulling it apart reads wrong.
    if (c === 'ل' && ALEFS.has(next)) continue
    // The Name «الله» is written as one shape and never drawn out.
    if (c === 'ل' && (next === 'ل' || next === 'ه')) continue
    out.push(j)
  }
  return out
}

export interface KashidaLine {
  /** Where the line starts and ends in the page's flat text. */
  start: number
  end: number
  /** How much room is left at its end, in points. */
  gap: number
}

/** The most tatweels one join is drawn out by: the line's last word, the others. */
const LAST_WORD_MAX = 8
const WORD_MAX = 4

/**
 * How many tatweels go where, for a page measured flush.
 *
 * `points` are the flat-text offsets a tatweel may go before (only inside the
 * Quran's own words — never in a verse number). One point per word, its last;
 * the line's last word drawn out first, then the longest of the rest, each
 * within a cap so no word is pulled out of shape.
 */
export function planKashida(
  flat: string,
  lines: KashidaLine[],
  points: number[],
  tatweelWidth: number,
  fill: number,
): Map<number, number> {
  const plan = new Map<number, number>()
  if (tatweelWidth <= 0) return plan
  const sorted = [...points].sort((a, b) => a - b)
  let p = 0
  // Every line but the last: the page's last line is a paragraph's end, short on purpose.
  for (let li = 0; li < lines.length - 1; li++) {
    const line = lines[li]
    const words: { at: number; len: number }[] = []
    while (p < sorted.length && sorted[p] < line.start) p++
    let lastWordEnd = -1
    for (let q = p; q < sorted.length && sorted[q] < line.end; q++) {
      const at = sorted[q]
      // The word this point is in: up to the next space.
      let we = at
      while (we < flat.length && flat[we] !== ' ') we++
      let ws = at
      while (ws > 0 && flat[ws - 1] !== ' ') ws--
      if (we > line.end) continue
      if (words.length && lastWordEnd === we) words[words.length - 1].at = at
      else words.push({ at, len: we - ws })
      lastWordEnd = we
    }
    if (!words.length) continue
    let count = Math.floor((line.gap * fill) / tatweelWidth)
    if (count <= 0) continue
    // The line's last word is drawn out first and furthest, the way a
    // printed mushaf closes a short line; what is left goes to the longest
    // of the rest, a few at a time.
    const last = words[words.length - 1]
    const rest = words.slice(0, -1).sort((a, b) => b.len - a.len)
    const cap = (w: { at: number }) => (w === last ? LAST_WORD_MAX : WORD_MAX)
    count = Math.min(count, LAST_WORD_MAX + rest.length * WORD_MAX)
    const order = [last, ...rest]
    while (count > 0) {
      let gave = false
      for (const w of order) {
        if (count <= 0) break
        const have = plan.get(w.at) ?? 0
        // The last word takes two to everyone else's one, up to its cap.
        const want = w === last ? 2 : 1
        const take = Math.min(want, cap(w) - have, count)
        if (take <= 0) continue
        plan.set(w.at, have + take)
        count -= take
        gave = true
      }
      if (!gave) break
    }
  }
  return plan
}

/** `text`, with the planned tatweels for flat offsets [base, base+len) put in. */
export function stretchText(text: string, base: number, plan: ReadonlyMap<number, number> | null | undefined): string {
  if (!plan || !plan.size) return text
  let out = ''
  let from = 0
  for (let i = 1; i < text.length; i++) {
    const n = plan.get(base + i)
    if (!n) continue
    out += text.slice(from, i) + TATWEEL.repeat(n)
    from = i
  }
  return from === 0 ? text : out + text.slice(from)
}
