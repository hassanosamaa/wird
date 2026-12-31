// ─────────────────────────────────────────────────────────────────────────────
// A reading text cut into the pages of a book.
//
// Each paragraph is a page of its own. Two things bend that: a crumb — a verse
// of poetry, «قال تعالى:», a stray half line — keeps to the paragraph it
// belongs with, and a paragraph taller than the page runs on to the next one,
// cut at the end of a sentence.
// ─────────────────────────────────────────────────────────────────────────────

import type { ReactNode } from 'react'

/** One paragraph of the book, with what is set above and under it. */
export interface TextBlock {
  text: string
  /** The chapter's title, large over its first page. */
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

/** A page of controls — «خلّصته», the next chapter — rather than text. */
export interface NodeBlock {
  node: ReactNode
}

export type Block = TextBlock | NodeBlock
export const isNode = (b: Block): b is NodeBlock => 'node' in b

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g
/** The text's width in letters: the vowel marks sit over them and take none. */
const letters = (t: string) => t.replace(MARKS, '').length

/* ───────────────────────── paragraphs ───────────────────────── */

/** Shorter than this and a paragraph does not stand on a page alone. */
const CRUMB = 60
/** Crumbs gather up to about this much. */
const GATHERED = 420
const LISTED = /^[–•-]\s+/
const POETRY = /\S\s*\.\.\.\s*\S/
const ENDED = /[.؟?!»"}\])﴾]\s*$/

/** A text's paragraphs, each the text of one page. `title` is dropped where the text opens by repeating it. */
export function paragraphs(text: string, title?: string): string[] {
  const all = text.split(/\n+/).map((p) => p.trim()).filter(Boolean)
  const bare = (t: string) => t.replace(MARKS, '').replace(/[\s.:]+/g, ' ').trim()
  if (title && all.length > 1 && bare(all[0]) === bare(title)) all.shift()

  const out: string[] = []
  // Whether the page being gathered is waiting for what comes after it.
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

/** A text as blocks, `first` set over its first page. */
export function textBlocks(text: string, first: Omit<TextBlock, 'text'> = {}): TextBlock[] {
  return paragraphs(text, first.title).map((p, i) => (i === 0 ? { ...first, text: p } : { text: p }))
}

/* ───────────────────────── pages ───────────────────────── */

/** A block, or a run of its text, set on one page. */
export interface Page {
  block: number
  /** Where in the block's text this page starts. */
  from: number
  text: string
  /** The block's first page carries its title, its last one the source. */
  first: boolean
  last: boolean
}

export interface PageShape {
  /** The room for text on a page. */
  width: number
  height: number
  fontSize: number
  lineHeight: number
}

/** What a page of text measures, by `pageKey`. */
export type Heights = Map<string, number>

export const pageKey = (b: TextBlock, p: Page) =>
  [p.first ? `${b.title ?? ''}|${b.heading ?? ''}|${b.label ?? ''}` : '', p.last ? b.source ?? '' : '', p.text].join('¦')

/** A letter's width against the type size, on the generous side: text that fits by this fits. */
const LETTER = 0.52
/** Under this share of the page by the estimate, a page is not measured. */
const SURE = 0.7

function estimate(b: TextBlock, p: Page, shape: PageShape) {
  const perLine = shape.width / (shape.fontSize * LETTER)
  const lines = (t: string, scale = 1) => Math.ceil((letters(t) * scale) / perLine) * scale
  let n = p.text.split('\n').reduce((sum, l) => sum + lines(l) + 0.3, 0)
  if (p.first) {
    if (b.title) n += lines(b.title, 1.4) + 1
    if (b.heading) n += lines(b.heading) + 0.6
    if (b.label) n += 1
  }
  if (p.last && b.source) n += lines(b.source) + 0.5
  return n * shape.lineHeight
}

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

/** A page's text cut into pages of at most `max` characters, the last never a mere line or two. */
function cut(p: Page, max: number): Page[] {
  const out: Page[] = []
  let from = 0
  while (from < p.text.length) {
    const rest = p.text.length - from
    const room = rest > max && rest < max * 1.35 ? Math.ceil(rest * 0.6) : max
    const len = cutAt(p.text.slice(from), room)
    out.push({ block: p.block, from: p.from + from, text: p.text.slice(from, from + len).trim(), first: false, last: false })
    from += len
  }
  const pages = out.filter((x) => x.text)
  pages[0].first = p.first
  pages[pages.length - 1].last = p.last
  return pages
}

/**
 * The pages known so far. A page near full is measured before it is trusted:
 * `pending` is what still has to be, and `pages` runs up to the first block
 * waiting on it, so reading starts before a long chapter is all laid out.
 */
export function layOut(blocks: Block[], shape: PageShape, heights: Heights, batch = 8) {
  const pages: Page[] = []
  const pending: Page[] = []
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    if (isNode(b)) {
      if (!pending.length) pages.push({ block: i, from: 0, text: '', first: true, last: true })
      continue
    }
    const done: Page[] = []
    let settled = true
    const queue: Page[] = [{ block: i, from: 0, text: b.text, first: true, last: true }]
    while (queue.length) {
      const p = queue.shift()!
      const guess = estimate(b, p, shape)
      if (guess < shape.height * SURE) { done.push(p); continue }
      let h = heights.get(pageKey(b, p))
      // Many pages long by any reckoning: cut by the estimate, then measure the parts.
      if (h == null && guess > shape.height * 2.5) h = guess * 0.8
      if (h == null) { settled = false; pending.push(p); continue }
      if (h <= shape.height || !/\s/.test(p.text)) { done.push(p); continue }
      const parts = cut(p, Math.max(20, Math.floor(p.text.length * (shape.height / h) * 0.95)))
      if (parts.length < 2) { done.push(p); continue }
      queue.unshift(...parts)
    }
    if (settled && !pending.length) pages.push(...done)
    if (pending.length >= batch) break
  }
  return { pages, pending, done: pending.length === 0 }
}
