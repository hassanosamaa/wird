import { SURAH_NAMES } from '@/api'
import { forDisplay } from '@/quranDisplay'
import { TAJWEED_BRANCHES, TAJWEED_LESSONS } from '@/tajweedLessons'
import seerahBook from '../../assets/seerah.json'
import { AYAT, toArabicNum, type OrderSet, type Pair, type Passage } from './content'
import type { QuizItem } from './worlds'

/**
 * Questions made from what the app itself teaches, never written apart from
 * it: the Forty Hadith of an-Nawawi as the app ships them, the seerah book
 * the app reads from, the ayat in the mushaf's text, and the tajweed lessons.
 * Each question points back to where its answer is read in the app.
 */

function shuffle<T>(list: readonly T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = <T,>(list: readonly T[], n: number): T[] => shuffle(list).slice(0, n)

/** A question with its right answer among others, the options in a fresh order. */
function ask(question: string, right: string, wrong: string[], explanation: string): QuizItem {
  const options = shuffle([right, ...pick([...new Set(wrong.filter((w) => w !== right))], 3)])
  return { question, options, correct: options.indexOf(right), explanation }
}

/** Fills `n` from a maker, without asking the same question twice. */
function many(n: number, make: () => QuizItem | null): QuizItem[] {
  const out: QuizItem[] = []
  const seen = new Set<string>()
  for (let tries = 0; out.length < n && tries < n * 12; tries++) {
    const q = make()
    // The same words can ask about different things («أنهي جه الأول؟»): told apart by the answer.
    const key = q ? `${q.question}|${q.options[q.correct]}` : ''
    if (!q || seen.has(key)) continue
    seen.add(key)
    out.push(q)
  }
  return out
}

// ── الأربعون النووية ──────────────────────────────────────────────────────

/**
 * Each of the Forty (the app's copy has forty-two): its number, who narrated
 * it, and its opening words exactly as the app's text has them — a test
 * checks every saying against the bundled file.
 */
export const NAWAWI: { n: number; narrator: string; saying: string }[] = [
  { n: 1, narrator: 'عمر بن الخطاب', saying: 'إنما الأعمال بالنيات وإنما لكل امرئ ما نوى' },
  { n: 2, narrator: 'عمر بن الخطاب', saying: 'الإسلام أن تشهد أن لا إله إلا الله' },
  { n: 3, narrator: 'عبد الله بن عمر', saying: 'بني الإسلام على خمسٍ' },
  { n: 4, narrator: 'عبد الله بن مسعود', saying: 'إن أحدكم يجمع خلقه في بطن أمه أربعين يوماً' },
  { n: 5, narrator: 'عائشة', saying: 'من أحدث في أمرنا هذا ما ليس منه فهو رد' },
  { n: 6, narrator: 'النعمان بن بشير', saying: 'إن الحلال بيّن، وإن الحرام بيّن' },
  { n: 7, narrator: 'تميم الداري', saying: 'الدين النصيحة' },
  { n: 8, narrator: 'عبد الله بن عمر', saying: 'أمرت أن أقاتل الناس حتى يشهدوا أن لا إله إلا الله' },
  { n: 9, narrator: 'أبو هريرة', saying: 'ما نهيتكم عنه فاجتنبوه' },
  { n: 10, narrator: 'أبو هريرة', saying: 'لا يقبل إلا طيباً' },
  { n: 11, narrator: 'الحسن بن علي', saying: 'دع ما يريبك إلى ما لا يريبك' },
  { n: 12, narrator: 'أبو هريرة', saying: 'من حسن إسلام المرء تركه مالا يعنيه' },
  { n: 13, narrator: 'أنس بن مالك', saying: 'لا يؤمن أحدكم حتى يحب لأخيه ما يحب لنفسه' },
  { n: 14, narrator: 'عبد الله بن مسعود', saying: 'لا يحل دم امرئ مسلم إلا بإحدى ثلاث' },
  { n: 15, narrator: 'أبو هريرة', saying: 'من كان يؤمن بالله واليوم الآخر فليقل خيراً أو ليصمت' },
  { n: 16, narrator: 'أبو هريرة', saying: 'لا تغضب' },
  { n: 17, narrator: 'شداد بن أوس', saying: 'إن الله كتب الإحسان على كل شيء' },
  { n: 18, narrator: 'أبو ذر ومعاذ بن جبل', saying: 'اتق الله حيثما كنت' },
  { n: 19, narrator: 'عبد الله بن عباس', saying: 'احفظ الله يحفظك' },
  { n: 20, narrator: 'أبو مسعود البدري', saying: 'إذا لم تستح فاصنع ما شئت' },
  { n: 21, narrator: 'سفيان بن عبد الله', saying: 'قل آمنت بالله ثم استقم' },
  { n: 22, narrator: 'جابر بن عبد الله', saying: 'أرأيت إذا صلّيت المكتوبات، وصمت رمضان' },
  { n: 23, narrator: 'أبو مالك الأشعري', saying: 'الطهور شطر الإيمان' },
  { n: 24, narrator: 'أبو ذر الغفاري', saying: 'يا عبادي إني حرّمت الظلم على نفسي' },
  { n: 25, narrator: 'أبو ذر الغفاري', saying: 'إن بكل تسبيحة صدقة' },
  { n: 26, narrator: 'أبو هريرة', saying: 'كل سلامى من الناس عليه صدقة' },
  { n: 27, narrator: 'النواس بن سمعان', saying: 'البر حسن الخلق' },
  { n: 28, narrator: 'العرباض بن سارية', saying: 'أوصيكم بتقوى الله عزّ وجلّ، والسمع والطاعة' },
  { n: 29, narrator: 'معاذ بن جبل', saying: 'الصوم جنة، والصدقة تطفئ الخطيئة' },
  { n: 30, narrator: 'أبو ثعلبة الخشني', saying: 'إن الله تعالى فرض فرائض فلاتضيعوها' },
  { n: 31, narrator: 'سهل بن سعد الساعدي', saying: 'ازهد في الدنيا يحبك الله' },
  { n: 32, narrator: 'أبو سعيد الخدري', saying: 'لا ضرر ولا ضرار' },
  { n: 33, narrator: 'عبد الله بن عباس', saying: 'لو يعطى الناس بدعواهم' },
  { n: 34, narrator: 'أبو سعيد الخدري', saying: 'من رأى منكم منكراً فليغيره بيده' },
  { n: 35, narrator: 'أبو هريرة', saying: 'لا تحاسدوا، ولا تناجشوا' },
  { n: 36, narrator: 'أبو هريرة', saying: 'من نفّس عن مؤمن كربةً من كرب الدنيا' },
  { n: 37, narrator: 'عبد الله بن عباس', saying: 'إن الله كتب الحسنات والسيئات' },
  { n: 38, narrator: 'أبو هريرة', saying: 'من عادى لي ولياً فقد آذنته في الحرب' },
  { n: 39, narrator: 'عبد الله بن عباس', saying: 'إن الله تجاوز لي عن أمتي الخطأ والنسيان' },
  { n: 40, narrator: 'عبد الله بن عمر', saying: 'كن في الدنيا كأنك غريب أو عابر سبيل' },
  { n: 41, narrator: 'عبد الله بن عمرو', saying: 'لا يؤمن أحدكم حتى يكون هواه تبعاً لما جئت به' },
  { n: 42, narrator: 'أنس بن مالك', saying: 'يا ابن آدم إنك ما دعوتني ورجوتني غفرت لك' },
]

const NARRATORS = [...new Set(NAWAWI.map((h) => h.narrator))]
const ref = (n: number) => `الأربعون النووية ${toArabicNum(n)}`

/** «مين روى…؟» and, harder, «رقمه كام؟». */
export function nawawiQuiz(n: number, hard = false): QuizItem[] {
  return many(n, () => {
    const h = NAWAWI[Math.floor(Math.random() * NAWAWI.length)]
    if (hard && Math.random() < 0.5) {
      const near = NAWAWI.map((x) => x.n).filter((x) => x !== h.n && Math.abs(x - h.n) <= 8)
      return ask(`حديث «${h.saying}» رقمه كام في الأربعين النووية؟`, `الحديث ${toArabicNum(h.n)}`, near.map((x) => `الحديث ${toArabicNum(x)}`), `ده ${ref(h.n)}، راويه ${h.narrator}.`)
    }
    return ask(`مين روى حديث «${h.saying}»؟`, h.narrator, NARRATORS.filter((x) => x !== h.narrator), `${ref(h.n)}: رواه ${h.narrator}.`)
  })
}

/** The sayings of three words and more, for «أكمل الحديث». */
export const NAWAWI_PASSAGES: Passage[] = NAWAWI
  .filter((h) => h.saying.split(/\s+/).length >= 3)
  .map((h) => ({ text: h.saying, ref: ref(h.n) }))

/** A saying beside its narrator, for «صاحب الحديث». */
export const NAWAWI_PAIRS: Pair[] = NAWAWI.map((h) => ({ clue: h.saying, answer: h.narrator, source: ref(h.n) }))

// ── السيرة النبوية ────────────────────────────────────────────────────────

/** The book's chapters in its own order, from his lineage to his passing — the introduction left out. */
const EVENTS: string[] = (seerahBook as { title: string }[]).map((c) => c.title).filter((t) => t && t !== 'مقدمة')

/** Some chapters of the book to set back in its order. */
export function seerahOrder(L = 1): OrderSet {
  const at = pick(EVENTS.map((_, i) => i), 3 + L).sort((a, b) => a - b)
  return { title: 'رتّب الأحداث زي ما جت في السيرة', items: at.map((i) => EVENTS[i]), source: 'كتاب السيرة النبوية في التطبيق' }
}

/** «أنهي حدث جه الأول؟» and «إيه اللي جه بعد…؟», by the book's order. */
export function seerahQuiz(n: number, hard = false): QuizItem[] {
  return many(n, () => {
    if (!hard || Math.random() < 0.5) {
      const at = pick(EVENTS.map((_, i) => i), 4)
      const first = Math.min(...at)
      return ask('أنهي حدث من دول جه الأول في السيرة؟', EVENTS[first], at.filter((i) => i !== first).map((i) => EVENTS[i]), `«${EVENTS[first]}» جه قبلهم في كتاب السيرة.`)
    }
    const i = Math.floor(Math.random() * (EVENTS.length - 1))
    const others = EVENTS.filter((_, k) => k !== i && k !== i + 1)
    return ask(`إيه اللي جه بعد «${EVENTS[i]}» على طول في السيرة؟`, EVENTS[i + 1], others, `بعد «${EVENTS[i]}» جه «${EVENTS[i + 1]}».`)
  })
}

/** Sentences of the book, for «أكمل»: short whole ones, no ayah or quotation inside. */
export const SEERAH_PASSAGES: Passage[] = (() => {
  const out: Passage[] = []
  for (const c of seerahBook as { title: string; sections: { paragraphs: string[] }[] }[]) {
    if (c.title === 'مقدمة') continue
    for (const sec of c.sections ?? []) {
      for (const para of sec.paragraphs ?? []) {
        for (const s of para.split(/(?<=[.؛])\s+/)) {
          const t = s.trim().replace(/[.؛]$/, '')
          const words = t.split(/\s+/).length
          if (words < 6 || words > 16 || /[﴿﴾«»"“”()\[\]:]/.test(t)) continue
          out.push({ text: t, ref: `السيرة النبوية · ${c.title}` })
        }
      }
    }
  }
  return out
})()

// ── القرآن ────────────────────────────────────────────────────────────────

/** The ayat with their surah apart, from the same source as «أكمل الآية». */
const AYAH_SURAH = AYAT.map((p) => {
  const cut = p.ref.lastIndexOf(' ')
  return { text: p.text, surah: p.ref.slice(0, cut), ref: p.ref }
}).filter((x) => x.surah)

const SURAHS = Object.values(SURAH_NAMES)

/** «الآية دي من سورة إيه؟». */
export function whichSurah(n: number): QuizItem[] {
  return many(n, () => {
    const a = AYAH_SURAH[Math.floor(Math.random() * AYAH_SURAH.length)]
    if (!a) return null
    const near = AYAH_SURAH.map((x) => x.surah).filter((s) => s !== a.surah)
    return ask(`﴿${a.text}﴾ — الآية دي من سورة إيه؟`, a.surah, near.length >= 3 ? near : SURAHS, `سورة ${a.ref}.`)
  })
}

// ── التجويد ───────────────────────────────────────────────────────────────

const TITLES = TAJWEED_LESSONS.map((l) => l.title)

/** From the lessons: a rule told by what it is, an example from the mushaf, or a letter after the noon or meem. */
export function tajweedQuiz(n: number, hard = false, only?: 'what' | 'example' | 'letter'): QuizItem[] {
  return many(n, () => shown(tajweedAsk(hard, only)))
}

/** A question with the round marks of the rasm taken out, as the mushaf screen shows its text. */
const shown = (q: QuizItem | null): QuizItem | null =>
  q && { ...q, question: forDisplay(q.question), options: q.options.map(forDisplay), explanation: q.explanation && forDisplay(q.explanation) }

function tajweedAsk(hard: boolean, only?: 'what' | 'example' | 'letter'): QuizItem | null {
  {
    const r = only === 'what' ? 0 : only === 'example' ? 0.5 : only === 'letter' ? 0.9 : Math.random()
    if (r < (only ? 0.45 : hard ? 0.25 : 0.45)) {
      const l = TAJWEED_LESSONS[Math.floor(Math.random() * TAJWEED_LESSONS.length)]
      return ask(`«${l.what}» — الحكم ده اسمه إيه؟`, l.title, TITLES, `${l.title}: ${l.how}`)
    }
    if (r < 0.75) {
      const l = TAJWEED_LESSONS.filter((x) => x.examples.length)[Math.floor(Math.random() * TAJWEED_LESSONS.filter((x) => x.examples.length).length)]
      const e = l?.examples[Math.floor(Math.random() * l.examples.length)]
      const note = e ? forDisplay(e.note) : ''
      const word = note.split(':')[0]?.trim()
      if (!l || !e || !word) return null
      return ask(`في ${word} من سورة ${SURAH_NAMES[e.s] ?? ''}، فيه حكم إيه؟`, l.title, TITLES, note)
    }
    // A letter that belongs to one rule only within its branch.
    const b = TAJWEED_BRANCHES[Math.floor(Math.random() * TAJWEED_BRANCHES.length)]
    const withLetters = b.lessons.filter((l) => l.letters?.length)
    if (withLetters.length < 2) return null
    const l = withLetters[Math.floor(Math.random() * withLetters.length)]
    const letter = l.letters![Math.floor(Math.random() * l.letters!.length)]
    if (withLetters.some((x) => x !== l && x.letters!.includes(letter))) return null
    return ask(`${b.title}: لو بعدها حرف «${letter}»، يبقى الحكم إيه؟`, l.title, b.lessons.map((x) => x.title), `«${letter}» من حروف ${l.title}${l.rhyme ? ` (${l.rhyme})` : ''}.`)
  }
}

/** A rule beside what it is, for «صِل الحكم بتعريفه». */
export const TAJWEED_PAIRS: Pair[] = TAJWEED_LESSONS.map((l) => ({ clue: forDisplay(l.what), answer: l.title, source: 'دروس التجويد في التطبيق' }))

/** The rules' one-word names, for the letter games. */
export const TAJWEED_WORDS = ['الإظهار', 'الإدغام', 'الإقلاب', 'الإخفاء', 'القلقلة', 'الغنة', 'المد', 'التفخيم', 'الترقيق', 'السكون', 'التنوين', 'الشدة']
