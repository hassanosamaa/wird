import raw from '../assets/names_of_allah.json'

export interface DivineName {
  id: number
  /** The name itself, voweled — "الرَّحْمَنُ". */
  name: string
  transliteration: string
  meaningAr: string
  meaningEn: string
  /** What reciting or reflecting on it is said to bring. */
  virtue: string
}

interface RawName {
  id: number
  name: string
  transliteration: string
  meaning_ar: string
  meaning_en: string
  virtue: string
}

/**
 * The ninety-nine, bundled whole — "من أحصاها دخل الجنة" needs no fetch
 * behind it.
 */
export const NAMES: DivineName[] = (raw as RawName[]).map((n) => ({
  id: n.id,
  name: n.name,
  transliteration: n.transliteration,
  meaningAr: n.meaning_ar,
  meaningEn: n.meaning_en,
  virtue: n.virtue,
}))
