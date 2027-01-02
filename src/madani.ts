// ─────────────────────────────────────────────────────────────────────────────
// The Madani mushaf: 604 pages of fifteen lines, each line holding exactly the
// words the King Fahd Complex's print puts on it. Built and checked by
// scripts/build-madani.py.
// ─────────────────────────────────────────────────────────────────────────────

import COUNTS from '@/data/ayahCounts.json'
import JUZ_STARTS from '@/data/juzStarts.json'
import { indexOf, type AyahPos } from '@/wird'

const JUZ = JUZ_STARTS as AyahPos[]

export const MADANI_PAGES = 604

/**
 * The same mushaf, printed twice: in one ink, and with its tajweed in colour.
 * The coloured one is a later print. Its lines break elsewhere and fifty-six
 * verses fall a page earlier or later, so a page number only means something
 * together with its print.
 */
export type MadaniPrint = 'plain' | 'tajweed'

/** Part of a verse, on one line. */
export interface MadaniRun {
  surah: number
  ayah: number
  /** Glyphs of the page's own font; they mean nothing in any other. */
  glyphs: string
  /** The glyph of the verse's number, on the line where the verse ends. */
  end: string
  /** In larger letters only: the words apart, for the spaces put between them. */
  words?: string[]
  /** In larger letters only: another verse's words come before it on the line. */
  follows?: boolean
}

export type MadaniLine =
  | { kind: 'title'; surah: number }
  | { kind: 'basmalah' }
  /**
   * `em`: the line's width in the page font, per unit of font size. In larger
   * letters also `fit`, what the size is brought to so the line fills its room,
   * and `gap`, the space added between its words, in ems of that size.
   */
  | { kind: 'words'; runs: MadaniRun[]; em: number; fit?: number; gap?: number }

export interface MadaniPage {
  page: number
  lines: MadaniLine[]
  /** The width of the page's ordinary line, in ems. */
  em: number
}

interface RawPage {
  w: number[]
  b: number
  g: string
  l: (number | 'b' | (number | string)[])[]
}

const raw: Partial<Record<MadaniPrint, RawPage[]>> = {}
function book(print: MadaniPrint): RawPage[] {
  // Half a megabyte each: read when a page is first wanted, not as the app opens.
  return raw[print] ??= (print === 'tajweed'
    ? require('./data/madani-tajweed.json')
    : require('./data/madani.json')) as RawPage[]
}

const built = new Map<string, MadaniPage>()

export function madaniPage(page: number, print: MadaniPrint = 'plain'): MadaniPage {
  const key = `${print}${page}`
  const had = built.get(key)
  if (had) return had
  const src = book(print)[page - 1]
  const widths = src.w.filter((w) => w > 0).sort((a, b) => a - b)
  const out: MadaniPage = {
    page,
    em: widths[Math.floor(widths.length / 2)] / 1000,
    lines: src.l.map((row, i): MadaniLine => {
      if (row === 'b') return { kind: 'basmalah' }
      if (typeof row === 'number') return { kind: 'title', surah: row }
      const runs: MadaniRun[] = []
      const cells = row as (number | string)[]
      for (let k = 0; k < cells.length; k += 3) {
        const [glyphs, end = ''] = String(cells[k + 2]).split('|')
        runs.push({ surah: Number(cells[k]), ayah: Number(cells[k + 1]), glyphs, end })
      }
      return { kind: 'words', runs, em: src.w[i] / 1000 }
    }),
  }
  built.set(key, out)
  return out
}

// ── In larger letters ────────────────────────────────────────────────────────

interface Word { surah: number; ayah: number; glyphs: string; end: string; em: number }

/** One digit of a width, as the builder writes it: printable, without the backslash. */
const digit = (ch: number) => (ch > 92 ? ch - 36 : ch - 35)

/** A page's words with their widths, in stretches parted by titles and basmalahs. */
function stretches(page: number, print: MadaniPrint): (MadaniLine | Word[])[] {
  const { g } = book(print)[page - 1]
  const out: (MadaniLine | Word[])[] = []
  let at = 0
  for (const line of madaniPage(page, print).lines) {
    if (line.kind !== 'words') { out.push(line); continue }
    let words = out[out.length - 1]
    if (!Array.isArray(words)) { words = []; out.push(words) }
    for (const r of line.runs) {
      for (const [text, isEnd] of [[r.glyphs, false], [r.end, true]] as const) {
        for (const ch of text) {
          if (ch === ' ') continue
          const n = digit(g.charCodeAt(at)) * 91 + digit(g.charCodeAt(at + 1))
          at += 2
          const em = (n >> 1) / 600
          const last = words[words.length - 1]
          if (n & 1 && last) {
            if (isEnd) last.end += ch
            else last.glyphs += ch
            last.em += em
          } else {
            words.push({ surah: r.surah, ayah: r.ayah, glyphs: ch, end: '', em })
          }
        }
      }
    }
  }
  return out
}

/** A line may be drawn this much smaller or larger to fill its room, and its words parted this far. */
const SQUEEZE = 0.96
const STRETCH = 1.05
const MAX_GAP = 0.45

