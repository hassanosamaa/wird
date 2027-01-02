/**
 * The tajweed rules the coloured edition marks, with the colours of the
 * printed colour-coded mushaf, a darker-paper version of each, and what each
 * colour means in plain words.
 *
 * Grouped as the reader meets them: what is written and not said, the
 * lengthenings, the nasal sounds, the merges, and the echo.
 */
export interface TajweedRule {
  code: string
  name: string
  /** One line: what it is and how to read it. */
  what: string
  light: string
  dark: string
}

export const TAJWEED_GROUPS: { title: string; rules: TajweedRule[] }[] = [
  {
    title: 'حروف مكتوبة ومش بتتنطق',
    rules: [
      { code: 'h', name: 'همزة الوصل', what: 'بتتنطق لو بدأت بيها، وتسقط لو وصلت الكلمة باللي قبلها', light: '#AAAAAA', dark: '#8C8C8C' },
      { code: 'l', name: 'اللام الشمسية', what: 'لام «ال» مبتتنطقش، والحرف اللي بعدها بيتشدّد (زي: ٱلشَّمْس)', light: '#AAAAAA', dark: '#8C8C8C' },
      { code: 's', name: 'حرف لا يُنطق', what: 'حرف مكتوب في رسم المصحف بس مش بيتقري', light: '#AAAAAA', dark: '#8C8C8C' },
    ],
  },
  {
    title: 'المدود',
    rules: [
      { code: 'n', name: 'المد الطبيعي', what: 'مد حرف المد بمقدار حركتين بس', light: '#537FFF', dark: '#7EA0FF' },
      { code: 'p', name: 'المد العارض ومد اللين', what: 'حرف مد أو لين قبل آخر حرف وقفت عليه: ٢ أو ٤ أو ٦ حركات', light: '#4050FF', dark: '#8C96FF' },
      { code: 'o', name: 'المد المتصل والمنفصل', what: 'حرف مد بعده همزة، في نفس الكلمة أو أول اللي بعدها: ٤ أو ٥ حركات', light: '#2144C1', dark: '#6F8EFF' },
      { code: 'm', name: 'المد اللازم', what: 'حرف مد بعده سكون أو شدّة: ٦ حركات دايمًا (زي: الٓمٓ)', light: '#000EBC', dark: '#5F6DFF' },
    ],
  },
  {
    title: 'الغنة والإخفاء',
    rules: [
      { code: 'g', name: 'الغنة', what: 'النون والميم المشدّدتين: صوت من الأنف بمقدار حركتين', light: '#FF7E1E', dark: '#FF9A4D' },
      { code: 'f', name: 'الإخفاء', what: 'نون ساكنة أو تنوين قبل حروف الإخفاء: بين الإظهار والإدغام مع غنة', light: '#9400A8', dark: '#D46BE6' },
      { code: 'c', name: 'الإخفاء الشفوي', what: 'ميم ساكنة قبل باء: تُخفى مع غنة', light: '#D500B7', dark: '#F06BDB' },
      { code: 'i', name: 'الإقلاب', what: 'نون ساكنة أو تنوين قبل باء: تتقلب ميم مع غنة', light: '#26BFFD', dark: '#5CD2FF' },
    ],
  },
  {
    title: 'الإدغام',
    rules: [
      { code: 'a', name: 'إدغام بغنة', what: 'نون ساكنة أو تنوين قبل «ي ن م و»: تدخل في الحرف اللي بعدها مع غنة', light: '#169777', dark: '#3CC9A3' },
      { code: 'u', name: 'إدغام بغير غنة', what: 'نون ساكنة أو تنوين قبل اللام والراء: تدخل فيهم من غير غنة', light: '#169200', dark: '#5CC44A' },
      { code: 'w', name: 'الإدغام الشفوي', what: 'ميم ساكنة قبل ميم: تدخل فيها مع غنة', light: '#58B800', dark: '#8BDB3A' },
      { code: 'd', name: 'إدغام المتجانسين', what: 'حرفين مخرجهم واحد (زي التاء في الطاء): الأول يدخل في التاني', light: '#A1A1A1', dark: '#9A9A9A' },
      { code: 'b', name: 'إدغام المتقاربين', what: 'حرفين مخرجهم قريب (زي اللام في الراء): الأول يدخل في التاني', light: '#A1A1A1', dark: '#9A9A9A' },
    ],
  },
  {
    title: 'القلقلة',
    rules: [
      { code: 'q', name: 'القلقلة', what: 'حروف «قطب جد» الساكنة: نبرة خفيفة كأن الحرف بيرتد', light: '#DD0008', dark: '#FF5A5F' },
    ],
  },
]

