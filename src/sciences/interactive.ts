import { useSciences } from '@/store/sciences'
import type { Evidence, Lesson } from './types'
export type { Journey } from './types'

/**
 * The interactive reader's own page: calm and grave, the text first. Two
 * palettes — day on warm paper, night on deep blue-grey — and nothing else.
 */
export const SCI_DAY = {
  bg: '#F8F2E4',
  /** The backdrop's far end and its two glows, under the glass. */
  bg2: '#EAE6F2',
  glowA: '#E3BE6A',
  glowB: '#7F9BD6',
  glowAlphaA: 0.42,
  glowAlphaB: 0.3,
  text: '#24262D',
  muted: '#4E4F55',
  /** Frosted glass: translucent, with a bright edge. */
  card: 'rgba(255,255,255,0.58)',
  edge: 'rgba(255,255,255,0.95)',
  primary: '#1F4287',
  onPrimary: '#FFFFFF',
  ayah: '#6A4708',
  gold: '#C9A24B',
  /** Gold for words: the fill above does not clear 3:1 on paper. */
  goldText: '#6A4708',
  /** The chapter's close sits on its own faint band. */
  band: 'rgba(31,66,135,0.06)',
  line: 'rgba(36,38,45,0.12)',
  control: 'rgba(36,38,45,0.45)',
  soft: 'rgba(31,66,135,0.10)',
  lit: 'rgba(233,190,80,0.55)',
  wrong: '#8A3022',
  scrim: 'rgba(0,0,0,0.45)',
}

export const SCI_NIGHT: typeof SCI_DAY = {
  bg: '#1C2029',
  bg2: '#121A2E',
  glowA: '#C9A24B',
  glowB: '#3E63B8',
  glowAlphaA: 0.24,
  glowAlphaB: 0.36,
  text: '#E6E2D8',
  muted: '#C2C3C7',
  card: 'rgba(255,255,255,0.075)',
  edge: 'rgba(255,255,255,0.16)',
  primary: '#A9C3F2',
  onPrimary: '#1C2029',
  ayah: '#E9CF94',
  gold: '#E9CF94',
  goldText: '#E9CF94',
  band: 'rgba(169,195,242,0.06)',
  line: 'rgba(230,226,216,0.14)',
  control: 'rgba(230,226,216,0.5)',
  soft: 'rgba(169,195,242,0.14)',
  lit: 'rgba(233,207,148,0.3)',
  wrong: '#E8A598',
  scrim: 'rgba(0,0,0,0.6)',
}

/**
 * «سراج»: night read by lamplight — warm browns and amber, easier on the
 * eye before sleep than the blue night.
 */
export const SCI_LAMP: typeof SCI_DAY = {
  bg: '#231A12',
  bg2: '#1A130D',
  glowA: '#C98A3E',
  glowB: '#8A4E2A',
  glowAlphaA: 0.22,
  glowAlphaB: 0.3,
  text: '#EADBC4',
  muted: '#C8B79E',
  card: 'rgba(255,236,210,0.07)',
  edge: 'rgba(255,230,200,0.15)',
  primary: '#E6B877',
  onPrimary: '#231A12',
  ayah: '#F0D29A',
  gold: '#D9A35A',
  goldText: '#E8C48A',
  band: 'rgba(230,184,119,0.06)',
  line: 'rgba(234,219,196,0.14)',
  control: 'rgba(234,219,196,0.5)',
  soft: 'rgba(230,184,119,0.14)',
  lit: 'rgba(240,210,154,0.28)',
  wrong: '#F0A894',
  scrim: 'rgba(0,0,0,0.6)',
}

export type SciLook = typeof SCI_DAY
export type SciPage = 'day' | 'night' | 'lamp'

/**
 * Each chapter's own light behind the glass: two glows, by its order. Every
 * pair keeps the text above it at 4.5:1 or more on the day and night pages.
 */
const CHAPTER_GLOWS: [string, string][] = [
  ['#E3BE6A', '#7F9BD6'], ['#8CC6A0', '#E3BE6A'], ['#7EC4C1', '#E3BE6A'], ['#E6A6A0', '#7F9BD6'],
  ['#B6A3DE', '#E3BE6A'], ['#B9C57A', '#7EC4C1'], ['#8EC1E8', '#E3BE6A'], ['#E2C79A', '#8CC6A0'],
  ['#EBB08F', '#7F9BD6'], ['#9AD4B8', '#B6A3DE'], ['#EFC27A', '#E6A6A0'], ['#8F9BE0', '#E3BE6A'],
]

const mixHex = (a: string, b: string, t: number) =>
  '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)
    .toString(16).padStart(2, '0')).join('')

