/**
 * What the games teach, in one place, so it can be read and checked.
 *
 * Two kinds of content meet here:
 *
 * - **Taken from the app's own sources**, never retyped: the ayat (the
 *   tajweed examples, «آيات في يومك» and the seerah's verses, all in the
 *   mushaf's text), the Forty Hadith of an-Nawawi as the app ships them, the
 *   question bank, and the surah names and order.
 * - **Written for the games**: short facts about the prophets, the seerah,
 *   the hadith and the acts of worship. Each one carries its source beside it
 *   — an ayah, or a hadith in al-Bukhari or Muslim — and keeps to what is
 *   agreed upon, leaving out anything the schools differ on.
 *
 * Anything changed here should keep its source.
 */
import { SURAH_NAMES } from '@/api'
import { THEMED_AYAHS } from '@/data/themedAyahs'
import { forDisplay } from '@/quranDisplay'
import tajweedAyat from '../../assets/tajweed-ayat.json'
import seerahVerses from '../../assets/seerah-verses.json'
import nawawi from '../../assets/40-hadith-nawawi.json'

// ── words for the letter games ────────────────────────────────────────────

/** The twenty-five prophets named in the Quran. */
export const PROPHETS = [
  'آدم', 'إدريس', 'نوح', 'هود', 'صالح', 'إبراهيم', 'لوط', 'إسماعيل', 'إسحاق', 'يعقوب',
  'يوسف', 'أيوب', 'شعيب', 'موسى', 'هارون', 'داود', 'سليمان', 'إلياس', 'اليسع', 'يونس',
  'زكريا', 'يحيى', 'عيسى', 'محمد',
]

/** Surah names that are one word, for scrambling and searching. */
export const ONE_WORD_SURAHS: string[] = Object.values(SURAH_NAMES).filter((n) => !n.includes(' '))

export const SEERAH_WORDS = ['مكة', 'المدينة', 'حراء', 'ثور', 'بدر', 'أحد', 'الخندق', 'قباء', 'يثرب', 'الهجرة', 'الطائف', 'خيبر', 'تبوك']
export const HADITH_WORDS = ['النية', 'النصيحة', 'الإيمان', 'الإسلام', 'الإحسان', 'الحلال', 'الحرام', 'الطهور', 'البر', 'الصبر']
export const WORSHIP_WORDS = ['الصلاة', 'الزكاة', 'الصوم', 'الحج', 'الوضوء', 'التيمم', 'الأذان', 'القبلة', 'الركوع', 'السجود', 'الجمعة', 'العمرة']

// ── «صاحب القصة»: match a fact to its owner ───────────────────────────────

export interface Pair { clue: string; answer: string; source: string }

export const PROPHET_PAIRS: Pair[] = [
  { clue: 'ابتلعه الحوت فنادى في الظلمات', answer: 'يونس', source: 'الأنبياء ٨٧، الصافات ١٤٢' },
  { clue: 'صنع السفينة بأمر الله', answer: 'نوح', source: 'هود ٣٧' },
  { clue: 'أُلقي في النار فكانت بردًا وسلامًا', answer: 'إبراهيم', source: 'الأنبياء ٦٩' },
  { clue: 'ألقاه إخوته في غيابة الجب', answer: 'يوسف', source: 'يوسف ١٥' },
  { clue: 'ضرب البحر بعصاه فانفلق', answer: 'موسى', source: 'الشعراء ٦٣' },
  { clue: 'ألان الله له الحديد', answer: 'داود', source: 'سبأ ١٠' },
  { clue: 'عُلّم منطق الطير وسُخّرت له الريح', answer: 'سليمان', source: 'النمل ١٦، الأنبياء ٨١' },
  { clue: 'تكلّم في المهد صبيًا', answer: 'عيسى', source: 'مريم ٢٩–٣٠' },
  { clue: 'أُرسل إلى ثمود وكانت آيته الناقة', answer: 'صالح', source: 'الأعراف ٧٣' },
  { clue: 'أُرسل إلى قوم عاد', answer: 'هود', source: 'الأعراف ٦٥' },
  { clue: 'أُرسل إلى أهل مدين', answer: 'شعيب', source: 'الأعراف ٨٥' },
  { clue: 'صبر على البلاء فكشف الله ضرّه', answer: 'أيوب', source: 'الأنبياء ٨٣–٨٤' },
  { clue: 'أسجد الله له الملائكة', answer: 'آدم', source: 'البقرة ٣٤' },
  { clue: 'كفل مريم ووجد عندها رزقًا', answer: 'زكريا', source: 'آل عمران ٣٧' },
]

