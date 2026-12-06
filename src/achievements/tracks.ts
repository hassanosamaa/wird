import type { Ionicons } from '@expo/vector-icons'
import type { IconName } from '@/components/Icons'
import { POINTS_PER_POUND, TIER_POINTS } from './config'

/**
 * Every medal in the app, as data.
 *
 * A track is one thing that can be counted — istighfar said, days of the five
 * prayers in a row, pages read — and its steps are the counts that win a
 * medal: bronze, silver, gold, elite, and then elite again at each new height
 * for as long as the track goes on. Adding a new kind of medal is adding a
 * track here; the engine, the store and the pages read them as they are.
 */

export type IonName = keyof typeof Ionicons.glyphMap
export interface Glyph { app?: IconName; ion?: IonName }

export type CategoryId =
  | 'dhikr' | 'prayer' | 'qiyam' | 'dua' | 'quran' | 'seerah' | 'hadith' | 'names'
  | 'tafsir' | 'books' | 'fasting' | 'sadaqah' | 'gaze' | 'wird' | 'games' | 'points'

export interface Category { id: CategoryId; name: string; glyph: Glyph; ribbon: string }

export const CATEGORIES: Category[] = [
  { id: 'dhikr', name: 'الأذكار والتسبيح', glyph: { app: 'beads' }, ribbon: '#5B4A8A' },
  { id: 'prayer', name: 'الصلاة', glyph: { app: 'prayers' }, ribbon: '#2F6B45' },
  { id: 'qiyam', name: 'قيام الليل', glyph: { app: 'moon' }, ribbon: '#2B3F6B' },
  { id: 'dua', name: 'الدعاء', glyph: { ion: 'hand-left' }, ribbon: '#6B4A2B' },
  { id: 'quran', name: 'القرآن الكريم', glyph: { app: 'mushaf' }, ribbon: '#2F6B45' },
  { id: 'seerah', name: 'السيرة النبوية', glyph: { app: 'scroll' }, ribbon: '#8A5A2B' },
  { id: 'hadith', name: 'الأحاديث النبوية', glyph: { ion: 'pencil' }, ribbon: '#8A2F35' },
  { id: 'names', name: 'أسماء الله الحسنى', glyph: { app: 'sun' }, ribbon: '#8A6418' },
  { id: 'tafsir', name: 'التفسير', glyph: { app: 'tafsir' }, ribbon: '#2B7A78' },
  { id: 'books', name: 'الكتب', glyph: { app: 'book' }, ribbon: '#3E5C3A' },
  { id: 'fasting', name: 'الصيام', glyph: { app: 'fast' }, ribbon: '#7A4E2B' },
  { id: 'sadaqah', name: 'الصدقة', glyph: { app: 'heart' }, ribbon: '#8A2F5D' },
  { id: 'gaze', name: 'غضّ البصر', glyph: { app: 'eyeOff' }, ribbon: '#4A5A6B' },
  { id: 'wird', name: 'الالتزام بالورد', glyph: { app: 'flame' }, ribbon: '#A0522D' },
  { id: 'games', name: 'الألعاب والمستويات', glyph: { app: 'games' }, ribbon: '#B8892B' },
  { id: 'points', name: 'جامع نقاط ورد', glyph: { ion: 'diamond' }, ribbon: '#1F5F5B' },
]

export const categoryOf = (id: CategoryId) => CATEGORIES.find((c) => c.id === id)!

/** What the number of a track counts, which the pages name: a total, a run, or days in all. */
export type Measure = 'count' | 'run' | 'days' | 'tier' | 'points'

export const MEASURE_NAME: Record<Measure, string> = {
  count: 'إجمالي العدد',
  run: 'أيام متتالية',
  days: 'إجمالي أيام الالتزام',
  tier: 'إنجاز',
  points: 'إجمالي النقاط',
}