/** The look with a chapter's glows in it. The lamp keeps its own warm light. */
export function withChapter(c: SciLook, order: number): SciLook {
  if (c === SCI_LAMP) return c
  const [a, b] = CHAPTER_GLOWS[(Math.max(order, 1) - 1) % CHAPTER_GLOWS.length]
  // At night a glow is drawn darker, so it lights the page without paling the text.
  return c === SCI_NIGHT
    ? { ...c, glowA: mixHex(a, '#1C2029', 0.35), glowB: mixHex(b, '#1C2029', 0.35) }
    : { ...c, glowA: a, glowB: b }
}

/** A glass surface: the frosted fill and its light edge. */
export const glass = (c: SciLook) => ({ backgroundColor: c.card, borderColor: c.edge, borderWidth: 1 })

export function useSciLook(): SciLook {
  const page = useSciPage()
  return page === 'lamp' ? SCI_LAMP : page === 'night' ? SCI_NIGHT : SCI_DAY
}

/** Which page the reader chose: day, night or «سراج». */
export function useSciPage(): SciPage {
  return useSciences((s) => (s.night ? (s.lamp ? 'lamp' : 'night') : 'day'))
}

export const SCI_FONTS = {
  body: 'Amiri-Regular',
  bodyBold: 'Amiri-Bold',
  quran: 'AmiriQuran-Regular',
  ui: 'Cairo-Regular',
  uiMedium: 'Cairo-Medium',
  uiBold: 'Cairo-Bold',
}

/* ───────────────────────────── the book's own words ─────────────────────────────
 * Everything below is quoted from the book as it stands — the links from a
 * word to its evidence, the short meanings and the exercises —
 * nothing written for it. Where the book has no text for a part, the part
 * says «[نص يُراجع]» until it is supplied.
 */

/** A word in «المتن» that opens its evidence. */
export interface WordLink {
  text: string
  /** Index into the lesson's evidence. */
  evidence: number
}

/** «ابنِ الدليل»: the ayah, three meanings, and why each is or isn't it. */
export interface BuildExercise {
  /** Index into the lesson's evidence: the ayah asked about. */
  evidence: number
  /** The ayah split in words, as the evidence quotes it. */
  words: string[]
  /** The words the meaning is taken from, by index. */
  lit: number[]
  choices: {
    id: string
    text: string
    right?: boolean
    /** Why it is not what the ayah says. */
    why?: string
    /** A true statement whose evidence is another text: where to find it. */
    elsewhere?: { lesson: string; evidence: number }
  }[]
  /** «كيف وصلنا للمعنى؟» */
  how: string[]
}

export interface BookInteractive {
  links: Record<string, WordLink[]>
  /** A short meaning under an evidence, `<lessonId>#<index>`. */
  meanings: Record<string, string>
  build: Record<string, BuildExercise>
}

const AN_NAML_65 = ['قُل', 'لَّا', 'يَعۡلَمُ', 'مَن', 'فِي', 'ٱلسَّمَٰوَٰتِ', 'وَٱلۡأَرۡضِ', 'ٱلۡغَيۡبَ', 'إِلَّا', 'ٱللَّهُ']

const AQEEDAH: BookInteractive = {
  links: {
    'ch01-l02': [{ text: 'بخبر من الله ورسوله', evidence: 0 }],
    'ch01-l03': [{ text: 'ستة أركان', evidence: 0 }],
  },
  meanings: {
    'ch01-l02#0': 'فالغيب لا نعرف تفاصيله بالتخمين، بل بخبر من الله ورسوله.',
    'ch01-l03#0': 'جاءت الأركان الستة مجتمعة في حديث جبريل المشهور. والإيمان بالله هو أصلها، والخمسة الباقية متفرعة عنه؛ ولهذا لا يصح أن تؤمن ببعضها وتنكر بعضها.',
    'ch01-l03#1': 'فالإسلام كجسد البناء، والإيمان أساسه، والإحسان جماله وإتقانه.',
  },
  build: {
    'ch01-l02': {
      evidence: 0,
      words: AN_NAML_65,
      lit: [1, 2, 7, 8, 9],
      choices: [
        { id: 'a', text: 'الغيب لا نعرف تفاصيله بالتخمين', right: true },
        {
          id: 'b',
          text: 'أركان الإيمان ستة',
          why: 'معلومة صحيحة، لكن هذه الآية ليست دليلها. دليلها حديث جبريل.',
          elsewhere: { lesson: 'ch01-l03', evidence: 0 },
        },
        {
          id: 'c',
          text: 'كل كلام مؤثر عن الدين فهو صحيح، خاصة إذا انتشر.',
          why: 'الانتشار ليس دليلا. اسأل دائما: ما الدليل؟ وهل صح؟ وكيف فهمه أهل العلم؟',
        },
      ],
      how: [
        'للعقل دور مهم: يدل على وجود الخالق وعلى صدق الرسول، ويفهم النصوص ويتدبرها. لكنه لا يستقل بمعرفة تفاصيل الغيب، كصفة الجنة وأحداث القيامة.',
        '[نص يُراجع: بيان وجه الدلالة من ألفاظ الآية]',
      ],
    },
  },
}