export const COMPANION_PAIRS: Pair[] = [
  { clue: 'صاحب النبي ﷺ في الغار يوم الهجرة', answer: 'أبو بكر الصديق', source: 'التوبة ٤٠، البخاري ٣٦٥٣' },
  { clue: 'لُقّب بالفاروق', answer: 'عمر بن الخطاب', source: 'كتب السيرة' },
  { clue: 'لُقّب بذي النورين لزواجه بابنتي النبي ﷺ', answer: 'عثمان بن عفان', source: 'كتب السيرة' },
  { clue: 'نام في فراش النبي ﷺ ليلة الهجرة', answer: 'علي بن أبي طالب', source: 'كتب السيرة' },
  { clue: 'قال عنه النبي ﷺ: سيف من سيوف الله', answer: 'خالد بن الوليد', source: 'البخاري ٣٧٥٧' },
  { clue: 'قال عنه النبي ﷺ: أمين هذه الأمة', answer: 'أبو عبيدة بن الجراح', source: 'البخاري ٣٧٤٤' },
  { clue: 'مؤذّن رسول الله ﷺ', answer: 'بلال بن رباح', source: 'البخاري ٦٠٤' },
  { clue: 'أول من آمن بالنبي ﷺ من النساء، وزوجه الأولى', answer: 'خديجة بنت خويلد', source: 'البخاري ٣' },
  { clue: 'صاحب سرّ رسول الله ﷺ الذي لا يعلمه غيره', answer: 'حذيفة بن اليمان', source: 'البخاري ٣٧٤٣' },
]

export const NARRATOR_PAIRS: Pair[] = [
  { clue: '«إنما الأعمال بالنيات»', answer: 'عمر بن الخطاب', source: 'الأربعون النووية ١' },
  { clue: '«بني الإسلام على خمس»', answer: 'عبد الله بن عمر', source: 'الأربعون النووية ٣' },
  { clue: '«من أحدث في أمرنا هذا ما ليس منه فهو رد»', answer: 'عائشة', source: 'الأربعون النووية ٥' },
  { clue: '«إن الحلال بيّن، وإن الحرام بيّن»', answer: 'النعمان بن بشير', source: 'الأربعون النووية ٦' },
  { clue: '«الدين النصيحة»', answer: 'تميم الداري', source: 'الأربعون النووية ٧' },
  { clue: '«دع ما يريبك إلى ما لا يريبك»', answer: 'الحسن بن علي', source: 'الأربعون النووية ١١' },
  { clue: '«لا تغضب»', answer: 'أبو هريرة', source: 'الأربعون النووية ١٦' },
  { clue: '«لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه»', answer: 'أنس بن مالك', source: 'الأربعون النووية ١٣' },
  { clue: '«احفظ الله يحفظك»', answer: 'عبد الله بن عباس', source: 'الأربعون النووية ١٩' },
  { clue: '«الطهور شطر الإيمان»', answer: 'أبو مالك الأشعري', source: 'الأربعون النووية ٢٣' },
]

export const PRAYER_TIME_PAIRS: Pair[] = [
  { clue: 'الفجر', answer: 'من طلوع الفجر إلى شروق الشمس', source: 'مسلم ٦١٢' },
  { clue: 'الظهر', answer: 'من زوال الشمس عن وسط السماء', source: 'مسلم ٦١٢' },
  { clue: 'العصر', answer: 'بعد الظهر وقبل اصفرار الشمس', source: 'مسلم ٦١٢' },
  { clue: 'المغرب', answer: 'من غروب الشمس', source: 'مسلم ٦١٢' },
  { clue: 'العشاء', answer: 'من مغيب الشفق', source: 'مسلم ٦١٢' },
]

