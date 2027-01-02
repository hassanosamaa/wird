import raw from '../assets/sunan.json'
import { normalizeAr } from '@/data'
import { SUNAN_META, type Slot, type SunnahMeta } from '@/sunanMeta'
import type { IconName } from '@/components/Icons'

/**
 * «أحيِ سنة»: a hundred sunan, each with its hadith as the source gives it,
 * one line on doing it, and the hour or the occasion it belongs to. One is
 * put forward each day (see sunnahDay.ts); each done plants in the garden.
 */
export type SectionKey = 'sleep' | 'prayer' | 'fasting' | 'travel' | 'food' | 'dhikr' | 'misc'

export interface SunnahSection { key: SectionKey; title: string; icon: IconName; from: number; to: number }

export const SUNAN_SECTIONS: SunnahSection[] = [
  { key: 'sleep', title: 'النوم', icon: 'moon', from: 1, to: 5 },
  { key: 'prayer', title: 'الوضوء والصلاة', icon: 'mosque', from: 6, to: 35 },
  { key: 'fasting', title: 'الصيام', icon: 'fast', from: 36, to: 43 },
  { key: 'travel', title: 'السفر', icon: 'travel', from: 44, to: 47 },
  { key: 'food', title: 'اللباس والطعام', icon: 'food', from: 48, to: 57 },
  { key: 'dhikr', title: 'الذكر والدعاء', icon: 'beads', from: 58, to: 73 },
  { key: 'misc', title: 'سنن متنوعة', icon: 'heart', from: 74, to: 100 },
]

export interface Sunnah {
  n: number
  title: string
  /** The name on a card. */
  name: string
  text: string
  ref: string
  note?: string
  section: SectionKey
  meta: SunnahMeta
}

export const SUNAN_TITLE = 'أحيِ سنة'

export const SUNAN: Sunnah[] = (raw as { n: number; title: string; text: string; ref: string; note?: string }[]).map((s) => ({
  ...s,
  name: SUNAN_META[s.n].short ?? s.title,
  section: SUNAN_SECTIONS.find((x) => s.n >= x.from && s.n <= x.to)!.key,
  meta: SUNAN_META[s.n],
}))

export const sunnahById = (n: number): Sunnah | undefined => SUNAN[n - 1]
export const sunanOf = (key: SectionKey) => SUNAN.filter((s) => s.section === key)

const SLOT_LABEL: Record<Slot, string | null> = {
  any: null,
  wake: 'أول ما تصحى',
  postFajr: 'بعد الفجر',
  morning: 'الصبح',
  duha: 'وقت الضحى',
  iftar: 'وقت المغرب',
  night: 'بالليل',
  sleep: 'قبل النوم',
  suhoor: 'قبل الفجر',
  fridayMorning: 'قبل صلاة الجمعة',
  fridayAsr: 'بعد عصر الجمعة',
  eidMorning: 'صباح العيد',
  fast: null,
}

const SEASON_LABEL = {
  friday: 'الجمعة', ramadan: 'رمضان', lastTen: 'العشر الأواخر', eid: 'العيد', eidFitr: 'عيد الفطر', shawwal: 'شوال',
  whiteDays: 'الأيام البيض', arafah: 'يوم عرفة', ashura: 'يوم عاشوراء', tenDays: 'عشر ذي الحجة',
} as const

/** «طبّقتها ٣ مرات», or that it is still to be done. */
export const appliedText = (count: number | undefined) =>
  !count ? 'لسه ما طبّقتهاش'
    : count === 1 ? 'طبّقتها مرة' : count === 2 ? 'طبّقتها مرتين'
      : `طبّقتها ${toArabicNum(count)} ${count < 11 ? 'مرات' : 'مرة'}`

/** When it is done, in a few words: its hour, its season, or what brings it. */
export function whenOf(s: Sunnah): string {
  const { slot = 'any', season, occasion } = s.meta
  return occasion ?? SLOT_LABEL[slot] ?? (season ? SEASON_LABEL[season] : 'أي وقت')
}

const HAY = SUNAN.map((s) => normalizeAr(`${s.title} ${s.name} ${s.meta.how} ${s.text}`))

export function searchSunan(query: string): Sunnah[] {
  const words = normalizeAr(query).split(' ').filter(Boolean)
  return words.length ? SUNAN.filter((_, i) => words.every((w) => HAY[i].includes(w))) : []
}

export function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The source as the reader reads it, its numbers in Arabic-Indic digits. */
export const refText = (s: Sunnah) => toArabicNum(s.ref)

/** ٥١٠ → «٨:٣٠ ص». */
export function clockText(minute: number) {
  const m = ((minute % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  return toArabicNum(`${h % 12 || 12}:${String(m % 60).padStart(2, '0')}`) + (h < 12 ? ' ص' : ' م')
}
