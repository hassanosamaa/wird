import { useSciences } from '@/store/sciences'
import type { Evidence, Lesson } from './types'

/**
 * The interactive reader's own page: calm and grave, the text first. Two
 * palettes — day on warm paper, night on deep blue-grey — and nothing else.
 */
export const SCI_DAY = {
  bg: '#F8F2E4',
  text: '#24262D',
  muted: '#595A60',
  card: '#EDE4CF',
  primary: '#1F4287',
  onPrimary: '#FFFFFF',
  ayah: '#6A4708',
  gold: '#C9A24B',
  line: 'rgba(36,38,45,0.12)',
  control: 'rgba(36,38,45,0.45)',
  soft: 'rgba(31,66,135,0.10)',
  lit: 'rgba(233,190,80,0.55)',
  wrong: '#9A3B2E',
  scrim: 'rgba(0,0,0,0.45)',
}

export const SCI_NIGHT: typeof SCI_DAY = {
  bg: '#1C2029',
  text: '#E6E2D8',
  muted: '#B3B4B8',
  card: '#282E3A',
  primary: '#A9C3F2',
  onPrimary: '#1C2029',
  ayah: '#E9CF94',
  gold: '#E9CF94',
  line: 'rgba(230,226,216,0.14)',
  control: 'rgba(230,226,216,0.5)',
  soft: 'rgba(169,195,242,0.14)',
  lit: 'rgba(233,207,148,0.3)',
  wrong: '#E8A598',
  scrim: 'rgba(0,0,0,0.6)',
}

export type SciLook = typeof SCI_DAY

export function useSciLook(): SciLook {
  return useSciences((s) => s.night) ? SCI_NIGHT : SCI_DAY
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
 * Everything below is quoted from the book as it stands — the opening, the
 * links from a word to its evidence, the short meanings and the exercises —
 * nothing written for it. Where the book has no text for a part, the part
 * says «[نص يُراجع]» until it is supplied.
 */

/** The scroll-driven opening of a book: look, think, believe, reflect. */
export interface Journey {
  /** Shown in the bar over every scene. */
  title: string
  look: {
    /** The ayah lit word by word over the dark ground. */
    words: string[]
    reference: string
    /** What ties the ayah to the sky the reader just watched turn. */
    line: string
  }
  think: { title: string; text: string }
  believe: {
    title: string
    /** Each pillar: its name on the column, its name in full, one line. */
    pillars: { short: string; name: string; line: string }[]
    done: string
    doneSource: string
  }
  reflect: string
  /** The lesson «تابع إلى الدرس» opens. */
  firstLesson: string
}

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
  journey?: Journey
  links: Record<string, WordLink[]>
  /** A short meaning under an evidence, `<lessonId>#<index>`. */
  meanings: Record<string, string>
  build: Record<string, BuildExercise>
}

const AN_NAML_65 = ['قُل', 'لَّا', 'يَعۡلَمُ', 'مَن', 'فِي', 'ٱلسَّمَٰوَٰتِ', 'وَٱلۡأَرۡضِ', 'ٱلۡغَيۡبَ', 'إِلَّا', 'ٱللَّهُ']

const AQEEDAH: BookInteractive = {
  journey: {
    title: 'الباب الأول: ما هي العقيدة؟',
    look: {
      words: AN_NAML_65,
      reference: 'سورة النمل: ٦٥',
      line: 'بالحس والعقل تنظر في الكون فتعرف أن له خالقا. فالغيب لا نعرف تفاصيله بالتخمين، بل بخبر من الله ورسوله.',
    },
    think: {
      title: 'لماذا أبدأ بالعقيدة أصلا؟',
      text: 'كل إنسان له عقيدة، حتى من يقول إنه لا يؤمن بشيء؛ لأنه يحمل في داخله جوابا ما عن أصل الكون ومعنى الحياة ومصيره بعد الموت. فالسؤال ليس: هل لك عقيدة؟ بل: هل عقيدتك صحيحة، وهل تعرف دليلها؟',
    },
    believe: {
      title: 'أركان الإيمان ستة، وهي قصة واحدة مترابطة.',
      pillars: [
        { short: 'الله', name: 'الإيمان بالله', line: 'الله خلقك لغاية' },
        { short: 'الملائكة', name: 'وملائكته', line: 'وأرسل ملكا' },
        { short: 'الكتب', name: 'وكتبه', line: 'بكتاب' },
        { short: 'الرسل', name: 'ورسله', line: 'إلى رسول ليدلك عليها' },
        { short: 'اليوم الآخر', name: 'واليوم الآخر', line: 'ثم يحاسبك في اليوم الآخر' },
        { short: 'القدر', name: 'والقدر خيره وشره', line: 'وكل ذلك بعلمه وتقديره' },
      ],
      done: 'جاءت الأركان الستة مجتمعة في حديث جبريل المشهور.',
      doneSource: 'صحيح مسلم، حديث جبريل',
    },
    reflect: 'ما الشيء الذي أؤمن به يقينا، ويظهر أثره في تصرفاتي؟',
    firstLesson: 'ch01-l01',
  },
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