/**
 * What the colours of the Madani mushaf's coloured print stand for. It has
 * fewer than the edition above — the nasal sounds share one — and one that it
 * lacks, for the heavy letters. Each was checked against that edition's rules
 * word by word over the whole mushaf. The inks are the font's own.
 */
export const MADANI_TAJWEED: typeof TAJWEED_GROUPS = [
  {
    title: 'المدود',
    rules: [
      { code: 'lazim', name: 'المد اللازم', what: 'حرف مد بعده سكون أو شدّة: ٦ حركات دايمًا (زي: الٓمٓ)', light: '#B50000', dark: '#B50000' },
      { code: 'wajib', name: 'المد المتصل والمنفصل', what: 'حرف مد بعده همزة، في نفس الكلمة أو أول اللي بعدها: ٤ أو ٥ حركات', light: '#F40000', dark: '#F40000' },
      { code: 'arid', name: 'المد العارض ومد اللين', what: 'حرف مد أو لين قبل آخر حرف وقفت عليه: ٢ أو ٤ أو ٦ حركات', light: '#FF7B00', dark: '#FF7B00' },
      { code: 'tabii', name: 'المد الطبيعي', what: 'حرف مد صغير مرسوم فوق السطر أو جنبه: حركتين بس (زي: ٱلرَّحْمَـٰنِ)', light: '#CE9E00', dark: '#CE9E00' },
    ],
  },
  {
    title: 'باقي الأحكام',
    rules: [
      { code: 'ghunna', name: 'الغنة والإخفاء والإقلاب والإدغام بغنة', what: 'صوت من الأنف بمقدار حركتين: النون والميم المشدّدتين، والنون الساكنة والتنوين مع حروف الإخفاء والإقلاب والإدغام بغنة', light: '#09B000', dark: '#09B000' },
      { code: 'qalqala', name: 'القلقلة', what: 'حروف «قطب جد» الساكنة: نبرة خفيفة كأن الحرف بيرتد', light: '#2FADFF', dark: '#2FADFF' },
      { code: 'tafkheem', name: 'التفخيم', what: 'حروف بتتقال تخينة: «خص ضغط قظ»، والراء واللام المفخّمتين', light: '#3F48E6', dark: '#3F48E6' },
      { code: 'silent', name: 'حرف لا يُنطق', what: 'همزة الوصل واللام الشمسية، والحرف اللي دخل في اللي بعده، وكل حرف مكتوب ومش بيتقري', light: '#A3A5A5', dark: '#A3A5A5' },
      { code: 'box', name: 'مربّع صغير قبل علامة الوقف', what: 'آخر الكلمة بيتقري بشكل لو وقفت عليها، وبشكل تاني لو وصلتها باللي بعدها (زي التنوين)', light: '#000000', dark: '#000000' },
    ],
  },
]

const BY_CODE: Record<string, TajweedRule> = Object.fromEntries(
  TAJWEED_GROUPS.flatMap((g) => g.rules).map((r) => [r.code, r]),
)

/** A rule's ink on this paper, or undefined for a code we do not know. */
export function tajweedColor(code: string | undefined, isDark: boolean): string | undefined {
  if (!code) return undefined
  const r = BY_CODE[code]
  return r ? (isDark ? r.dark : r.light) : undefined
}

/** One run of a verse: its letters and, if coloured, its rule's code. */
export interface TajweedSeg {
  t: string
  r?: string
}

/** Vowel marks and Quranic annotation signs: they belong to the letter before them. */
const TJ_MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/
const TJ_LETTER = /[\u0620-\u064A\u0671-\u06D3\u0640]/
/** Letters that join only to the letter before them, never to the one after. */
const TJ_RIGHT_ONLY = new Set(['\u0627', '\u0623', '\u0625', '\u0622', '\u0671', '\u062F', '\u0630', '\u0631', '\u0632', '\u0648', '\u0624', '\u0629', '\u0672', '\u0673'])
const ZWJ = '\u200D'