/** What a track reads its number from. Built by the engine over the ledger. */
export interface Ctx {
  /** All the values under a prefix added up, each one held to `cap` if given. */
  sum: (prefix: string, cap?: number) => number
  /** Days under a prefix whose value reached `min`. */
  days: (prefix: string, min?: number) => number
  /** The longest run of days in a row under a prefix whose value reached `min`. */
  run: (prefix: string, min?: number) => number
  /** Entries under a prefix. */
  keys: (prefix: string) => number
  /** A best kept by the ledger: the most it ever reached. */
  best: (key: string) => number
  /** The games, from their own store. */
  games: { worlds: Record<string, number>; journey: number; levels: Record<number, number>; passed: number }
  /** Points won by every medal outside «جامع نقاط ورد», over all time. */
  lifetime: number
}

export interface Track {
  id: string
  cat: CategoryId
  /** The medal's name, without its tier. */
  name: string
  /** One line on how it is won. */
  how: string
  /** Why a medal of it was won, «{n}» standing for the step's number. */
  did?: string
  unit: string
  measure: Measure
  steps: number[]
  /**
   * Past the last step, the next one. Absent: the track ends at its last
   * step. The default for the counted ones carries on half as far again.
   */
  endless?: boolean
  grow?: (last: number) => number
  /** A name for a step of its own, where the step has one. */
  names?: string[]
  /** Points for each step, where they differ from the tier's. */
  points?: number[]
  /**
   * Whether its medals can be given up for charity. Off for worship the app
   * cannot see and the reader only ticks: fasting, sadaqah, the gaze.
   */
  paid: boolean
  value: (c: Ctx) => number
  /** Shown on its own page rather than among all medals: the hundred game levels. */
  hidden?: boolean
  glyph?: Glyph
}

/** Rounded to two figures, so a medal asks for 150,000 rather than 151,875. */
function nice(n: number): number {
  const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1))
  return Math.round(n / p) * p
}

export function threshold(t: Track, k: number): number | null {
  if (k < t.steps.length) return t.steps[k]
  if (!t.endless) return null
  let last = t.steps[t.steps.length - 1]
  for (let i = t.steps.length; i <= k; i++) last = t.grow ? t.grow(last) : nice(last * 1.5)
  return last
}

const ORDINAL = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر']

/** «برونزي», «فضي», «ذهبي», «النخبة», then «النخبة – المستوى الثاني» and on. */
export function tierName(k: number): string {
  if (k < 3) return ['برونزي', 'فضي', 'ذهبي'][k]
  if (k === 3) return 'النخبة'
  const n = k - 2
  return `النخبة – المستوى ${ORDINAL[n] ?? toArabicNum(n)}`
}

/** Which metal a step is struck in: 1 bronze, 2 silver, 3 gold, 4 elite. */
export const metalOf = (k: number) => Math.min(4, k + 1)
/** The elite level written on the medal, from the second on. */
export const eliteLevel = (k: number) => (k >= 4 ? k - 2 : 0)

export function medalName(t: Track, k: number): string {
  const own = t.names?.[k]
  if (own) return own
  // Past its own names, an endless track carries the last one up a level at a time.
  if (t.names && k >= t.names.length && t.names[t.names.length - 1]) {
    const n = k - t.names.length + 2
    return `${t.names[t.names.length - 1]} – المستوى ${ORDINAL[n] ?? toArabicNum(n)}`
  }
  return `${t.name} · ${tierName(k)}`
}

export function pointsOf(t: Track, k: number): number {
  const p = t.points?.[k] ?? TIER_POINTS[Math.min(k, TIER_POINTS.length - 1)]
  // A medal for charity is never worth less than a pound.
  return t.paid ? Math.max(POINTS_PER_POUND, p) : p
}

/** Pounds a step is worth to charity: nothing for the tracks that are not paid. */
export function poundsOf(t: Track, k: number): number {
  return t.paid ? pointsOf(t, k) / POINTS_PER_POUND : 0
}