/**
 * A page's words set again for lines `room` ems wide: the letters larger than
 * the print's, so its own lines no longer fit. Every word is still there, in
 * order, and none is cut; the breaks are chosen together, so the lines come
 * out as even as they can.
 */
export function flowPage(page: number, print: MadaniPrint, room: number): MadaniLine[] {
  return stretches(page, print).flatMap((part) => (Array.isArray(part) ? setLines(part, room) : [part]))
}

function setLines(words: Word[], room: number): MadaniLine[] {
  const last = words[words.length - 1]
  const closes = last.end !== '' && last.ayah === (COUNTS as number[])[last.surah - 1]
  // best[i]: the least uneven way to set the words from i on, and where its first line ends.
  const best: { cost: number; to: number }[] = Array(words.length + 1)
  best[words.length] = { cost: 0, to: words.length }
  for (let i = words.length - 1; i >= 0; i--) {
    best[i] = { cost: Infinity, to: i + 1 }
    let em = 0
    for (let to = i + 1; to <= words.length; to++) {
      em += words[to - 1].em
      const fill = em / room
      if (to > i + 1 && fill * SQUEEZE > 1) break
      const short = Math.abs(1 - fill)
      // The line that closes a surah may be short.
      const cost = (closes && to === words.length ? 0.1 : 1) * short * short + best[to].cost
      if (cost < best[i].cost) best[i] = { cost, to }
    }
  }
  const out: MadaniLine[] = []
  for (let i = 0; i < words.length; i = best[i].to) {
    const line = words.slice(i, best[i].to)
    const em = line.reduce((n, w) => n + w.em, 0)
    const loose = closes && best[i].to === words.length && em < room * 0.85
    const fit = loose ? 1 : Math.min(STRETCH, room / em)
    const gap = loose || line.length < 2 ? 0 : Math.min(MAX_GAP, Math.max(0, (room / fit - em) / (line.length - 1)))
    const runs: MadaniRun[] = []
    for (const w of line) {
      const run = runs[runs.length - 1]
      if (run && run.surah === w.surah && run.ayah === w.ayah) {
        run.words!.push(w.glyphs)
        run.glyphs += w.glyphs
        run.end = w.end
      } else {
        runs.push({ surah: w.surah, ayah: w.ayah, glyphs: w.glyphs, end: w.end, words: [w.glyphs], follows: runs.length > 0 })
      }
    }
    out.push({ kind: 'words', runs, em, fit, gap })
  }
  return out
}

/** The exact size of a page's font file, which is how a whole one is told from a broken one. */
export function madaniFontBytes(page: number, print: MadaniPrint): number {
  return book(print)[page - 1].b
}

/** The basmalah as the first page writes it: its words, without the number. */
export function basmalahGlyphs(print: MadaniPrint): string {
  const line = madaniPage(1, print).lines.find((l) => l.kind === 'words')
  return line?.kind === 'words' ? line.runs[0].glyphs : ''
}

/** The surahs with words on a page, in order. */
export function surahsOn(page: number, print: MadaniPrint): number[] {
  const out: number[] = []
  for (const l of madaniPage(page, print).lines) {
    if (l.kind !== 'words') continue
    for (const r of l.runs) if (!out.includes(r.surah)) out.push(r.surah)
  }
  return out
}

/** The verses with words on a page, in order. */
export function ayatOn(page: number, print: MadaniPrint): AyahPos[] {
  const out: AyahPos[] = []
  for (const l of madaniPage(page, print).lines) {
    if (l.kind !== 'words') continue
    for (const r of l.runs) {
      if (!samePos(out[out.length - 1] ?? null, r.surah, r.ayah)) out.push([r.surah, r.ayah])
    }
  }
  return out
}

/** A verse as one word, to keep in a set. */
export const ayahKey = (surah: number, ayah: number) => `${surah}:${ayah}`

export const samePos = (a: AyahPos | null, s: number, n: number) => a != null && a[0] === s && a[1] === n

const starts: Partial<Record<MadaniPrint, number[]>> = {}
/** The first verse of every page of a print, counted from the mushaf's start. */
function startsOf(print: MadaniPrint): number[] {
  return starts[print] ??= book(print).map(({ l }) => {
    const words = l.find((row) => Array.isArray(row)) as (number | string)[]
    return indexOf([Number(words[0]), Number(words[1])])
  })
}

/** The verse a page of this print begins with. */
export function madaniStart(page: number, print: MadaniPrint): AyahPos {
  const words = book(print)[page - 1].l.find((row) => Array.isArray(row)) as (number | string)[]
  return [Number(words[0]), Number(words[1])]
}

/** The page of this print a verse is on. */
export function madaniPageOf(pos: AyahPos, print: MadaniPrint): number {
  const at = indexOf(pos)
  const all = startsOf(print)
  let lo = 0
  let hi = all.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (all[mid] <= at) lo = mid
    else hi = mid - 1
  }
  return lo + 1
}

/** The juz a page opens in, as the head of the printed page says it. */
export function juzOfPage(page: number, print: MadaniPrint): number {
  const at = indexOf(madaniStart(page, print))
  let j = 0
  while (j + 1 < JUZ.length && indexOf(JUZ[j + 1]) <= at) j++
  return j + 1
}
