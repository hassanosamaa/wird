import { sectionById, surahName, toArabicNum } from '@/memorizeMap'
import type { IconName } from '@/components/Icons'

/**
 * The six tadabbur indexes (built in tadabbur/, copied to assets/tadabbur_indexes
 * by export_app.py), read lazily — the files are large and only this part of
 * the app needs them.
 *
 * Five of them share one shape here: a list of groups (a name, a prophet, a
 * day, a theme, a state), each holding items that point at a passage of the
 * mushaf. The sixth, the similar ayat, has a screen of its own.
 */

export type IndexKind = 'entities' | 'duas' | 'khatma' | 'timeline' | 'needs'

/** One passage an index points at: a whole section, or a single ayah. */
export interface IndexItem {
  surah: number
  from: number
  to: number
  title: string
  /** A line under the title: why it was chosen, the ayah text, a note. */
  note?: string
  /** Quran text to show in the mushaf face (duas). */
  ayahText?: string
}

export interface IndexGroup {
  key: string
  title: string
  subtitle?: string
  /** Optional tabs inside a group (timeline: the story / other mentions). */
  items: IndexItem[]
  extra?: { label: string; items: IndexItem[] }
}

export interface IndexMeta {
  kind: IndexKind | 'mutashabihat'
  title: string
  hint: string
  icon: IconName
}

export const INDEXES: IndexMeta[] = [
  { kind: 'mutashabihat', title: 'المتشابهات اللفظية', hint: 'آيات متطابقة ومتقاربة، والكلمات التي تفرق بينها', icon: 'repeat' },
  { kind: 'needs', title: 'آيات لحالك', hint: 'حزن، قلق، توبة، ضيق رزق، خوف، شكر، صبر، مرض، فقد', icon: 'heart' },
  { kind: 'duas', title: 'أدعية القرآن', hint: 'الأدعية القرآنية مصنفة بالموضوع', icon: 'salawat' },
  { kind: 'timeline', title: 'قصص الأنبياء بالترتيب', hint: 'من آدم إلى عيسى، ومواضع كل قصة في المصحف', icon: 'book' },
  { kind: 'entities', title: 'الأعلام والأماكن', hint: 'كل اسم ومكان، وأين ذُكر', icon: 'compass' },
  { kind: 'khatma', title: 'ختمة موضوعية', hint: 'المصحف في ٣٠ يومًا بلا قطع لمقطع', icon: 'quranWird' },
]

/* eslint-disable @typescript-eslint/no-var-requires */
const cache: Record<string, unknown> = {}
function load<T>(name: string): T {
  if (!cache[name]) {
    switch (name) {
      case 'entities': cache[name] = require('../assets/tadabbur_indexes/entities_index.json'); break
      case 'duas': cache[name] = require('../assets/tadabbur_indexes/duas_index.json'); break
      case 'khatma': cache[name] = require('../assets/tadabbur_indexes/khatma_plan.json'); break
      case 'timeline': cache[name] = require('../assets/tadabbur_indexes/timeline_prophets.json'); break
      case 'needs': cache[name] = require('../assets/tadabbur_indexes/needs_index.json'); break
      case 'mutashabihat': cache[name] = require('../assets/tadabbur_indexes/mutashabihat_index.json'); break
    }
  }
  return cache[name] as T
}
/* eslint-enable @typescript-eslint/no-var-requires */

interface SectionRef { section: string; surah: number; from: number; to: number; title: string }

const fromRef = (r: SectionRef, note?: string): IndexItem => ({
  surah: r.surah, from: r.from, to: r.to, title: r.title, note,
})

function fromId(id: string, note?: string): IndexItem | null {
  const s = sectionById(id)
  return s ? { surah: s.surah, from: s.from, to: s.to, title: s.title, note } : null
}

const where = (it: { surah: number; from: number; to: number }) =>
  `سورة ${surahName(it.surah)} · ${it.from === it.to ? `آية ${toArabicNum(it.from)}` : `الآيات ${toArabicNum(it.from)}–${toArabicNum(it.to)}`}`