export function toArabicNum(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** 12500 → «١٢٬٥٠٠». */
export function fmt(n: number): string {
  const whole = Math.round(n * 10) / 10
  const [i, f] = String(whole).split('.')
  return toArabicNum(i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')).replace(/,/g, '٬') + (f ? '٫' + toArabicNum(f) : '')
}

// ── the tracks ───────────────────────────────────────────────────────────

const RUN = [7, 30, 100, 365]

/** A dhikr on the beads: its count, a day holding at most the cap. */
const dhikr = (id: string, name: string, glyph: Glyph, steps = [1000, 5000, 10000, 20000, 30000, 50000, 100000]): Track => ({
  id: `dhikr-${id}`, cat: 'dhikr', name, unit: 'مرة', measure: 'count', steps, endless: true, paid: true, glyph,
  how: `قول «${name.replace('وسام ', '')}» على السبحة. اليوم بيتحسب لحد ١٬٠٠٠ مرة`,
  value: (c) => c.sum(`dhikr:${id}:`, 1000),
})

/** Days a task of the wird was ticked: in all, and in a row. */
function daily(id: string, cat: CategoryId, name: string, task: string, paid: boolean, glyph: Glyph | undefined, total: number[], run = RUN): Track[] {
  return [
    {
      id: `${id}-days`, cat, name, unit: 'يوم', measure: 'days', steps: total, endless: true, paid, glyph,
      how: `كل يوم تعلّم فيه «${task}» في وردك بيتحسب، حتى لو مش ورا بعض`,
      did: `علّمت «${task}» في وردك {n} يوم`,
      value: (c) => c.days(`done:${id}:`),
    },
    {
      id: `${id}-run`, cat, name: `${name} المتصل`, unit: 'يوم ورا بعض', measure: 'run', steps: run, endless: true, paid, glyph,
      how: `علّم «${task}» في وردك أيام ورا بعض من غير ما تقطع`,
      did: `علّمت «${task}» في وردك {n} يوم ورا بعض`,
      value: (c) => c.run(`done:${id}:`),
    },
  ]
}

const POINT_NAMES = [
  'وسام جامع النقاط البرونزي', 'وسام جامع النقاط الفضي', 'وسام جامع النقاط الذهبي',
  'وسام المحترف', 'وسام النخبة', 'وسام النخبة المتقدم',
  'وسام أسطورة ورد', 'وسام أسطورة ورد المتقدم', 'وسام أسطورة ورد الأبدي',
]

export const LEVEL_COUNT = 210
/** The map's gates in order (games/road), named here to keep the medals free of the games. */
const MAP_GATES = ['جزيرة القرآن', 'باب التجويد', 'الأنبياء', 'السيرة', 'الحديث', 'العبادات', 'التحدّي الأخير']

export const TRACKS: Track[] = [
  // الأذكار والتسبيح
  dhikr('istighfar', 'وسام الاستغفار', { app: 'astaghfirullah' }),
  {
    id: 'istighfar-run', cat: 'dhikr', name: 'وسام الاستغفار المتصل', unit: 'يوم ورا بعض', measure: 'run', steps: RUN, endless: true, paid: true,
    glyph: { app: 'astaghfirullah' }, how: 'استغفر ١٠٠ مرة على الأقل في اليوم، أيام ورا بعض', value: (c) => c.run('dhikr:istighfar:', 100),
  },
  {
    id: 'istighfar-days', cat: 'dhikr', name: 'وسام أيام الاستغفار', unit: 'يوم', measure: 'days', steps: [30, 100, 365], endless: true, paid: true,
    glyph: { app: 'astaghfirullah' }, how: 'كل يوم تستغفر فيه ١٠٠ مرة على الأقل', value: (c) => c.days('dhikr:istighfar:', 100),
  },
  dhikr('subhan', 'وسام التسبيح', { app: 'beads' }),
  dhikr('hamd', 'وسام التحميد', { app: 'beads' }),
  dhikr('akbar', 'وسام التكبير', { app: 'beads' }),
  dhikr('tahlil', 'وسام التهليل', { app: 'tahlil' }),
  dhikr('hawqala', 'وسام الحوقلة', { app: 'hawqala' }),
  dhikr('salawat', 'وسام الصلاة على النبي ﷺ', { app: 'salawat' }),
  {
    id: 'beads-total', cat: 'dhikr', name: 'وسام الذاكر', unit: 'تسبيحة', measure: 'count', steps: [10000, 50000, 100000, 250000, 500000], endless: true, paid: true,
    glyph: { app: 'beads' }, how: 'كل الأذكار على السبحة مع بعض. اليوم بيتحسب لحد ٣٬٠٠٠', value: (c) => c.sum('beads:', 3000),
  },
  {
    id: 'beads-run', cat: 'dhikr', name: 'وسام السبحة المتصل', unit: 'يوم ورا بعض', measure: 'run', steps: RUN, endless: true, paid: true,
    glyph: { app: 'beads' }, how: 'سبّح ١٠٠ مرة على الأقل في اليوم، أيام ورا بعض', value: (c) => c.run('beads:', 100),
  },
  ...daily('morning', 'dhikr', 'وسام أذكار الصباح', 'أذكار الصباح', true, { app: 'adhkarMorning' }, [30, 100, 365]),
  ...daily('evening', 'dhikr', 'وسام أذكار المساء', 'أذكار المساء', true, { app: 'adhkarEvening' }, [30, 100, 365]),

  // الصلاة
  ...daily('prayers', 'prayer', 'وسام المحافظة على الصلوات الخمس', 'الصلوات الخمس', true, { app: 'prayers' }, [30, 100, 365]),
  {
    id: 'fajr-days', cat: 'prayer', name: 'وسام صلاة الفجر', unit: 'يوم', measure: 'days', steps: [30, 100, 365], endless: true, paid: true,
    glyph: { app: 'fajr' }, how: 'كل يوم تعلّم فيه صلاة الفجر في الصلوات الخمس', value: (c) => c.days('fajr:'),
  },
  {
    id: 'fajr-run', cat: 'prayer', name: 'وسام صلاة الفجر المتصل', unit: 'يوم ورا بعض', measure: 'run', steps: RUN, endless: true, paid: true,
    glyph: { app: 'fajr' }, how: 'صلاة الفجر أيام ورا بعض', value: (c) => c.run('fajr:'),
  },
  ...daily('fajr-jamaah', 'prayer', 'وسام الفجر جماعة', 'صلاة الفجر جماعة', true, { app: 'jamaah' }, [10, 40, 100, 365], [7, 30, 100]),
  ...daily('sunnah-prayers', 'prayer', 'وسام السنن الرواتب', 'السنن الرواتب', true, { app: 'mosque' }, [30, 100, 365], [7, 30, 100]),

  // قيام الليل
  ...daily('qiyam', 'qiyam', 'وسام قيام الليل', 'قيام الليل', true, { app: 'moon' }, [10, 40, 100, 365], [7, 30, 100]),

  // الدعاء
  ...daily('dua', 'dua', 'وسام الدعاء', 'الدعاء', true, { ion: 'hand-left' }, [30, 100, 365]),

  // القرآن
  {
    id: 'quran-pages', cat: 'quran', name: 'وسام القارئ', unit: 'صفحة', measure: 'count', steps: [100, 604, 1500, 3000, 6000], endless: true, paid: true,
    glyph: { app: 'read' }, how: 'الصفحات اللي بتقراها من ختمتك في المصحف', value: (c) => c.sum('pages:'),
  },
  {
    id: 'quran-juz', cat: 'quran', name: 'وسام الأجزاء', unit: 'جزء', measure: 'count', steps: [10, 30, 60, 150], endless: true, paid: true,
    glyph: { app: 'mushaf' }, how: 'كل ٢٠ صفحة تقراها جزء', value: (c) => Math.floor(c.sum('pages:') / 20),
  },
  {
    id: 'khatmah', cat: 'quran', name: 'وسام الختمة', unit: 'ختمة', measure: 'count', steps: [1, 3, 10, 20], endless: true, paid: true,
    names: ['وسام الختمة الأولى', 'وسام الختمات الثلاث', 'وسام العشر ختمات', 'وسام النخبة · عشرين ختمة'],
    points: [50, 100, 200, 300],
    glyph: { app: 'quranWird' }, how: 'اقرا المصحف كله في ختمة واحدة', value: (c) => c.keys('khatmah:'),
  },
  ...daily('wird', 'quran', 'وسام ورد القرآن', 'ورد القرآن', true, { app: 'quranWird' }, [30, 100, 365]),
  {
    id: 'memorize-ayat', cat: 'quran', name: 'وسام الحافظ', unit: 'آية', measure: 'count', steps: [50, 300, 1000, 3000, 6236],
    names: [undefined, undefined, undefined, undefined, 'وسام حافظ القرآن كاملًا'] as unknown as string[],
    points: [10, 20, 30, 50, 500],
    paid: true, glyph: { app: 'memorize' }, how: 'الآيات اللي بتحفظها من خطة الحفظ', value: (c) => c.sum('mem:'),
  },
  {
    id: 'memorize-run', cat: 'quran', name: 'وسام الحفظ المتصل', unit: 'يوم ورا بعض', measure: 'run', steps: [7, 30, 100], endless: true, paid: true,
    glyph: { app: 'memorize' }, how: 'احفظ من خطتك أيام ورا بعض', value: (c) => c.run('mem:'),
  },
  {
    id: 'tajweed', cat: 'quran', name: 'وسام التجويد', unit: 'درس', measure: 'count', steps: [5, 15, 30], paid: true,
    glyph: { app: 'mic' }, how: 'خلّص دروس التجويد', value: (c) => c.keys('tajweed:'),
  },

  // السيرة
  {
    id: 'seerah', cat: 'seerah', name: 'وسام محبّ السيرة', unit: 'درس', measure: 'count', steps: [10, 25, 50, 100], endless: true, paid: true,
    how: 'علّم دروس السيرة اللي بتخلّصها', value: (c) => c.best('seerahDone'),
  },
  ...daily('seerah', 'seerah', 'وسام السيرة اليومي', 'السيرة النبوية', true, undefined, [30, 100, 365], [7, 30, 100]).slice(1),

  // الحديث
  {
    id: 'hadith-read', cat: 'hadith', name: 'وسام راوي الحديث', unit: 'حديث', measure: 'count', steps: [10, 20, 40, 80, 120],
    names: [undefined, undefined, 'وسام الأربعين النووية', undefined, undefined] as unknown as string[],
    endless: true, paid: true, how: 'علّم الأحاديث اللي بتقراها من الأربعين النووية', value: (c) => c.best('hadithRead'),
  },
  ...daily('hadith', 'hadith', 'وسام الحديث', 'حديث من الأربعين النووية', true, undefined, [30, 100, 365], [7, 30, 100]),

  // أسماء الله الحسنى
  {
    id: 'names', cat: 'names', name: 'وسام أسماء الله الحسنى', unit: 'اسم', measure: 'count', steps: [33, 66, 99, 198, 297], endless: true, grow: (l) => l + 99, paid: true,
    how: 'اتعلّم الأسماء وعلّمها. بعد التسعة والتسعين، كل مراجعة كاملة وسام', value: (c) => c.best('namesLearned'),
  },
  ...daily('names', 'names', 'وسام مراجعة الأسماء', 'اسم من أسماء الله الحسنى', true, undefined, [30, 100, 365], [7, 30, 100]).slice(1),

  // التفسير
  ...daily('tafsir-ayah', 'tafsir', 'وسام التفسير', 'تفسير آية', true, { app: 'tafsir' }, [10, 30, 100, 365], [7, 30, 100]),

  // الكتب
  ...daily('mybook', 'books', 'وسام جلسات القراءة', 'كتابي', true, { app: 'book' }, [10, 30, 100, 365], [7, 30, 100]),
  {
    id: 'books-done', cat: 'books', name: 'وسام قارئ الكتب', unit: 'كتاب', measure: 'count', steps: [1, 5, 10, 20], endless: true, paid: true,
    names: ['وسام أول كتاب', 'وسام الخمسة كتب', 'وسام العشرة كتب', 'وسام النخبة · عشرين كتاب'], points: [30, 50, 80, 100],
    glyph: { app: 'book' }, how: 'خلّص كل أبواب الكتاب اللي اخترته في «كتابي»', value: (c) => c.best('booksDone'),
  },

  // الصيام والصدقة وغض البصر: يعلّمها القارئ بنفسه، فأوسمتها شرف من غير قيمة تبرع.
  {
    id: 'fasting-days', cat: 'fasting', name: 'وسام الصيام', unit: 'يوم', measure: 'days', steps: [3, 7, 10, 30, 60, 100], endless: true, paid: false,
    glyph: { app: 'fast' }, how: 'كل يوم تعلّم فيه الصيام في وردك', value: (c) => c.days('done:fasting:'),
  },
  ...daily('sadaqah', 'sadaqah', 'وسام الصدقة', 'صدقة', false, { app: 'heart' }, [7, 30, 100, 365], [7, 30, 100]),
  ...daily('gaze', 'gaze', 'وسام غضّ البصر', 'غضّ البصر', false, { app: 'eyeOff' }, [30, 100, 365]),

  // الالتزام بالورد كله
  {
    id: 'wird-days', cat: 'wird', name: 'وسام الملتزم', unit: 'يوم', measure: 'days', steps: [30, 100, 365], endless: true, paid: true,
    glyph: { app: 'flame' }, how: 'كل يوم تكمّل فيه وردك اليومي كله', value: (c) => c.keys('wird:'),
  },
  {
    id: 'wird-run', cat: 'wird', name: 'وسام الملتزم المتصل', unit: 'يوم ورا بعض', measure: 'run', steps: RUN, endless: true, paid: true,
    glyph: { app: 'flame' }, how: 'كمّل وردك اليومي كله أيام ورا بعض', value: (c) => c.run('wird:'),
  },

  // الألعاب
  ...([
    ['quran', 'وسام عالم القرآن', 'mushaf'],
    ['prophets', 'وسام عالم الأنبياء', 'sun'],
    ['seerah', 'وسام عالم السيرة', 'moon'],
    ['hadith', 'وسام عالم الحديث', 'scroll'],
    ['worship', 'وسام عالم العبادات', 'mosque'],
  ] as const).map(([w, name, icon]): Track => ({
    id: `world-${w}`, cat: 'games', name, unit: 'مستوى', measure: 'tier', steps: [1, 2, 3], paid: true, glyph: { app: icon },
    how: 'خلّص العالم في رحلة العوالم: برونزي في المستوى الأول، فضي في التاني، ذهبي في التالت',
    value: (c) => c.games.worlds[w] ?? 0,
  })),
  {
    id: 'journey', cat: 'games', name: 'وسام الرحلة الكاملة', unit: 'مستوى', measure: 'tier', steps: [1, 2, 3], points: [50, 80, 120], paid: true,
    glyph: { ion: 'star' }, how: 'خلّص العوالم الخمسة كلها في نفس المستوى', value: (c) => c.games.journey,
  },
  {
    // A medal for every ten levels, never one for a single level: each is worth at least a pound.
    id: 'levels', cat: 'games', name: 'وسام خريطة ورد', unit: 'مستوى', measure: 'count',
    steps: Array.from({ length: MAP_GATES.length * 3 }, (_, k) => (k + 1) * 10), paid: true,
    names: Array.from({ length: MAP_GATES.length * 3 }, (_, k) => (k % 3 === 2 ? `وسام ${MAP_GATES[Math.floor(k / 3)]}` : `وسام ${toArabicNum((k + 1) * 10)} مستوى`)),
    points: Array.from({ length: MAP_GATES.length * 3 }, (_, k) => [10, 15, 25][k % 3]),
    glyph: { app: 'trophy' }, how: 'كل ١٠ مستويات في خريطة ورد بوسام، وآخر كل باب بوسام الباب', value: (c) => c.games.passed,
  },

  // جامع النقاط: من كل الأوسمة غيره، طول العمر، حتى لو اتنازلت عن أوسمة.
  {
    id: 'points', cat: 'points', name: 'وسام جامع النقاط', unit: 'نقطة', measure: 'points',
    steps: [100, 500, 1000, 2500, 5000, 10000, 20000, 50000, 100000], endless: true, grow: (l) => l * 2,
    names: POINT_NAMES, points: [10, 20, 30, 50, 50, 50, 50, 50, 50], paid: true, glyph: { ion: 'diamond' },
    how: 'كل النقط اللي كسبتها من الأوسمة كلها طول الوقت، حتى اللي اتبرعت بقيمتها. نقط الوسام ده نفسه مش بتتحسب فيه',
    value: (c) => c.lifetime,
  },
]

export const trackById = (id: string) => TRACKS.find((t) => t.id === id)

// ── why a medal was won ──────────────────────────────────────────────────

const DID: Record<string, string> = {
  'dhikr-istighfar': 'استغفرت {n} مرة',
  'dhikr-subhan': 'قلت «سبحان الله» {n} مرة',
  'dhikr-hamd': 'قلت «الحمد لله» {n} مرة',
  'dhikr-akbar': 'قلت «الله أكبر» {n} مرة',
  'dhikr-tahlil': 'قلت «لا إله إلا الله» {n} مرة',
  'dhikr-hawqala': 'قلت «لا حول ولا قوة إلا بالله» {n} مرة',
  'dhikr-salawat': 'صلّيت على النبي ﷺ {n} مرة',
  'istighfar-run': 'استغفرت ١٠٠ مرة كل يوم، {n} يوم ورا بعض',
  'istighfar-days': 'استغفرت ١٠٠ مرة في {n} يوم',
  'beads-total': 'سبّحت {n} تسبيحة',
  'beads-run': 'سبّحت كل يوم، {n} يوم ورا بعض',
  'fajr-days': 'صلّيت الفجر {n} يوم',
  'fajr-run': 'صلّيت الفجر {n} يوم ورا بعض',
  'quran-pages': 'قريت {n} صفحة من المصحف',
  'quran-juz': 'قريت {n} جزء من القرآن',
  khatmah: 'ختمت القرآن {n} مرة',
  'memorize-ayat': 'حفظت {n} آية',
  'memorize-run': 'حفظت من خطتك {n} يوم ورا بعض',
  tajweed: 'خلّصت {n} درس تجويد',
  seerah: 'خلّصت {n} درس من السيرة',
  'hadith-read': 'قريت {n} حديث',
  names: 'اتعلّمت {n} اسم من أسماء الله الحسنى',
  'books-done': 'خلّصت {n} كتاب',
  'fasting-days': 'صمت {n} يوم',
  'wird-days': 'كمّلت وردك كله {n} يوم',
  'wird-run': 'كمّلت وردك كله {n} يوم ورا بعض',
  levels: 'عدّيت {n} مستوى في خريطة ورد',
  points: 'جمعت {n} نقطة',
}

const WORLD_NAME: Record<string, string> = { quran: 'عالم القرآن', prophets: 'عالم الأنبياء', seerah: 'عالم السيرة', hadith: 'عالم الحديث', worship: 'عالم العبادات' }
const LEVEL_WORD = ['الأول', 'التاني', 'التالت']

/** «استغفرت ١٬٠٠٠ مرة»: what was done to win a track's medal at a step. */
export function reasonOf(trackId: string, step: number): string {
  const t = trackById(trackId)
  if (!t) return ''
  if (trackId.startsWith('world-')) return `خلّصت ${WORLD_NAME[trackId.slice(6)] ?? ''} في المستوى ${LEVEL_WORD[step] ?? ''}`
  if (trackId === 'journey') return `خلّصت العوالم الخمسة في المستوى ${LEVEL_WORD[step] ?? ''}`
  const n = fmt(threshold(t, step) ?? 0)
  const did = t.did ?? DID[trackId] ?? `وصلت لـ{n} ${t.unit}`
  // «ختمت القرآن ١ مرة» reads better as «ختمت القرآن مرة».
  return did.replace('{n}', n).replace(/ ١ مرة$/, ' مرة')
}

