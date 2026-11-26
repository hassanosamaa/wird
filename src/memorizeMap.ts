import { SURAH_NAMES } from '@/api'
import AYAH_COUNTS from '@/data/ayahCounts.json'
import JUZ_STARTS from '@/data/juzStarts.json'
import type { MemorizePlan } from '@/store/memorize'

/**
 * The thematic division of the mushaf (`quran_memorization_sections.json`)
 * and the cross-surah links between those sections (`related_map.json`).
 *
 * Both files are large, so they are only required the first time something
 * asks for them, not when the app boots.
 */

export interface MemSection {
  /** `"<surah>.<n>"`, e.g. `"2.5"` — the key `related_map.json` uses too. */
  id: string
  surah: number
  from: number
  to: number
  ayahCount: number
  title: string
}

interface SectionsFile {
  surahs: {
    surah_number: number
    surah_name: string
    ayah_count: number
    sections: { id: string; from: number; to: number; ayah_count: number; title: string }[]
  }[]
}

interface RelatedFile {
  themes: Record<string, string[]>
  related: Record<string, { id: string; themes: string[] }[]>
}

/** The cover every memorization page wears, the way downloads wears its own. */
export const MEMORIZE_COVER = require('../assets/bgSounds/memorizeBg.jpg')

let bySurah: Map<number, MemSection[]> | null = null
let byId: Map<string, MemSection> | null = null
let related: RelatedFile | null = null
let themesById: Map<string, string[]> | null = null

function loadSections() {
  if (bySurah && byId) return { bySurah, byId }
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const raw = require('../assets/quran_memorization_sections.json') as SectionsFile
  bySurah = new Map()
  byId = new Map()
  for (const s of raw.surahs) {
    const list = s.sections.map((x) => ({
      id: x.id,
      surah: s.surah_number,
      from: x.from,
      to: x.to,
      ayahCount: x.ayah_count,
      title: x.title,
    }))
    bySurah.set(s.surah_number, list)
    for (const sec of list) byId.set(sec.id, sec)
  }
  return { bySurah, byId }
}

function loadRelated() {
  if (related && themesById) return { related, themesById }
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  related = require('../assets/related_map.json') as RelatedFile
  themesById = new Map()
  for (const [theme, ids] of Object.entries(related.themes)) {
    for (const id of ids) {
      const list = themesById.get(id) ?? []
      if (!list.includes(theme)) list.push(theme)
      themesById.set(id, list)
    }
  }
  return { related, themesById }
}

export function sectionsOfSurah(surah: number): MemSection[] {
  return loadSections().bySurah.get(surah) ?? []
}

export function sectionById(id: string): MemSection | undefined {
  return loadSections().byId.get(id)
}

/** The section an ayah falls in. */
export function sectionOfAyah(surah: number, ayah: number): MemSection | undefined {
  return sectionsOfSurah(surah).find((s) => ayah >= s.from && ayah <= s.to)
}

/** Every theme a section is part of, in the file's own order. */
export function themesOfSection(id: string): string[] {
  return loadRelated().themesById.get(id) ?? []
}

/** How many other sections share at least one theme with this one. */
export function relatedCount(id: string): number {
  return loadRelated().related.related[id]?.length ?? 0
}

/** Every theme with the sections it gathers, sorted by surah order. */
export function allThemes(): { name: string; ids: string[] }[] {
  return Object.entries(loadRelated().related.themes).map(([name, ids]) => ({ name, ids }))
}

export function themeSections(theme: string): MemSection[] {
  const ids = loadRelated().related.themes[theme] ?? []
  return ids.map((id) => sectionById(id)).filter((s): s is MemSection => !!s)
}

/* ─────────── the tadabbur layer: how each section leads to the next ─────────── */

export interface SectionFlow {
  next: string
  /** One sentence on what ties this section to the next. */
  relation: string
  /** تمهيد | تفصيل | تعقيب | مقابلة | انتقال | استدلال */
  type: string
}

/** What is known about a surah as a whole: where and when it came down, and its thread. */
export interface SurahInfo {
  place: 'مكية' | 'مدنية'
  nuzul_order: number
  thread?: string
}

interface FlowFile {
  surahs: Record<string, SurahInfo>
  sections: Record<string, { next?: string; relation?: string; type?: string; question?: string; similar?: number }>
}