const NONE: BookInteractive = { links: {}, meanings: {}, build: {} }
const BY_BOOK: Record<string, BookInteractive> = { aqeedah: AQEEDAH }

export function interactiveFor(book: string): BookInteractive {
  return BY_BOOK[book] ?? NONE
}

/** «المتن» cut at its linked words, so each can be pressed. */
export function splitLinks(text: string, links: WordLink[] = []) {
  type Part = { text: string; evidence?: number }
  let parts: Part[] = [{ text }]
  for (const l of links) {
    parts = parts.flatMap((p) => {
      if (p.evidence !== undefined) return [p]
      const at = p.text.indexOf(l.text)
      if (at < 0) return [p]
      return [
        { text: p.text.slice(0, at) },
        { text: l.text, evidence: l.evidence },
        { text: p.text.slice(at + l.text.length) },
      ].filter((x) => x.text.length > 0)
    })
  }
  return parts
}

/** The text an evidence shows: an ayah vocalized when the book has it. */
export function evidenceText(e: Evidence) {
  return e.type === 'quran' ? e.textVocalized ?? e.text : e.text
}

/** «الفكرة»: one lesson, with its three layers present or not. */
export function hasExplain(l: Lesson) {
  return !!(l.story?.length || l.explanation?.length || l.deeper || l.misconception || l.comparison)
}

/** A line of a lesson's story, as a dialogue: who says it, or the narrator. */
export interface StoryLine {
  who: 'hassan' | 'essam' | 'narrator'
  text: string
}

/**
 * The story read as a dialogue between الحسن and الشيخ عصام. A line that
 * names its speaker («قال الحسن»، «قال الشيخ») is his; a bare «قال» answers
 * whoever spoke last; a line without «قال» is told by the narrator. The
 * words are the book's, unchanged.
 */
export function storyDialogue(lines: string[]): StoryLine[] {
  let last: StoryLine['who'] = 'essam'
  const other = (w: StoryLine['who']) => (w === 'hassan' ? 'essam' : 'hassan')
  const named = (head: string): StoryLine['who'] | null =>
    /الشيخ|عصام/.test(head) ? 'essam' : /الحسن/.test(head) ? 'hassan' : null
  return lines.map((text) => {
    // Speech is what follows a colon near the start: «قال الشيخ:», «ابتسم الشيخ:».
    const colon = text.indexOf(':')
    if (colon < 0 || colon > 70) return { who: 'narrator' as const, text }
    const head = text.slice(0, colon)
    const who: StoryLine['who'] =
      named(head) ?? (/^ف?(قال|سأل|أجاب|رد)/.test(text) ? other(last) : last)
    last = who
    // «قال الشيخ: … قال: لا.» — the line ends in another voice.
    const again = text.slice(colon + 1).match(/([^.؟!:]{0,30})قال[^:]{0,12}:/)
    if (again) last = named(again[0]) ?? other(who)
    return { who, text }
  })
}

/* ───────────── the book's glossary in its text ───────────── */

export interface Term { term: string; definition: string }
export interface GlossPart { text: string; term?: Term }

const LETTER = /[\u0621-\u064A]/
/** The one-letter words Arabic joins to the next: و، ب، ف، ل، ك. */
const JOINED = /[وبفلك]/

/**
 * Cuts a paragraph at the glossary's terms, each marked once only — `used`
 * carries the terms already marked earlier in the lesson. A term counts as
 * a whole word, or with a joined letter before it (بالعقيدة، والغيب).
 */
export function glossSplit(text: string, terms: Term[], used: Set<string>): GlossPart[] {
  const hits: { at: number; len: number; t: Term }[] = []
  const longest = [...terms].sort((a, b) => b.term.length - a.term.length)
  for (const t of longest) {
    if (used.has(t.term)) continue
    for (let from = 0; ;) {
      const at = text.indexOf(t.term, from)
      if (at < 0) break
      const end = at + t.term.length
      const before = at === 0 || !LETTER.test(text[at - 1]) ||
        (JOINED.test(text[at - 1]) && (at === 1 || !LETTER.test(text[at - 2])))
      const after = end >= text.length || !LETTER.test(text[end])
      const free = !hits.some((h) => at < h.at + h.len && h.at < end)
      if (before && after && free) {
        hits.push({ at, len: t.term.length, t })
        used.add(t.term)
        break
      }
      from = at + 1
    }
  }
  if (!hits.length) return [{ text }]
  hits.sort((a, b) => a.at - b.at)
  const parts: GlossPart[] = []
  let i = 0
  for (const h of hits) {
    if (h.at > i) parts.push({ text: text.slice(i, h.at) })
    parts.push({ text: text.slice(h.at, h.at + h.len), term: h.t })
    i = h.at + h.len
  }
  if (i < text.length) parts.push({ text: text.slice(i) })
  return parts
}
