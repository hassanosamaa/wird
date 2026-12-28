import type { AudioItem } from '@/data'

/**
 * «السيرة بالصوت»: Nabil al-Awadi's recorded series, thirty episodes.
 *
 * Its own telling, in its own order: the episodes do not line up with the
 * written chapters, so they are a list of their own and not a button on each.
 *
 * On R2 at seerah/audio/<file>.m4a, readied by scripts/build-seerah-audio.mjs,
 * and played from there or from the phone once downloaded.
 *
 * To replace a recording already out, upload it under a new file name: the
 * name is also what a phone knows its saved copy by.
 */
const BASE = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/seerah/audio/'

export const SEERAH_AUDIO_TITLE = 'السيرة بالصوت'
export const SEERAH_AUDIO_READER = 'الشيخ نبيل العوضي'

/** file, what the episode tells of, length in seconds, size in bytes */
type Row = [file: string, title: string, seconds: number, bytes: number]

const ROWS: Row[] = [
  ['01', 'حال العرب في الجاهلية', 2019, 32717871],
  ['02', 'عام الفيل', 2109, 34186038],
  ['03', 'مولده ﷺ وقصته مع حليمة ووفاة والدته وجده', 1995, 32308777],
  ['04', 'زواج النبي ﷺ بالسيدة خديجة', 1927, 31252394],
  ['05', 'نزول الوحي', 1919, 31083646],
  ['06', 'الدعوة إلى الله والجهر بها', 1914, 30998414],
  ['07', 'تآمر المشركين على النبي ﷺ', 2016, 32673579],
  ['08', 'إيذاء قريش للنبي ﷺ والمؤمنين', 1999, 32406832],
  ['09', 'الهجرة إلى الحبشة', 1920, 31099829],
  ['10', 'المقاطعة وعام الحزن', 2178, 35262996],
  ['11', 'الإسراء والمعراج والبيعة', 2041, 33076227],
  ['12', 'الهجرة إلى المدينة', 1948, 31571592],
  ['13', 'بداية المرحلة المدنية', 2127, 34476448],
  ['14', 'السرايا والبعوث قبل بدر', 2049, 33187452],
  ['15', 'غزوة بدر الكبرى', 2255, 36542005],
  ['16', 'جلاء يهود بني قينقاع', 2121, 34375124],
  ['17', 'غزوة أُحد', 2157, 34984232],
  ['18', 'غزوة حمراء الأسد', 2069, 33554645],
  ['19', 'غزوة الأحزاب', 1788, 28993766],
  ['20', 'غزوة بني قريظة', 1974, 31989660],
  ['21', 'غزوة بني المصطلق', 2078, 33693451],
  ['22', 'صلح الحديبية', 2190, 35492438],
  ['23', 'فتح خيبر', 1944, 31525501],
  ['24', 'عمرة القضاء ومعركة مؤتة', 2069, 33537407],
  ['25', 'فتح مكة', 2025, 32842310],
  ['26', 'غزوة حُنين', 1966, 31849992],
  ['27', 'غزوة تبوك', 2024, 32790392],
  ['28', 'حجة الوداع', 1891, 30627000],
  ['29', 'وفاة النبي ﷺ', 2248, 36392277],
  ['30', 'الحلقة الأخيرة', 2116, 34265573],
]

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Kept with the other downloads but managed on the series' own page, not the downloads tab. */
export const isSeerahAudioSlug = (slug: string) => slug.startsWith('seerah-audio-')

/** Every episode, in the series' order. */
export const SEERAH_AUDIO: AudioItem[] = ROWS.map(([file, title, seconds, bytes], i) => ({
  slug: `seerah-audio-${file}`,
  title,
  sheikh: SEERAH_AUDIO_READER,
  category: 'lectures',
  parentId: 'seerah',
  order: i + 1,
  duration: toArabicNum(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`),
  size: String(Math.round(bytes / (1024 * 1024))),
  description: '',
  published: true,
  version: 1,
  url: `${BASE}${file}.m4a`,
}))

const BYTES = new Map(SEERAH_AUDIO.map((it, i) => [it.slug, ROWS[i][3]]))

/** The size of an episode's file, for saying what a download will take. */
export const seerahAudioBytes = (slug: string): number => BYTES.get(slug) ?? 0
