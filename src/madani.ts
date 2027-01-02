// ─────────────────────────────────────────────────────────────────────────────
// The Madani mushaf: 604 pages of fifteen lines, each line holding exactly the
// words the King Fahd Complex's print puts on it. Built and checked by
// scripts/build-madani.py.
// ─────────────────────────────────────────────────────────────────────────────

import JUZ_STARTS from '@/data/juzStarts.json'
import { indexOf, pageStart, type AyahPos } from '@/wird'

const JUZ = JUZ_STARTS as AyahPos[]

export const MADANI_PAGES = 604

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

let raw: RawPage[] | null = null
function book(): RawPage[] {
  // Half a megabyte: read when a page is first wanted, not as the app opens.
  if (!raw) raw = require('./data/madani.json') as RawPage[]
  return raw
}

const built = new Map<number, MadaniPage>()

export function madaniPage(page: number): MadaniPage {
  const had = built.get(page)
  if (had) return had
  const src = book()[page - 1]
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
  built.set(page, out)
  return out
}

/** The exact size of a page's font file, which is how a whole one is told from a broken one. */
export function madaniFontBytes(page: number): number {
  return book()[page - 1].b
}

/** The basmalah as the first page writes it: its words, without the number. */
export function basmalahGlyphs(): string {
  const line = madaniPage(1).lines.find((l) => l.kind === 'words')
  return line?.kind === 'words' ? line.runs[0].glyphs : ''
}

/** The surahs with words on a page, in order. */
export function surahsOn(page: number): number[] {
  const out: number[] = []
  for (const l of madaniPage(page).lines) {
    if (l.kind !== 'words') continue
    for (const r of l.runs) if (!out.includes(r.surah)) out.push(r.surah)
  }
  return out
}

export const samePos = (a: AyahPos | null, s: number, n: number) => a != null && a[0] === s && a[1] === n

/** The juz a page opens in, as the head of the printed page says it. */
export function juzOfPage(page: number): number {
  const at = indexOf(pageStart(page))
  let j = 0
  while (j + 1 < JUZ.length && indexOf(JUZ[j + 1]) <= at) j++
  return j + 1
}