function lastBase(s: string): string | undefined {
  for (let i = s.length - 1; i >= 0; i--) if (!TJ_MARK.test(s[i]) && s[i] !== ZWJ) return s[i]
  return undefined
}

/**
 * Keeps the letters joined across colour changes.
 *
 * Android shapes each coloured run on its own, so a word split between two
 * colours came apart into isolated letters, and a vowel mark that started a
 * run floated off its letter. Two fixes, both in the text itself:
 * a run that opens with marks takes the letter they sit on from the run
 * before; and where a run ends on a letter that joins forward and the next
 * starts on a letter, both sides get a zero-width joiner, which asks the
 * font for the connected forms.
 */
export function joinRuns(input: TajweedSeg[]): TajweedSeg[] {
  const segs = input.map((x) => ({ ...x }))
  for (let i = 1; i < segs.length; i++) {
    const prev = segs[i - 1]
    const next = segs[i]
    if (!next.t || !TJ_MARK.test(next.t[0])) continue
    let k = prev.t.length - 1
    while (k >= 0 && TJ_MARK.test(prev.t[k])) k--
    if (k >= 0 && TJ_LETTER.test(prev.t[k])) {
      next.t = prev.t.slice(k) + next.t
      prev.t = prev.t.slice(0, k)
    }
  }
  const kept = segs.filter((x) => x.t.length > 0)
  for (let i = 1; i < kept.length; i++) {
    const prev = kept[i - 1]
    const next = kept[i]
    const a = lastBase(prev.t)
    const b = next.t[0]
    if (!a || !b || /\s/.test(prev.t[prev.t.length - 1]) || /\s/.test(b)) continue
    const joinsForward = TJ_LETTER.test(a) && a !== '\u0621' && !TJ_RIGHT_ONLY.has(a)
    const joinsBack = TJ_LETTER.test(b) && b !== '\u0621'
    if (joinsForward && joinsBack) {
      prev.t += ZWJ
      next.t = ZWJ + next.t
    }
  }
  // Neighbours of one colour (or none) become one run: every run is a node
  // the page has to lay out, and in a long surah they number thousands.
  const merged: TajweedSeg[] = []
  for (const x of kept) {
    const last = merged[merged.length - 1]
    if (last && last.r === x.r) last.t += x.t
    else merged.push(x)
  }
  return merged
}


/**
 * Where each colour falls in each verse of the mushaf's own text
 * (quran-uthmani), worked out ahead of time by lining the coloured edition
 * up with it letter by letter — so the coloured page is the same page, same
 * letters, same lines. Bundled with the app: no download, no connection.
 *
 * {surah: {ayah: [[fromEnd, length, code], ...]}} — counted from the verse's
 * end, because the start loses a byte-order mark and, on the first verse,
 * the Bismillah before it reaches the page; the end never moves.
 *
 * Required on first use, not at start: it is the better part of a megabyte.
 */
type TajweedMap = Record<string, Record<string, [number, number, string][]>>
let MAP: TajweedMap | null = null

function tajweedMap(): TajweedMap {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  if (!MAP) MAP = require('../assets/tajweed-map.json') as TajweedMap
  return MAP
}

/** One verse's coloured ranges, `[fromEnd, length, code]`, as the map holds them. */
export function tajweedRanges(surah: number, ayah: number): [number, number, string][] {
  return tajweedMap()[String(surah)]?.[String(ayah)] ?? []
}

/** A surah's verses cut into coloured runs, keyed by verse number. */
export function tajweedFor(
  surah: number,
  ayahs: { numberInSurah: number; text: string }[],
): Record<number, TajweedSeg[]> {
  const bySurah = tajweedMap()[String(surah)] ?? {}
  const out: Record<number, TajweedSeg[]> = {}
  for (const a of ayahs) {
    const ranges = bySurah[String(a.numberInSurah)]
    if (!ranges?.length) continue
    const text = a.text
    const L = text.length
    const segs: TajweedSeg[] = []
    let at = 0
    for (const [fromEnd, len, code] of ranges) {
      const start = L - fromEnd
      if (start < at || start + len > L) continue
      if (start > at) segs.push({ t: text.slice(at, start) })
      segs.push({ t: text.slice(start, start + len), r: code })
      at = start + len
    }
    if (at < L) segs.push({ t: text.slice(at) })
    out[a.numberInSurah] = joinRuns(segs)
  }
  return out
}
