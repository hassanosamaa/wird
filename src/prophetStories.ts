import type { AudioItem } from '@/data'

/**
 * «قصص الأنبياء»: Othman al-Khamis's recorded series, a file per lesson.
 *
 * On R2 at stories/prophets/<file>.mp3, played from there or from the phone
 * once downloaded. The fifth lesson is missing from the series as published,
 * so the files skip it; the page counts the lessons that are here. If it is
 * found, upload it as 05.mp3 and add its line.
 *
 * To replace a recording already out, upload it under a new file name: the
 * name is also what a phone knows its saved copy by.
 */
const BASE = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/stories/prophets/'

export const PROPHETS_TITLE = 'قصص الأنبياء'
export const PROPHETS_READER = 'الشيخ عثمان الخميس'

export interface ProphetStory {
  item: AudioItem
  /** Its recording's file, which its written story goes by too. */
  file: string
  /** The prophets it tells of, and the greeting said after them. */
  name: string
  greeting: string
  /** Who they are, in a line. */
  line: string
  /** What the lesson is within its story: a part, or what else is in it. */
  note?: string
  seconds: number
  bytes: number
}

/** file, the prophets it tells of, their greeting, a line on them, a note, length in seconds, size in bytes */
type Row = [file: string, name: string, greeting: string, line: string, note: string | undefined, seconds: number, bytes: number]

const ROWS: Row[] = [
  ['01', 'آدم', 'عليه السلام', 'أبو البشر وأول الأنبياء', 'مع مقدمة السلسلة', 5190, 41516930],
  ['02', 'نوح وهود', 'عليهما السلام', 'صاحب السفينة، ونبي قوم عاد', undefined, 4939, 39512398],
  ['03', 'صالح', 'عليه السلام', 'نبي ثمود وصاحب الناقة', undefined, 2769, 22152254],
  ['04', 'إبراهيم', 'عليه السلام', 'خليل الرحمن وأبو الأنبياء', undefined, 4739, 37909733],
  ['06', 'إسحاق ويعقوب ويوسف', 'عليهم السلام', 'ذرية إبراهيم، وبداية قصة يوسف', undefined, 5483, 43864398],
  ['07', 'يوسف', 'عليه السلام', 'صاحب الرؤيا وخزائن مصر', 'الجزء الثاني', 5542, 44336274],
  ['08', 'لوط وشعيب', 'عليهما السلام', 'دعوة الحق في سدوم ومدين', undefined, 4391, 35126752],
  ['09', 'أيوب وداود', 'عليهما السلام', 'صبر أيوب وملك داود', undefined, 4528, 36224313],
  ['10', 'سليمان', 'عليه السلام', 'صاحب الملك العظيم', undefined, 4766, 38128326],
  ['11', 'موسى', 'عليه السلام', 'كليم الله، ورسوله إلى بني إسرائيل', 'الجزء الأول', 5487, 43896372],
  ['12', 'موسى', 'عليه السلام', 'كليم الله، ورسوله إلى بني إسرائيل', 'الجزء الثاني', 5485, 43879862],
  ['13', 'موسى', 'عليه السلام', 'كليم الله، ورسوله إلى بني إسرائيل', 'الجزء الثالث', 2444, 19552757],
  ['14', 'يونس وزكريا ويحيى', 'عليهم السلام', 'صاحب الحوت، وزكريا وابنه يحيى', undefined, 4749, 37992280],
  ['15', 'عيسى ابن مريم', 'عليه السلام', 'رسول الله وكلمته، وروحٌ منه', undefined, 4142, 33136222],
]

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Seconds as a clock: ١:٢٦:٣٠, or ٤٦:٠٩ under an hour. */
export function clock(seconds: number) {
  const t = Math.floor(seconds)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const ss = String(t % 60).padStart(2, '0')
  return toArabicNum(h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`)
}

/** Kept with the other downloads but managed on the series' own page, not the downloads tab. */
export const isProphetSlug = (slug: string) => slug.startsWith('prophets-')

/** Every lesson, in the series' order. */
export const PROPHET_STORIES: ProphetStory[] = ROWS.map(([file, name, greeting, line, note, seconds, bytes], i) => ({
  file,
  name,
  greeting,
  line,
  note,
  seconds,
  bytes,
  item: {
    slug: `prophets-${file}`,
    // The player and the notification show the title alone, so the part goes in it.
    title: note ? `${name} ${greeting} · ${note}` : `${name} ${greeting}`,
    sheikh: PROPHETS_READER,
    category: 'lectures',
    parentId: 'prophets',
    order: i + 1,
    duration: toArabicNum(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`),
    size: String(Math.round(bytes / (1024 * 1024))),
    description: '',
    published: true,
    version: 1,
    url: `${BASE}${file}.mp3`,
  },
}))

export const PROPHET_AUDIO: AudioItem[] = PROPHET_STORIES.map((p) => p.item)
