// ─────────────────────────────────────────────────────────────────────────────
// "Explain this part" for the reading pages — hadith, books, the Names.
//
// The books carry no commentary of their own, but they quote the Quran
// constantly — "{وما أمروا إلا ليعبدوا الله} ((البينة:5))" — and every one of
// those verses can be explained with the simple tafsir: what it means in
// plain words, what its hard words mean, and why it is worded as it is.
// ─────────────────────────────────────────────────────────────────────────────

import { SURAH_NAMES } from '@/api'
import { searchQuran } from '@/quranApi'
import { foldArabic } from '@/services/offlineQuran'
import { getSimpleExplanation, type SimpleExplanation } from '@/services/simpleTafsir'

export interface Quote {
  /** The verse as the book quotes it. */
  text: string
  /** "البينة:5", when the book cites it. */
  cite?: string
  /** Already known exactly — no lookup needed. */
  at?: { surah: number; ayah: number }
}

/** Diacritics and punctuation off, the letters as written — what a search wants. */
function plainWords(text: string): string[] {
  return text
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/[^ء-ي ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
}

/** Verses quoted as {…} — or ﴿…﴾ — with the citation that may follow. */
const QUOTE = /[{﴿]([^{}﴿﴾]{6,}?)[}﴾](?:\s*\(\(?\s*([^()]{2,30}?)\s*\)?\))?/g

export function findQuotes(text: string): Quote[] {
  const out: Quote[] = []
  const seen = new Set<string>()
  for (const m of text.matchAll(QUOTE)) {
    const quote = m[1].trim()
    // Fewer than two words is a name or a phrase, not a verse to explain.
    if (quote.split(/\s+/).length < 2) continue
    const key = foldArabic(quote, false)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ text: quote, cite: m[2]?.trim() })
  }
  return out
}

/** Whether a block of text has anything this can explain. */
export function hasExplainable(text: string): boolean {
  return findQuotes(text).length > 0
}

const FOLDED_NAMES = Object.entries(SURAH_NAMES).map(
  ([id, name]) => [Number(id), foldArabic(name, false).replace(/^ال/, '').trim()] as const
)

/** "البينة:5" → [98, 5]. */
function parseCite(cite: string | undefined): [number, number] | null {
  if (!cite) return null
  const m = /^(.+?)\s*[:：]\s*([0-9٠-٩]+)/.exec(cite)
  if (!m) return null
  const name = foldArabic(m[1].replace(/^سوره\s*|^سورة\s*/, ''), false).replace(/^ال/, '').trim()
  const ayah = Number(m[2].replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))))
  const hit = FOLDED_NAMES.find(([, n]) => n === name)
  return hit && ayah > 0 ? [hit[0], ayah] : null
}

/**
 * Finds where in the mushaf a quoted verse is.
 *
 * By its words, inside the cited surah first — the books' citations are
 * sometimes off by an ayah or more ("العنكبوت:29" for 29:69) — then across
 * the whole mushaf, and only failing both by the citation alone.
 */
export async function locate(quote: Quote): Promise<{ surah: number; ayah: number } | null> {
  if (quote.at) return quote.at
  const cited = parseCite(quote.cite)

  // Diacritics off, letters as written: the online search wants plain words,
  // and the offline index folds the rest itself.
  const words = plainWords(quote.text)

  const scopes: (number | undefined)[] = cited ? [cited[0], undefined] : [undefined]
  for (const scope of scopes) {
    // The opening words pick the verse out; fewer if the book's copy differs.
    for (const n of [6, 4, 3]) {
      const q = words.slice(0, n).join(' ')
      if (q.length < 5) break
      try {
        const r = await searchQuran(q, scope)
        const first = r?.matches?.[0]
        if (first) return { surah: first.surah.number, ayah: first.numberInSurah }
      } catch { /* try fewer words, or give up */ }
      if (words.length <= n) break
    }
  }
  return cited ? { surah: cited[0], ayah: cited[1] } : null
}

export interface ExplainedVerse {
  quote: string
  surah: number
  ayah: number
  surahName: string
  explanation: SimpleExplanation
}

/** One quoted verse, found and explained — null when it cannot be. */
export async function explainQuote(quote: Quote): Promise<ExplainedVerse | null> {
  const where = await locate(quote)
  if (!where) return null
  const explanation = await getSimpleExplanation(where.surah, where.ayah)
  return {
    quote: quote.text,
    surah: where.surah,
    ayah: where.ayah,
    surahName: SURAH_NAMES[where.surah] ?? '',
    explanation,
  }
}

/**
 * Ayahs where one of the Names appears, for "explain" on a Name — the
 * clearest explanation of a Name is how Allah Himself uses it.
 */
export async function versesWithName(name: string, limit = 3): Promise<Quote[]> {
  // Without the article, so «الرحمن» also finds «رحمن» and «بالرحمن».
  const bare = plainWords(name).join(' ').replace(/^ال/, '')
  if (bare.length < 2) return []
  try {
    const r = await searchQuran(bare)
    return (r?.matches ?? []).slice(0, limit).map((m) => ({
      text: m.text,
      at: { surah: m.surah.number, ayah: m.numberInSurah },
    }))
  } catch {
    return []
  }
}

/**
 * Cuts a long text into passages of roughly `target` characters, on
 * paragraph breaks — each one gets its own «اشرحلي».
 */
export function splitPassages(text: string, target = 700): string[] {
  const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean)
  const out: string[] = []
  let cur: string[] = []
  let len = 0
  for (const p of paras) {
    cur.push(p)
    len += p.length
    if (len >= target) {
      out.push(cur.join('\n'))
      cur = []
      len = 0
    }
  }
  if (cur.length) {
    // A short tail joins the passage before it rather than standing alone.
    if (out.length && len < target / 3) out[out.length - 1] += '\n' + cur.join('\n')
    else out.push(cur.join('\n'))
  }
  return out
}
