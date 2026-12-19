// ─────────────────────────────────────────────────────────────────────────────
// Searching the Quran on the phone, with no connection and as the reader types.
//
// The text is the plain (imla'i) script with its harakat, bundled with the
// app (assets/quran-simple.json: 114 surahs, each a list of its ayahs, the
// basmala left off the first ayah as the mushaf heads it). Each ayah is folded
// once to bare letters, so a word typed plainly on a phone keyboard finds it
// whatever its harakat, hamza or definite article.
// ─────────────────────────────────────────────────────────────────────────────

export interface AyahHit {
  /** 1–6236, in mushaf order. */
  number: number
  surah: number
  numberInSurah: number
  text: string
}

interface Row extends AyahHit {
  folded: string
  words: string[]
}

interface Word {
  /** The word as written, harakat taken off («الرحمن»). */
  shown: string
  folded: string
  /** Its folded form without «ال» and the letters joined before it. */
  core: string
  count: number
}

/**
 * Bare letters: no harakat, every alef one alef, ى as ي, ة as ه, the hamza on
 * a seat read as its seat and the hamza alone dropped — so «السماء»,
 * «السما» and «السمآء» are the same word to the search.
 */
export function fold(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/[^\u0621-\u064A\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Only the harakat off, for showing a word as it is spelled. */
function bare(text: string): string {
  return text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '')
}

/**
 * A folded word without «ال» and what joins on before it (و، ف، ب، ك، لل),
 * when three letters or more are left: «والرحمن» and «للرحمن» → «رحمن»;
 * «الله» stays itself.
 */
export function core(word: string): string {
  for (const p of ['وال', 'فال', 'بال', 'كال', 'لل', 'ال']) {
    if (word.startsWith(p) && word.length - p.length >= 3) return word.slice(p.length)
  }
  return word
}

/**
 * What to look for when a word is not found as typed: without its long alef
 * («رحمان» → «رحمن»), then a letter shorter at a time down to three
 * («الرحماني» → «رحمان» → «رحمن»), each with and without the alef.
 */
function looser(c: string): string[] {
  const out: string[] = []
  for (let n = c.length; n >= 3; n--) {
    const cut = c.slice(0, n)
    for (const x of [cut, cut.replace(/ا/g, '')]) {
      if (x.length >= 3 && !out.includes(x)) out.push(x)
    }
  }
  return out.filter((x) => x !== c)
}

let rows: Row[] | null = null
let vocab: Word[] | null = null

function load(): Row[] {
  if (rows) return rows
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const book = require('../assets/quran-simple.json') as string[][]
  const out: Row[] = []
  const words = new Map<string, Word>()
  let n = 0
  book.forEach((ayahs, i) => {
    ayahs.forEach((text, j) => {
      n += 1
      const folded = fold(text)
      out.push({ number: n, surah: i + 1, numberInSurah: j + 1, text, folded, words: folded.split(' ') })
      for (const w of bare(text).split(/\s+/)) {
        if (!w) continue
        const known = words.get(w)
        if (known) known.count += 1
        else {
          const f = fold(w)
          if (f) words.set(w, { shown: w, folded: f, core: core(f), count: 1 })
        }
      }
    })
  })
  rows = out
  vocab = [...words.values()].sort((a, b) => b.count - a.count)
  return out
}

/** Builds the index ahead of the first keystroke; cheap to call again. */
export function warmQuranSearch(): void {
  try { load() } catch { /* searched again on typing */ }
}

/**
 * Every ayah holding all the words typed, in any order.
 *
 * Each word is looked for by its core, so «الرحمن» also finds «رحمن» and
 * «للرحمن». What ranks first: the words exactly as typed, side by side; then
 * every word as a whole word of the ayah; then the rest — each tier in the
 * order of the mushaf.
 */
export function searchAyahs(query: string, limit = 400): {
  total: number
  hits: AyahHit[]
  /** Set when nothing matched as typed and a shorter form of the last word did: that form. */
  closest?: string
} {
  const q = fold(query)
  if (q.length < 2) return { total: 0, hits: [] }
  const exact = match(q, q.split(' ').map(core), limit)
  if (exact.total) return exact
  const cores = q.split(' ').map(core)
  const alt = nearest(cores)
  return alt ? { ...match(null, [...cores.slice(0, -1), alt], limit), closest: alt } : exact
}

/**
 * The last word loosened until something answers. Of the forms at most two
 * letters shorter, the longest that is found in a fair share of ayahs (a
 * tenth of the best) wins — «الرحماني» and «الرحمان» come to «رحمن», not to
 * the one «ترحمني» they also nearly spell, nor to the bare «رحم». Only when
 * none of those is found does it go shorter.
 */
function nearest(cores: string[]): string | null {
  const head = cores.slice(0, -1)
  const last = cores[cores.length - 1]
  const count = (alt: string) => {
    const want = [...head, alt]
    let n = 0
    for (const r of load()) if (want.every((c) => r.folded.includes(c))) n++
    return n
  }
  const tried: { alt: string; n: number }[] = []
  for (const alt of looser(last)) {
    if (tried.some((t) => t.n > 0) && alt.length < Math.max(3, last.length - 2)) break
    tried.push({ alt, n: count(alt) })
  }
  const most = Math.max(0, ...tried.map((t) => t.n))
  if (!most) return null
  const fair = tried.filter((t) => t.n >= most / 10)
  fair.sort((a, b) => b.alt.length - a.alt.length || b.n - a.n)
  return fair[0].alt
}

function match(q: string | null, cores: string[], limit: number): { total: number; hits: AyahHit[] } {
  const tiers: Row[][] = [[], [], []]
  for (const r of load()) {
    if (!cores.every((c) => r.folded.includes(c))) continue
    if (q && r.folded.includes(q)) tiers[0].push(r)
    else if (cores.every((c) => r.words.some((w) => w === c || core(w) === c))) tiers[1].push(r)
    else tiers[2].push(r)
  }
  const all = [...tiers[0], ...tiers[1], ...tiers[2]]
  return {
    total: all.length,
    hits: all.slice(0, limit).map(({ number, surah, numberInSurah, text }) => ({ number, surah, numberInSurah, text })),
  }
}

/**
 * Words of the Quran close to the one being typed (the last word of the
 * query): itself with and without «ال» first, then those that hold it, then
 * — for a word of four letters or more — those sharing all but its last
 * letter, which is mostly the same root («الرحمن» → رحمة، يرحم، الرحيم…).
 * The commonest first within each.
 */
export function suggestWords(query: string, max = 10): string[] {
  const tokens = fold(query).split(' ').filter(Boolean)
  const last = tokens[tokens.length - 1]
  if (!last || last.length < 2) return []
  const book = load()
  const c = core(last)
  const several = tokens.length > 1
  const head = query.trim().split(/\s+/).slice(0, -1).join(' ')
  // With words before it, a suggestion is kept only if the phrase it makes is in the Quran.
  const inBook = (phrase: string) => {
    const f = fold(phrase)
    return book.some((r) => r.folded.includes(f))
  }
  const out: string[] = []
  const seen = new Set<string>()
  const take = (shown: string) => {
    if (out.length >= max || seen.has(shown)) return
    seen.add(shown)
    const phrase = several ? `${head} ${shown}` : shown
    if (several && !inBook(phrase)) return
    out.push(phrase)
  }
  const pass = (keys: string[]) => {
    const tiers: string[][] = [[], [], [], []]
    const [k, ...rest] = keys
    const stem = k.length >= 4 ? k.slice(0, -1) : null
    for (const w of vocab ?? []) {
      if (w.core === k || rest.includes(w.core)) tiers[0].push(w.shown)
      else if (w.core.startsWith(k)) tiers[1].push(w.shown)
      else if (!several && w.folded.includes(k)) tiers[2].push(w.shown)
      else if (!several && stem && w.core.includes(stem)) tiers[3].push(w.shown)
    }
    for (const shown of tiers.flat()) take(shown)
  }
  // Not in the Quran as typed («الرحماني»): the words of the form the search fell back on.
  const found = book.some((r) => tokens.every((t) => r.folded.includes(core(t))))
  const alt = found ? null : nearest(tokens.map(core))
  pass([alt ?? c])
  // Nothing more to offer than what is already typed.
  return out.length === 1 && fold(out[0]) === fold(query) ? [] : out
}
