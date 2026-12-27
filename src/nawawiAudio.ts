import type { AudioItem } from '@/data'

/**
 * Sherif Ali's recorded explanation of the Nawawi forty, a file per hadith.
 *
 * On R2 at hadith/nawawi/<file>.mp3, played from there or from the phone once
 * downloaded. The series here runs to the thirty-sixth, which he gives in two
 * parts; a hadith with no entry below simply shows no player. To add one,
 * upload its file and add its line.
 *
 * To replace a recording already out, upload it under a new file name: the
 * name is also what a phone knows its saved copy by.
 */
const BASE = 'https://pub-7dd33f5131f74757a39160e5534d5fae.r2.dev/hadith/nawawi/'

const READER = 'شريف علي'

/** hadith, file, what he calls the lesson, length in seconds, size in bytes */
type Row = [hadith: number, file: string, title: string, seconds: number, bytes: number]

const ROWS: Row[] = [
  [1, '01', 'الأعمال بالنيات', 705, 5653166],
  [2, '02', 'حديث جبريل عليه السلام', 1057, 8477002],
  [3, '03', 'بُني الإسلام على خمس', 467, 3744104],
  [4, '04', 'مراحل الخلق', 924, 7416146],
  [5, '05', 'من أحدث في أمرنا هذا', 528, 4237241],
  [6, '06', 'الحلال بيّن والحرام بيّن', 644, 5164388],
  [7, '07', 'الدين النصيحة', 517, 4149872],
  [8, '08', 'حرمة دم المسلم', 1599, 12828020],
  [9, '09', 'النهي عن كثرة السؤال والتشدد', 965, 7740932],
  [10, '10', 'سبب إجابة الدعاء', 637, 5115467],
  [11, '11', 'دع ما يريبك', 942, 7560282],
  [12, '12', 'حسن إسلام المرء', 778, 6242863],
  [13, '13', 'من كمال الإيمان', 504, 4041205],
  [14, '14', 'لا يحل دم المسلم', 1244, 9978724],
  [15, '15', 'من كان يؤمن بالله واليوم الآخر', 574, 4609769],
  [16, '16', 'لا تغضب', 644, 5168228],
  [17, '17', 'إن الله كتب الإحسان على كل شيء', 627, 5028556],
  [18, '18', 'اتق الله حيثما كنت', 756, 6064353],
  [19, '19', 'احفظ الله يحفظك', 564, 4530019],
  [20, '20', 'الحياء من الإيمان', 538, 4316242],
  [21, '21', 'قل آمنت بالله ثم استقم', 726, 5821396],
  [22, '22', 'أفلح إن صدق', 426, 3419366],
  [23, '23', 'جوامع الخير', 554, 4445329],
  [24, '24', 'من فضل الله على الناس', 738, 5918233],
  [25, '25', 'ذهب أهل الدثور بالأجور', 555, 4439705],
  [26, '26', 'كثرة طرق الخير', 462, 3694154],
  [27, '27', 'استفتِ قلبك', 1016, 8125900],
  [28, '28', 'أوصيكم بتقوى الله', 499, 3995792],
  [29, '29', 'كُفَّ عليك هذا', 1049, 8391627],
  [30, '30', 'التعامل مع حدود الشرع', 655, 5236682],
  [31, '31', 'حقيقة الزهد', 1394, 11152776],
  [32, '32', 'لا ضرر ولا ضرار', 643, 5141069],
  [33, '33', 'من أسس القضاء في الإسلام', 987, 7898398],
  [34, '34', 'مراتب إنكار المنكر', 1419, 11353795],
  [35, '35', 'المسلم أخو المسلم', 891, 7131520],
  [36, '36-1', 'قضاء حوائج المسلمين', 911, 7287258],
  [36, '36-2', 'طريق طلب العلم', 914, 7314512],
]

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * A saved recording of this series. They are kept with the other downloads,
 * so they play offline, but managed on the forty's own page and not listed
 * on the downloads tab.
 */
export const isNawawiSlug = (slug: string) => slug.startsWith('nawawi-')

function toItem([hadith, file, title, seconds, bytes]: Row): AudioItem {
  return {
    slug: `nawawi-${file}`,
    title: `${toArabicNum(hadith)} · ${title}`,
    sheikh: READER,
    category: 'hadith',
    parentId: 'nawawi',
    order: hadith,
    duration: toArabicNum(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`),
    size: String(Math.round(bytes / (1024 * 1024))),
    description: '',
    published: true,
    version: 1,
    url: `${BASE}${file}.mp3`,
  }
}

/** Every recording, in the book's order. */
export const NAWAWI_AUDIO: AudioItem[] = ROWS.map(toItem)

const BYTES = new Map(NAWAWI_AUDIO.map((it, i) => [it.slug, ROWS[i][4]]))

/** The size of a recording's file, for saying what a download will take. */
export const nawawiBytes = (slug: string): number => BYTES.get(slug) ?? 0

/** What his lesson on a hadith is called — both parts' names for the thirty-sixth — or none. */
export const nawawiLessonName = (hadith: number): string | undefined =>
  ROWS.filter((r) => r[0] === hadith).map((r) => r[2]).join(' و') || undefined

const NONE: AudioItem[] = []
const BY_HADITH = new Map<number, AudioItem[]>()
for (const it of NAWAWI_AUDIO) BY_HADITH.set(it.order, [...(BY_HADITH.get(it.order) ?? []), it])

/** A hadith's own recordings: one, two for the thirty-sixth, or none. */
export const nawawiAudioOf = (hadith: number): AudioItem[] => BY_HADITH.get(hadith) ?? NONE
