import { toArabicNum } from '@/memorizeMap'
import { fold } from '@/quranSearch'

/** What can be worked out on the phone: a sum, a share, a capital, how long to Ramadan. */

const latin = (text: string) => text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/٫/g, '.').replace(/٪/g, '%').replace(/[,٬](?=\d{3}(\D|$))/g, '')

function shown(n: number): string {
  const text = String(Math.round(n * 10000) / 10000)
  // Past this a number is written with an exponent, which reads as nonsense here.
  if (/e/.test(text)) return ''
  const [whole, part] = text.replace('-', '').split('.')
  return `${n < 0 ? 'سالب ' : ''}${toArabicNum(whole.replace(/\B(?=(\d{3})+$)/g, '٬'))}${part ? `٫${toArabicNum(part)}` : ''}`
}

/** + and − last, × and ÷ first, brackets before both. Null for what is not a sum. */
function reckon(text: string): number | null {
  const tokens = text.match(/\d+(?:\.\d+)?|[-+*/()]/g)
  if (!tokens || tokens.join('') !== text) return null
  let at = 0
  const atom = (): number => {
    const t = tokens[at++]
    if (t === '-') return -atom()
    if (t === '(') {
      const n = sum()
      return tokens[at++] === ')' ? n : NaN
    }
    return t === undefined || !/^\d/.test(t) ? NaN : Number(t)
  }
  const product = (): number => {
    let n = atom()
    while (tokens[at] === '*' || tokens[at] === '/') n = tokens[at++] === '*' ? n * atom() : n / atom()
    return n
  }
  const sum = (): number => {
    let n = product()
    while (tokens[at] === '+' || tokens[at] === '-') n = tokens[at++] === '+' ? n + product() : n - product()
    return n
  }
  const n = sum()
  return at === tokens.length ? n : null
}

function sumOf(question: string): string | null {
  const plain = latin(question)
    .replace(/^\s*(?:احسبلي|احسب لي|احسب|كام|كم|يساوي كام|ناتج|حاصل|طب|طيب)\s+/, '')
    .replace(/(يساوي كام|يساوي|بكام|تساوي|كام|=|\?|؟)/g, ' ')
    .trim()
  const share = plain.match(/^(\d+(?:\.\d+)?)\s*(?:%|في المي[ةه]|بالمي[ةه]|في الميه)\s*(?:من|ل)\s*(\d+(?:\.\d+)?)$/)
  if (share) {
    const said = shown((Number(share[1]) * Number(share[2])) / 100)
    return said ? `${said}.` : null
  }
  // A date is not a division.
  if (/\d+\s*\/\s*\d+\s*\/\s*\d+/.test(plain)) return null
  const sum = plain
    .replace(/زائد|زايد/g, '+').replace(/ناقص/g, '-').replace(/مضروب في|ضرب|×|[xX]| في /g, '*').replace(/مقسوم على|قسمة|على|÷/g, '/')
    .replace(/[−–]/g, '-').replace(/\s+/g, '')
  if (!/\d[-+*/)]+.*\d/.test(sum)) return null
  const n = reckon(sum)
  if (n === null || Number.isNaN(n)) return null
  if (!Number.isFinite(n)) return 'القسمة على صفر ملهاش ناتج.'
  const said = shown(n)
  return said ? `الناتج ${said}.` : null
}