export const WORSHIP_TIME_PAIRS: Pair[] = [
  { clue: 'صيام الفريضة', answer: 'شهر رمضان', source: 'البقرة ١٨٥' },
  { clue: 'الوقوف بعرفة', answer: 'اليوم التاسع من ذي الحجة', source: 'كتب الفقه' },
  { clue: 'زكاة الفطر', answer: 'قبل صلاة عيد الفطر', source: 'البخاري ١٥٠٩' },
  { clue: 'صلاة الجمعة', answer: 'يوم الجمعة مكان الظهر', source: 'الجمعة ٩' },
  { clue: 'صيام يوم عاشوراء', answer: 'العاشر من المحرم', source: 'مسلم ١١٣٤' },
]

// ── put in order ──────────────────────────────────────────────────────────

export interface OrderSet { title: string; items: string[]; source: string }

export const PROPHET_ORDERS: OrderSet[] = [
  { title: 'رتّب الأنبياء من الأقدم للأحدث', items: ['آدم', 'نوح', 'إبراهيم', 'موسى', 'عيسى', 'محمد ﷺ'], source: 'القرآن الكريم' },
  { title: 'رتّب من الجد إلى الحفيد', items: ['إبراهيم', 'إسحاق', 'يعقوب', 'يوسف'], source: 'هود ٧١، يوسف ٦' },
  { title: 'رتّب الأنبياء من الأقدم للأحدث', items: ['موسى', 'داود', 'سليمان', 'عيسى'], source: 'البقرة ٢٤٦–٢٥١، النمل ١٦' },
]

export const SEERAH_ORDERS: OrderSet[] = [
  {
    title: 'رتّب أحداث السيرة',
    items: ['مولد النبي ﷺ عام الفيل', 'نزول الوحي في غار حراء', 'الهجرة إلى الحبشة', 'الهجرة إلى المدينة', 'غزوة بدر', 'فتح مكة'],
    source: 'كتب السيرة',
  },
  {
    title: 'رتّب الأحداث حسب حدوثها',
    items: ['غزوة بدر', 'غزوة أحد', 'غزوة الخندق', 'صلح الحديبية', 'فتح مكة', 'غزوة تبوك'],
    source: 'كتب السيرة',
  },
]

export const HIJRA_ORDER: OrderSet = {
  title: 'رتّب أحداث الهجرة النبوية',
  items: [
    'قريش تتآمر على النبي ﷺ في دار الندوة',
    'علي ينام في فراش النبي ﷺ',
    'النبي ﷺ وأبو بكر في غار ثور',
    'سراقة بن مالك يلحق بهما',
    'الوصول إلى قباء وبناء مسجدها',
    'دخول المدينة وبناء المسجد النبوي',
  ],
  source: 'الأنفال ٣٠، التوبة ٤٠، البخاري ٣٩٠٦',
}

export const WORSHIP_ORDERS: OrderSet[] = [
  {
    title: 'رتّب خطوات الوضوء',
    items: ['غسل الكفين', 'المضمضة والاستنشاق', 'غسل الوجه', 'غسل اليدين إلى المرفقين', 'مسح الرأس', 'غسل الرجلين إلى الكعبين'],
    source: 'وضوء عثمان: البخاري ١٥٩، مسلم ٢٢٦',
  },
  {
    title: 'رتّب أركان الإسلام',
    items: ['الشهادتان', 'إقام الصلاة', 'إيتاء الزكاة', 'صوم رمضان', 'حج البيت'],
    source: 'مسلم ١٦',
  },
  {
    title: 'رتّب أركان الإيمان',
    items: ['الإيمان بالله', 'بالملائكة', 'بالكتب', 'بالرسل', 'باليوم الآخر', 'بالقدر خيره وشره'],
    source: 'مسلم ٨',
  },
]

