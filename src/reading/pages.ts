// ─────────────────────────────────────────────────────────────────────────────
// A reading text set on the pages of a book.
//
// Paragraphs follow one another down the page, well apart, until it is full.
// A crumb — a verse of poetry, «قال تعالى:», a stray half line — keeps close
// to the paragraph it belongs with, and a paragraph too tall for what is left
// of the page runs on to the next one, cut at the end of a sentence.
// ─────────────────────────────────────────────────────────────────────────────

import type { ReactNode } from 'react'

/** One paragraph of the book, with what is set above and under it. */
export interface TextBlock {
  text: string
  /** The chapter's title, large at the head of a new page. */
  title?: string
  /** A lesson's heading. */
  heading?: string
  /** A small label — «ببساطة», «من القرآن». */
  label?: string
  /** Where it is from, small under it. */
  source?: string
  /** What a tap on `source` opens. */
  onSource?: () => void
}

/** Controls — «خلّصته», the next chapter — rather than text: a page of their own. */
export interface NodeBlock {
  node: ReactNode
  /** Their height, where they may close the last page of text if it has that much left. */
  height?: number
}

export type Block = TextBlock | NodeBlock
export const isNode = (b: Block): b is NodeBlock => 'node' in b

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
/** The text's width in letters: the vowel marks sit over them and take none. */
const letters = (t: string) => t.replace(MARKS, '').length

/* ───────────────────────── paragraphs ───────────────────────── */