const CAPITALS: Record<string, string> = Object.fromEntries(Object.entries({
  مصر: 'القاهرة', السعودية: 'الرياض', الإمارات: 'أبوظبي', الكويت: 'مدينة الكويت', قطر: 'الدوحة', البحرين: 'المنامة', عمان: 'مسقط', اليمن: 'صنعاء', العراق: 'بغداد',
  سوريا: 'دمشق', لبنان: 'بيروت', الأردن: 'عمّان', فلسطين: 'القدس', ليبيا: 'طرابلس', تونس: 'تونس', الجزائر: 'الجزائر', المغرب: 'الرباط', السودان: 'الخرطوم', موريتانيا: 'نواكشوط',
  الصومال: 'مقديشو', جيبوتي: 'جيبوتي', إثيوبيا: 'أديس أبابا', كينيا: 'نيروبي', نيجيريا: 'أبوجا', غانا: 'أكرا', السنغال: 'داكار', تنزانيا: 'دودوما', أوغندا: 'كمبالا',
  تركيا: 'أنقرة', إيران: 'طهران', باكستان: 'إسلام آباد', أفغانستان: 'كابول', الهند: 'نيودلهي', بنجلاديش: 'دكا', الصين: 'بكين', اليابان: 'طوكيو', إندونيسيا: 'جاكرتا', ماليزيا: 'كوالالمبور', تايلاند: 'بانكوك', فيتنام: 'هانوي', الفلبين: 'مانيلا',
  فرنسا: 'باريس', ألمانيا: 'برلين', إيطاليا: 'روما', إسبانيا: 'مدريد', البرتغال: 'لشبونة', بريطانيا: 'لندن', إنجلترا: 'لندن', أيرلندا: 'دبلن', هولندا: 'أمستردام', بلجيكا: 'بروكسل', سويسرا: 'برن', النمسا: 'فيينا', اليونان: 'أثينا', روسيا: 'موسكو', أوكرانيا: 'كييف', بولندا: 'وارسو', السويد: 'ستوكهولم', النرويج: 'أوسلو', الدنمارك: 'كوبنهاجن', فنلندا: 'هلسنكي',
  أمريكا: 'واشنطن', كندا: 'أوتاوا', المكسيك: 'مكسيكو سيتي', البرازيل: 'برازيليا', الأرجنتين: 'بوينس آيرس', كوبا: 'هافانا', أستراليا: 'كانبرا', نيوزيلندا: 'ويلينجتون',
}).map(([country, city]) => [fold(country), city]))
const bare = (w: string) => w.replace(/^ال/, '')

function capitalOf(text: string): string | null {
  const name = text.match(/عاصمه (?:دوله |بلد )?([^ ]+)/)?.[1]
  if (!name) return null
  const country = Object.keys(CAPITALS).find((c) => c === name || bare(c) === bare(name))
  return country ? `${CAPITALS[country]}.` : null
}

/** Days to a day of the Hijri year, by the Umm al-Qura calendar; null where the phone cannot reckon it. */
function daysTo(month: number, day: number): number | null {
  try {
    const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', day: 'numeric' })
    const d = new Date()
    d.setHours(12, 0, 0, 0)
    for (let i = 0; i < 360; i++) {
      const parts = hijri.formatToParts(d)
      const of = (type: string) => Number(parts.find((p) => p.type === type)?.value)
      if (of('month') === month && of('day') === day) return i
      d.setDate(d.getDate() + 1)
    }
  } catch { /* an old phone without the calendar */ }
  return null
}

const FEASTS: [RegExp, string, number, number][] = [
  [/رمضان/, 'رمضان', 9, 1],
  [/(العيد|عيد) (الصغير|الفطر)/, 'عيد الفطر', 10, 1],
  [/(العيد|عيد) (الكبير|الاضحي)/, 'عيد الأضحى', 12, 10],
  [/عرفه/, 'يوم عرفة', 12, 9],
  [/عاشورا/, 'عاشوراء', 1, 10],
]

function untilFeast(text: string): string | null {
  if (!/^((هو )?(امتي|متي)|(فاضل|باقي|بعد) (كام|كم|قد ايه)|(كام|كم) يوم)|(امتي|متي|فاضله كام|فاضله كام يوم)$/.test(text)) return null
  const feast = FEASTS.find(([re]) => re.test(text))
  // «ليلة القدر في رمضان امتى» asks of something else.
  if (!feast || text.split(' ').length > 7 || /ليله|صلاه|زكاه|سحور|فطار|نصوم/.test(text)) return null
  const n = daysTo(feast[2], feast[3])
  if (n === null) return null
  if (n === 0) return `${feast[1]} النهارده، حسب تقويم أم القرى. كل سنة وانت طيب.`
  const days = n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : `${toArabicNum(n)} ${n <= 10 ? 'أيام' : 'يوم'}`
  return `فاضل على ${feast[1]} حوالي ${days}، حسب تقويم أم القرى. والرؤية ممكن تفرق يوم.`
}

export function workedOut(question: string): string | null {
  const text = fold(question)
  return sumOf(question) ?? capitalOf(text) ?? untilFeast(text)
}