// ── «أين وقعت القصة؟» ──────────────────────────────────────────────────────

export interface Place { id: string; name: string; lat: number; lng: number }

/** Where, roughly: for an educational map, not for navigation. */
export const PLACES: Place[] = [
  { id: 'makkah', name: 'مكة', lat: 21.42, lng: 39.83 },
  { id: 'madinah', name: 'المدينة', lat: 24.47, lng: 39.61 },
  { id: 'taif', name: 'الطائف', lat: 21.27, lng: 40.42 },
  { id: 'badr', name: 'بدر', lat: 23.78, lng: 38.79 },
  { id: 'khaybar', name: 'خيبر', lat: 25.7, lng: 39.29 },
  { id: 'tabuk', name: 'تبوك', lat: 28.38, lng: 36.57 },
  { id: 'quds', name: 'القدس', lat: 31.78, lng: 35.23 },
  { id: 'misr', name: 'مصر', lat: 30.04, lng: 31.24 },
  { id: 'habasha', name: 'الحبشة', lat: 14.13, lng: 38.72 },
]

export interface Story { text: string; place: string; source: string }

export const SEERAH_STORIES: Story[] = [
  { text: 'نزل الوحي على النبي ﷺ أول مرة في غار حراء', place: 'makkah', source: 'البخاري ٣' },
  { text: 'هاجر إليها المسلمون الأوائل فرارًا بدينهم إلى ملك لا يُظلم عنده أحد', place: 'habasha', source: 'كتب السيرة' },
  { text: 'خرج إليها النبي ﷺ يدعو أهلها فردّوه وآذوه', place: 'taif', source: 'البخاري ٣٢٣١' },
  { text: 'أول غزوة كبرى نصر الله فيها المسلمين وهم قلة', place: 'badr', source: 'آل عمران ١٢٣' },
  { text: 'حفر المسلمون الخندق حولها في غزوة الأحزاب', place: 'madinah', source: 'صحيح البخاري، كتاب المغازي' },
  { text: 'فُتحت حصونها في السنة السابعة للهجرة', place: 'khaybar', source: 'صحيح البخاري، كتاب المغازي' },
  { text: 'آخر غزوة خرج إليها النبي ﷺ، وتُسمّى غزوة العسرة', place: 'tabuk', source: 'التوبة ١١٧، البخاري ٤٤١٨' },
  { text: 'انتهى إليها الإسراء، إلى المسجد الأقصى', place: 'quds', source: 'الإسراء ١' },
]

export const PROPHET_STORIES: Story[] = [
  { text: 'رفع إبراهيم وإسماعيل القواعد من البيت', place: 'makkah', source: 'البقرة ١٢٧' },
  { text: 'صار يوسف عزيزًا على خزائن أرضها', place: 'misr', source: 'يوسف ٥٥–٥٦' },
  { text: 'دعا موسى فرعونها إلى عبادة الله', place: 'misr', source: 'طه ٢٤، الزخرف ٥١' },
  { text: 'الأرض المباركة التي بارك الله حولها', place: 'quds', source: 'الإسراء ١' },
  { text: 'الوادي غير ذي الزرع الذي أسكن فيه إبراهيم ذريته', place: 'makkah', source: 'إبراهيم ٣٧' },
]

// ── crosswords: a clue and a one-word answer ──────────────────────────────

export interface Clue { clue: string; answer: string; source: string }

export const QURAN_CLUES: Clue[] = [
  { clue: 'سورة عدد آياتها سبع، وهي أم الكتاب', answer: 'الفاتحة', source: 'البخاري ٤٧٠٤' },
  { clue: 'أطول سورة في القرآن', answer: 'البقرة', source: 'المصحف' },
  { clue: 'أقصر سورة في القرآن', answer: 'الكوثر', source: 'المصحف' },
  { clue: 'سورة تعدل ثلث القرآن', answer: 'الإخلاص', source: 'البخاري ٥٠١٣' },
  { clue: 'السورة التي ليس في أولها بسملة', answer: 'التوبة', source: 'المصحف' },
  { clue: 'سورة باسم أم نبي الله عيسى', answer: 'مريم', source: 'المصحف' },
  { clue: 'سورة باسم النبي الذي ابتلعه الحوت', answer: 'يونس', source: 'المصحف' },
  { clue: 'سورة سُمّيت باسم حشرة يخرج من بطونها شراب', answer: 'النحل', source: 'النحل ٦٩' },
]