/** Where an item sits in the mushaf, in words. */
export function itemPlace(it: IndexItem): string {
  return where(it)
}

/** The groups of one index, ready for the list screen. */
export function indexGroups(kind: IndexKind, sub?: string): IndexGroup[] {
  switch (kind) {
    case 'entities': {
      const d = load<{ persons: EntRow[]; places: EntRow[] }>('entities')
      const rows = sub === 'places' ? d.places : d.persons
      return rows.map((r) => ({
        key: r.name,
        title: r.name,
        subtitle: `${toArabicNum(r.count)} ${r.count > 10 ? 'موضعًا' : 'مواضع'}`,
        items: r.sections.map((x) => fromRef(x)),
      }))
    }
    case 'duas': {
      const d = load<{ themes: Record<string, DuaRow[]> }>('duas')
      return Object.entries(d.themes).map(([theme, rows]) => ({
        key: theme,
        title: theme === 'غيره' ? 'أدعية أخرى' : `أدعية ${theme === 'كرب' ? 'الكرب' : theme === 'ذرية' ? 'الذرية' : theme === 'رزق' ? 'الرزق' : theme === 'مغفرة' ? 'المغفرة' : 'الهداية'}`,
        subtitle: `${toArabicNum(rows.length)} دعاء`,
        items: rows.map((r) => ({
          surah: r.surah, from: r.ayah, to: r.ayah, title: r.title, ayahText: r.text,
        })),
      }))
    }
    case 'khatma': {
      const d = load<{ plan: KhatmaDay[] }>('khatma')
      return d.plan.map((p) => ({
        key: String(p.day),
        title: `اليوم ${toArabicNum(p.day)}`,
        subtitle: `${p.from.surah_name} ${toArabicNum(p.from.ayah)} ← ${p.to.surah_name} ${toArabicNum(p.to.ayah)} · ${toArabicNum(p.ayat)} آية`,
        items: p.sections.map((id) => fromId(id)).filter((x): x is IndexItem => !!x),
      }))
    }
    case 'timeline': {
      const d = load<{ timeline: Prophet[] }>('timeline')
      return d.timeline.map((p) => ({
        key: p.prophet,
        title: `${toArabicNum(p.order)}. ${p.prophet}`,
        subtitle: [
          p.story.length ? `${toArabicNum(p.story.length)} مقاطع من قصته` : null,
          p.mentions.length ? `${toArabicNum(p.mentions.length)} موضع ذِكر` : null,
          p.note,
        ].filter(Boolean).join(' · '),
        items: p.story.map((x) => fromRef(x)),
        extra: p.mentions.length ? { label: 'مواضع أخرى ذُكر فيها', items: p.mentions.map((x) => fromRef(x)) } : undefined,
      }))
    }
    case 'needs': {
      const d = load<{ states: Record<string, { section: string; why: string }[]> }>('needs')
      return Object.entries(d.states).map(([state, rows]) => ({
        key: state,
        title: state,
        subtitle: `${toArabicNum(rows.length)} مقاطع`,
        items: rows.map((r) => fromId(r.section, r.why)).filter((x): x is IndexItem => !!x),
      }))
    }
  }
}

interface EntRow { name: string; count: number; sections: SectionRef[] }
interface DuaRow extends SectionRef { ayah: number; text: string }
interface KhatmaDay {
  day: number; ayat: number; sections: string[]
  from: { surah_name: string; ayah: number }; to: { surah_name: string; ayah: number }
}
interface Prophet { order: number; prophet: string; note: string | null; story: SectionRef[]; mentions: SectionRef[] }

/* ─────────────────────────── the similar ayat ─────────────────────────── */

export interface AyahRef { ayah: string; surah_name: string; section: string; text: string }
export interface SimilarPair {
  score: number
  level: 'قوي' | 'جزئي'
  a: AyahRef
  b: AyahRef
  only_in_a: string[]
  only_in_b: string[]
}
export interface IdenticalGroup { count: number; ayat: AyahRef[] }

export function mutashabihat(): { identical: IdenticalGroup[]; similar: SimilarPair[] } {
  return load('mutashabihat')
}