let flowFile: FlowFile | null = null
function loadFlow(): FlowFile {
  // Built from tadabbur/quran_sections_enriched.json by tadabbur/export_app.py;
  // only reviewed surahs are in it, so most sections simply have no entry.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (!flowFile) flowFile = require('../assets/tadabbur_flow.json') as FlowFile
  return flowFile
}

/** How a section leads on to the next one in its surah, where that has been written. */
export function flowOf(id: string): SectionFlow | null {
  const e = loadFlow().sections[id]
  return e?.next && e.relation && e.type ? { next: e.next, relation: e.relation, type: e.type } : null
}

/** The thread that runs through a whole surah, where it has been written. */
export function surahThread(surah: number): string | null {
  return loadFlow().surahs[String(surah)]?.thread ?? null
}

/** How many ayat a surah has. */
export function ayahCountOf(surah: number): number {
  return COUNTS[surah - 1] ?? 0
}

/** Place and revelation order for every surah; its thread where written. */
export function surahInfo(surah: number): SurahInfo | null {
  return loadFlow().surahs[String(surah)] ?? null
}

/** How many similar-ayat entries (pairs or repeated ayat) touch a section. */
export function similarCountOf(id: string): number {
  return loadFlow().sections[id]?.similar ?? 0
}

/** The question to reflect on for a section, where it has been written. */
export function questionOf(id: string): string | null {
  return loadFlow().sections[id]?.question ?? null
}

export function surahName(n: number): string {
  return SURAH_NAMES[n] ?? `سورة ${n}`
}

/* ─────────── a plan's scope, laid out as surah segments ─────────── */

/** One surah's stretch inside a plan, with where it starts in the plan. */
export interface ScopeSegment {
  surah: number
  from: number
  to: number
  /** 0-based position of `from` among all the plan's ayahs. */
  offset: number
}

const COUNTS = AYAH_COUNTS as number[]
const STARTS = JUZ_STARTS as [number, number][]

export function scopeSegments(plan: MemorizePlan): ScopeSegment[] {
  if (plan.scope === 'surah') {
    return [{ surah: plan.id, from: 1, to: COUNTS[plan.id - 1] ?? 0, offset: 0 }]
  }
  const [s0, a0] = STARTS[plan.id - 1]
  const next = STARTS[plan.id]
  const [s1, a1] = next
    ? next[1] === 1
      ? [next[0] - 1, COUNTS[next[0] - 2]]
      : [next[0], next[1] - 1]
    : [114, COUNTS[113]]
  const out: ScopeSegment[] = []
  let offset = 0
  for (let s = s0; s <= s1; s++) {
    const from = s === s0 ? a0 : 1
    const to = s === s1 ? a1 : COUNTS[s - 1]
    out.push({ surah: s, from, to, offset })
    offset += to - from + 1
  }
  return out
}

export type NodeStatus = 'done' | 'today' | 'upcoming'

export interface PlanNode {
  section: MemSection
  /** The part of the section that is inside the plan (a juz can cut one). */
  from: number
  to: number
  status: NodeStatus
}

export interface PlanBranch {
  surah: number
  nodes: PlanNode[]
}

/**
 * The plan as a tree: each surah in it, and under each the sections it
 * covers, every one marked done / today / upcoming against today's share
 * `[rangeStart, rangeEnd)` (0-based ayah positions within the plan).
 */
export function planTree(
  plan: MemorizePlan, rangeStart: number, rangeEnd: number
): PlanBranch[] {
  return scopeSegments(plan).map((seg) => {
    const nodes: PlanNode[] = []
    for (const sec of sectionsOfSurah(seg.surah)) {
      if (sec.to < seg.from || sec.from > seg.to) continue
      const from = Math.max(sec.from, seg.from)
      const to = Math.min(sec.to, seg.to)
      const start = seg.offset + (from - seg.from)
      const end = seg.offset + (to - seg.from)
      const status: NodeStatus =
        start < rangeEnd && end >= rangeStart ? 'today' : end < rangeStart ? 'done' : 'upcoming'
      nodes.push({ section: sec, from, to, status })
    }
    return { surah: seg.surah, nodes }
  })
}

export function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}