export const PROPHET_CLUES: Clue[] = [
  { clue: 'نبي ابتلعه الحوت', answer: 'يونس', source: 'الصافات ١٤٢' },
  { clue: 'نبي صنع السفينة', answer: 'نوح', source: 'هود ٣٧' },
  { clue: 'أول البشر', answer: 'آدم', source: 'البقرة ٣٠' },
  { clue: 'اتخذه الله خليلًا', answer: 'إبراهيم', source: 'النساء ١٢٥' },
  { clue: 'كلّمه الله تكليمًا', answer: 'موسى', source: 'النساء ١٦٤' },
  { clue: 'نبي أُرسل إلى ثمود', answer: 'صالح', source: 'الأعراف ٧٣' },
  { clue: 'ألان الله له الحديد', answer: 'داود', source: 'سبأ ١٠' },
  { clue: 'أخو موسى ووزيره', answer: 'هارون', source: 'طه ٢٩–٣٠' },
]

export const SEERAH_CLUES: Clue[] = [
  { clue: 'الاسم القديم للمدينة المنورة', answer: 'يثرب', source: 'الأحزاب ١٣' },
  { clue: 'الغار الذي نزل فيه الوحي', answer: 'حراء', source: 'البخاري ٣' },
  { clue: 'الغار الذي اختبأ فيه النبي ﷺ في الهجرة', answer: 'ثور', source: 'كتب السيرة' },
  { clue: 'أول غزوة كبرى في الإسلام', answer: 'بدر', source: 'آل عمران ١٢٣' },
  { clue: 'جبل وقعت عنده غزوة في السنة الثالثة', answer: 'أحد', source: 'كتب السيرة' },
  { clue: 'أم النبي ﷺ', answer: 'آمنة', source: 'كتب السيرة' },
  { clue: 'مرضعة النبي ﷺ في بادية بني سعد', answer: 'حليمة', source: 'كتب السيرة' },
  { clue: 'أول مسجد بناه النبي ﷺ في هجرته', answer: 'قباء', source: 'كتب السيرة' },
]

export const HADITH_CLUES: Clue[] = [
  { clue: 'جامع «الأربعين» المشهورة', answer: 'النووي', source: 'الأربعون النووية' },
  { clue: '«الدين ...»', answer: 'النصيحة', source: 'الأربعون النووية ٧' },
  { clue: 'أوصى النبي ﷺ رجلًا فقال: لا ...', answer: 'تغضب', source: 'الأربعون النووية ١٦' },
  { clue: '«الطهور شطر ...»', answer: 'الإيمان', source: 'الأربعون النووية ٢٣' },
  { clue: '«إنما الأعمال ب...»', answer: 'النيات', source: 'الأربعون النووية ١' },
  { clue: 'راوي حديث «لا تغضب»: أبو ...', answer: 'هريرة', source: 'الأربعون النووية ١٦' },
  { clue: '«البر حسن ...»', answer: 'الخلق', source: 'الأربعون النووية ٢٧' },
]

export const WORSHIP_CLUES: Clue[] = [
  { clue: 'النداء للصلاة', answer: 'الأذان', source: 'البخاري ٦٠٤' },
  { clue: 'الجهة التي يستقبلها المصلي', answer: 'القبلة', source: 'البقرة ١٤٤' },
  { clue: 'طهارة بالتراب عند فقد الماء', answer: 'التيمم', source: 'المائدة ٦' },
  { clue: 'عدد ركعات صلاة المغرب', answer: 'ثلاث', source: 'إجماع' },
  { clue: 'عبادة فرضها الله في شهر رمضان', answer: 'الصوم', source: 'البقرة ١٨٣' },
  { clue: 'جزء من المال يُعطى لمستحقيه', answer: 'الزكاة', source: 'التوبة ٦٠' },
  { clue: 'صلاة أسبوعية مكان الظهر', answer: 'الجمعة', source: 'الجمعة ٩' },
]

