export type Category = 'quran' | 'hadith' | 'lectures'

export interface AudioItem {
  slug: string
  title: string
  sheikh: string
  category: Category
  parentId: string
  order: number
  duration: string // mm:ss or 'مباشر' for live streams
  size: string // MB
  description: string
  published: boolean
  version: number
  url?: string // real audio URL; if absent, playback is simulated
  /** A recording bundled into the app — a `require(...)` id, played instead of `url` when set. */
  asset?: number
}

export interface Collection {
  id: string
  number: number
  name: string
  description: string
  category: Category
}

export function normalizeAr(s: string): string {
  return s
    .replace(/[ً-ْٰ]/g, '') // tashkeel
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim()
}