/** Shorter than this and a paragraph does not stand alone. */
const CRUMB = 60
/** Crumbs gather up to about this much. */
const GATHERED = 420
const LISTED = /^[–•-]\s+/
const POETRY = /\S\s*\.\.\.\s*\S/
const ENDED = /[.؟?!»"}\])﴾]\s*$/

/** A text's paragraphs, the crumbs gathered in. `title` is dropped where the text opens by repeating it. */
export function paragraphs(text: string, title?: string): string[] {
  const all = text.split(/\n+/).map((p) => p.trim()).filter(Boolean)
  const bare = (t: string) => t.replace(MARKS, '').replace(/[\s.:]+/g, ' ').trim()
  if (title && all.length > 1 && bare(all[0]) === bare(title)) all.shift()

  const out: string[] = []
  // Whether the paragraph being gathered is waiting for what comes after it.
  let open = false
  let was = ''
  for (const p of all) {
    const size = letters(p)
    const poetry = POETRY.test(p) && size < CRUMB * 2
    const last = out[out.length - 1]
    const together =
      last != null &&
      (open ||
        (LISTED.test(p) && LISTED.test(was)) ||
        (poetry && POETRY.test(was) && letters(was) < CRUMB * 2) ||
        // A finished crumb closes the paragraph before it; an unfinished one opens the next.
        (size < CRUMB && ENDED.test(p) && !LISTED.test(p)))
    if (together && letters(last) + (open ? 0 : size) < GATHERED) out[out.length - 1] = `${last}\n${p}`
    else out.push(p)
    open = /:\s*$/.test(p) ? size < CRUMB * 2 : size < CRUMB * 1.5 && !ENDED.test(p) && !poetry && !LISTED.test(p)
    was = p
  }
  return out
}

/** A text as blocks, `first` set over its first paragraph. */
export function textBlocks(text: string, first: Omit<TextBlock, 'text'> = {}): TextBlock[] {
  return paragraphs(text, first.title).map((p, i) => (i === 0 ? { ...first, text: p } : { text: p }))
}

/* ───────────────────────── pages ───────────────────────── */

/** A block, or a run of its text, as it is set on a page. */
export interface Piece {
  block: number
  /** Where in the block's text it starts and ends. */
  from: number
  to: number
  text: string
  /** The block's first piece carries its title, its last one the source. */
  first: boolean
  last: boolean
}

/** A page: the pieces down it, or a lone empty one for a page of controls. */
export type Page = Piece[]

export interface PageShape {
  /** The room for text on a page. */
  width: number
  height: number
  fontSize: number
  lineHeight: number
  /** Between one paragraph and the next. */
  gap: number
}

/** What a piece of text measures, by `pieceKey`. */
export type Heights = Map<string, number>

export const pieceKey = (b: TextBlock, p: Piece) =>
  [p.first ? `${b.title ?? ''}|${b.heading ?? ''}|${b.label ?? ''}` : '', p.last ? b.source ?? '' : '', p.text].join('¦')

/** A letter's width against the type size, roughly. */
const LETTER = 0.42
/** Taller than this many pages by the estimate, a text is cut before it is measured. */
const TALL = 2.5
/** Less of the page than this left, and a paragraph that does not fit starts the next one. */
const WORTH = 0.35
/** A paragraph up to this share of a page is never cut in two. */
const WHOLE = 0.5

/** The nearest good place to end a page at or before `max`: a paragraph's end, a sentence's, a comma, a word. */
function cutAt(text: string, max: number): number {
  if (max >= text.length) return text.length
  const floor = Math.floor(max * 0.65)
  for (const end of [/\n/g, /[.؟?!][»"\])}]*\s/g, /[،؛:,»﴾]\s/g]) {
    let at = -1
    for (const m of text.slice(floor, max).matchAll(end)) at = floor + m.index + m[0].length
    if (at > 0) return at
  }
  const space = text.lastIndexOf(' ', max - 1)
  return space > 0 ? space + 1 : text.length
}

interface Run { piece: Piece; key: string; size: number }
/**
 * What was worked out for a block, kept while it lives: a long chapter is laid
 * out again each time a little more of it is measured.
 */
const known = new WeakMap<TextBlock, { runs: Map<string, Run>; cuts: Map<string, number> }>()

function memoOf(b: TextBlock) {
  let m = known.get(b)
  if (!m) known.set(b, (m = { runs: new Map(), cuts: new Map() }))
  return m
}

function runOf(b: TextBlock, block: number, from: number, to: number): Run {
  const { runs } = memoOf(b)
  const id = `${block}:${from}:${to}`
  let run = runs.get(id)
  if (!run) {
    const text = b.text.slice(from, to).trim()
    const piece = { block, from, to, text, first: from === 0, last: to === b.text.length }
    runs.set(id, (run = { piece, key: pieceKey(b, piece), size: letters(text) }))
  }
  return run
}

/** The length of the run from `from` that ends well within `max`. */
function cutOf(b: TextBlock, from: number, to: number, max: number): number {
  const { cuts } = memoOf(b)
  const id = `${from}:${to}:${max}`
  let cut = cuts.get(id)
  if (cut == null) cuts.set(id, (cut = cutAt(b.text.slice(from, to), max)))
  return cut
}

/**
 * The pages known so far. Every piece is measured before it is placed:
 * `pending` is what still has to be, and `pages` runs up to there, so reading
 * starts before a long chapter is all laid out.
 */
export function layOut(blocks: Block[], shape: PageShape, heights: Heights, batch = 16) {
  const pages: Page[] = []
  const pending: Piece[] = []
  let page: Page = []
  let used = 0
  const close = () => {
    if (page.length) pages.push(page)
    page = []
    used = 0
  }

  for (let i = 0; i < blocks.length && pending.length < batch; i++) {
    const b = blocks[i]
    if (isNode(b)) {
      if (pending.length) continue
      if (!page.length || b.height == null || used + shape.gap + b.height > shape.height) close()
      page.push({ block: i, from: 0, to: 0, text: '', first: true, last: true })
      close()
      continue
    }
    if (!pending.length && b.title) close()

    const end = b.text.length
    let from = 0
    /** Where the piece being tried ends, when it is the head of a longer run. */
    let to = end
    while (from < end) {
      const { piece: p, key, size } = runOf(b, i, from, to)
      let h = heights.get(key)
      const guess = Math.ceil((size * shape.fontSize * LETTER) / shape.width) * shape.lineHeight
      const exact = h != null || guess < shape.height * TALL
      if (h == null) {
        if (exact) { pending.push(p); break }
        h = guess
      }
      // Something before it is still unmeasured: only measuring ahead now.
      if (pending.length) break

      const room = shape.height - used - (page.length ? shape.gap : 0)
      if (exact && h <= room) {
        used = shape.height - room + h
        page.push(p)
        // The rest of a cut paragraph is the next page's.
        if (to < end) close()
        from = to
        to = end
        continue
      }
      const whole = to === end
      if (whole && page.length && (room < shape.height * WORTH || (exact && h <= shape.height * WHOLE))) {
        close()
        continue
      }
      const length = to - from
      let max = Math.floor(length * (room / h) * 0.95)
      // Not down to a last line or two left for the page after.
      if (whole && length - max < max * 0.3) max = Math.floor(max * 0.75)
      const cut = max > 0 ? cutOf(b, from, to, max) : length
      if (cut < length && b.text.slice(from, from + cut).trim()) {
        to = from + cut
      } else if (page.length) {
        close()
        to = end
      } else {
        // One unbroken word, taller than the page: set as it is.
        page.push(p)
        close()
        from = to
        to = end
      }
    }
  }
  if (!pending.length) close()
  return { pages, pending, done: pending.length === 0 }
}
