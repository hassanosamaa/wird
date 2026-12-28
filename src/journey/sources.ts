import texts from '../../assets/journey-sources.json'
import { HADITHS } from '@/hadithNawawi'
import { surahName, toArabicNum } from '@/memorizeMap'
import { SAHABA, SAHABA_SOURCE } from '@/sahaba'
import { SEERAH, SEERAH_SOURCE } from '@/seerah'
import { refText, sunnahById } from '@/sunan'
import type { Href, Ref } from '@/journey/types'

/**
 * A reference made into what is shown: its words, where they are from, and
 * the page of the app that holds them. The words are the books' own — the
 * mushaf, Riyad as-Salihin, the forty, the hundred sunan, the seerah and the
 * Companions — gathered by scripts/build-journey.mjs.
 */
export interface AyahSource { kind: 'ayah'; surah: number; from: number; to: number; ayat: string[]; cite: string; href: Href }
export interface HadithSource { kind: 'hadith'; text: string; cite: string; href?: Href }
export interface StorySource { kind: 'story'; title: string | null; paragraphs: string[]; cite: string; href: Href }
export type Source = AyahSource | HadithSource | StorySource

const { q, r } = texts as { q: Record<string, string[]>; r: Record<string, string> }

/** «سورة الشرح · الآيات ٥–٦» */
export function ayahPlace(surah: number, from: number, to: number) {
  return `سورة ${surahName(surah)} · ${from === to ? `الآية ${toArabicNum(from)}` : `الآيات ${toArabicNum(from)}–${toArabicNum(to)}`}`
}

/** Any ayah of the mushaf, for the ones the reader picks. */
export function mushafAyah(surah: number, from: number, to = from): AyahSource | null {
  // Read on first use: the whole mushaf, which only a few of these pages need.
  const book = require('../../assets/quran-simple.json') as string[][]
  const ayat = (book[surah - 1] ?? []).slice(from - 1, to).map((x) => x.replace(/^۞\s*/, ''))
  if (from < 1 || ayat.length !== to - from + 1) return null
  return { kind: 'ayah', surah, from, to, ayat, cite: ayahPlace(surah, from, to), href: `/quran/${surah}?ayah=${from}` }
}

export function sourceOf(ref: Ref): Source | null {
  const [kind, a, b = ''] = ref.split(':')
  switch (kind) {
    case 'q': {
      const [from, to = from] = b.split('-').map(Number)
      const surah = Number(a)
      const ayat = q[ref]
      return ayat ? { kind: 'ayah', surah, from, to, ayat, cite: ayahPlace(surah, from, to), href: `/quran/${surah}?ayah=${from}` } : null
    }
    case 'r':
      return r[ref] ? { kind: 'hadith', text: r[ref], cite: `رياض الصالحين · حديث ${toArabicNum(a)}` } : null
    case 'n': {
      const h = HADITHS[Number(a) - 1]
      return h ? { kind: 'hadith', text: h.text, cite: `الأربعون النووية · ${h.title}`, href: `/hadith/${h.index}` } : null
    }
    case 'u': {
      const s = sunnahById(Number(a))
      return s ? { kind: 'hadith', text: s.text, cite: refText(s), href: `/sunan/${s.n}` } : null
    }
    case 's': {
      const part = SEERAH[Number(a)]?.sections[Number(b)]
      return part ? { kind: 'story', title: part.title, paragraphs: part.paragraphs, cite: SEERAH_SOURCE, href: `/seerah/${a}` } : null
    }
    case 'c': {
      const i = SAHABA.findIndex((x) => x.id === a)
      const part = SAHABA[i]?.sections[Number(b)]
      return part ? { kind: 'story', title: part.title, paragraphs: part.paragraphs, cite: SAHABA_SOURCE, href: `/sahaba/${i}` } : null
    }
    default: return null
  }
}

/** Whole days since a fixed one: what turns the daily pages over. */
export function dayNumber(d = new Date()) {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
}
