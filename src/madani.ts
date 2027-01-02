// ─────────────────────────────────────────────────────────────────────────────
// The Madani mushaf: 604 pages of fifteen lines, each line holding exactly the
// words the King Fahd Complex's print puts on it. Built and checked by
// scripts/build-madani.py.
// ─────────────────────────────────────────────────────────────────────────────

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
}

export type MadaniLine =
  | { kind: 'title'; surah: number }
  | { kind: 'basmalah' }
  /** `em`: the line's width in the page font, per unit of font size. */
  | { kind: 'words'; runs: MadaniRun[]; em: number }

export interface MadaniPage {
  page: number
  lines: MadaniLine[]
  /** The width of the page's ordinary line, in ems. */
  em: number
}

interface RawPage {
  w: number[]
  b: number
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