// ── «أكمل الفراغ» ──────────────────────────────────────────────────────────

/** A text with a reference, in the words of the app's own source. */
export interface Passage { text: string; ref: string }

/** Ayat in the mushaf's text, from the app's own data: whole ayat only, none cut with «…». */
export const AYAT: Passage[] = (() => {
  const out: Passage[] = []
  const seen = new Set<string>()
  const add = (s: number, a: number, text: string) => {
    const key = `${s}:${a}`
    if (seen.has(key) || !text || text.includes('…') || /[﴿﴾]/.test(text)) return
    const words = text.trim().split(/\s+/)
    if (words.length < 3 || words.length > 16) return
    seen.add(key)
    out.push({ text: forDisplay(text.trim()), ref: `${SURAH_NAMES[s] ?? ''} ${toArabicNum(a)}` })
  }
  for (const [key, text] of Object.entries(tajweedAyat as Record<string, string>)) {
    const [s, a] = key.split(':').map(Number)
    add(s, a, text)
  }
  for (const list of Object.values(THEMED_AYAHS)) {
    for (const v of list) if (!v.to) add(v.s, v.a, v.text)
  }
  for (const list of Object.values(seerahVerses as unknown as Record<string, { surah: number; from: number; to: number; text: string }[]>)) {
    for (const v of list) if (v.from === v.to) add(v.surah, v.from, v.text)
  }
  return out
})()

/**
 * Sayings from the Forty Hadith, word for word as the app's copy has them
 * (checked against it when written); the reference is its number there.
 */
export const HADITH_SAYINGS: Passage[] = [
  { text: 'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى', ref: 'الأربعون النووية ١' },
  { text: 'بني الإسلام على خمس', ref: 'الأربعون النووية ٣' },
  { text: 'من أحدث في أمرنا هذا ما ليس منه فهو رد', ref: 'الأربعون النووية ٥' },
  { text: 'إن الحلال بيّن، وإن الحرام بيّن', ref: 'الأربعون النووية ٦' },
  { text: 'الدين النصيحة', ref: 'الأربعون النووية ٧' },
  { text: 'إن الله تعالى طيب لا يقبل إلا طيبًا', ref: 'الأربعون النووية ١٠' },
  { text: 'دع ما يريبك إلى ما لا يريبك', ref: 'الأربعون النووية ١١' },
  { text: 'من حسن إسلام المرء تركه ما لا يعنيه', ref: 'الأربعون النووية ١٢' },
  { text: 'لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه', ref: 'الأربعون النووية ١٣' },
  { text: 'من كان يؤمن بالله واليوم الآخر فليقل خيرًا أو ليصمت', ref: 'الأربعون النووية ١٥' },
  { text: 'اتق الله حيثما كنت، وأتبع السيئة الحسنة تمحها، وخالق الناس بخلق حسن', ref: 'الأربعون النووية ١٨' },
  { text: 'احفظ الله يحفظك', ref: 'الأربعون النووية ١٩' },
  { text: 'الطهور شطر الإيمان', ref: 'الأربعون النووية ٢٣' },
  { text: 'البر حسن الخلق', ref: 'الأربعون النووية ٢٧' },
  { text: 'لا ضرر ولا ضرار', ref: 'الأربعون النووية ٣٢' },
  { text: 'كن في الدنيا كأنك غريب أو عابر سبيل', ref: 'الأربعون النووية ٤٠' },
]

/** The app ships the Forty; this is here so a test can check the sayings against it. */
export const NAWAWI_TEXTS: string[] = (nawawi as { hadith: string }[]).map((h) => h.hadith)

export function toArabicNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}
