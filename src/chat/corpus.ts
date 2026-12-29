import { DUA_CATEGORIES, duasIn } from '@/duas'
import { HADITHS } from '@/hadithNawawi'
import { ayahPlace } from '@/journey/sources'
import { sectionsOfSurah, toArabicNum } from '@/memorizeMap'
import { NAMES } from '@/namesOfAllah'
import { PROPHET_STORIES } from '@/prophetStories'
import { prophetTextsOf } from '@/prophetTexts'
import { core, fold } from '@/quranSearch'
import { RIYAD } from '@/riyadSalihin'
import { SAHABA, SAHABA_SOURCE } from '@/sahaba'
import { SEERAH, SEERAH_SOURCE } from '@/seerah'
import { refText, SUNAN } from '@/sunan'
import { TAJWEED_LESSONS } from '@/tajweedLessons'
import { QUESTIONS } from '@/trivia'

/**
 * Everything the app carries that a question can be answered from, cut into
 * passages and searched on the phone. Built the first time the chat opens, a
 * slice at a time so the page stays alive, and kept for the session.
 */
export type DocKind = 'hadith' | 'sunnah' | 'dua' | 'story' | 'name' | 'tajweed' | 'qa' | 'passage'

export interface Doc {
  kind: DocKind
  /** What it is about; counts for more than its body. */
  title: string
  text: string
  cite: string
  href?: string
  /** A plain line on it, written for the app. */
  plain?: string
  /** Where in the mushaf, for a passage of it. */
  at?: { surah: number; from: number; to: number }
}

/* ─────────────────────────── words ─────────────────────────── */

/** What a question is asked with, and says nothing of what it is about. */
const STOP = new Set(fold(`
  من في على عن الى مع هو هي هم انا انت انتي احنا ده دي دا دول كده هذا هذه ذلك التي الذي اللي ال ما ماذا لماذا هل كيف اين متى متي امتى كم كام
  ايه اي ايش شو مين فين ليه ازاي ازى ازي عايز عايزه عاوز عاوزه نفسي محتاج محتاجه ممكن لو سمحت قولي قول قوللي هات هاتلي وريني اعرف عرفني عرفيني
  احكيلي احكي كلمني اديني جيبلي يعني بس كمان او ام ان انه انها اذا كان كانت يكون لا مش غير كل بعض عند عندي لي له لها فيه فيها عليه عليها به بها
  حاجه حاجات شي اعمل بعمل يعمل عشان علشان لازم ينفع حكم يجوز معني معنى معناها معناه تفسير شرح اشرح اشرحلي ايات ايه احاديث حديث دعاء ادعيه
  قصه قصص حكايه سوال اجابه جواب فضل باب قال رسول الله صلي بن ابن كتير كثير بين مره يوم واحد اكتر اكثر صلي عليه وسلم رضي عنه عنها عنهما وعن بتاع بتاعه بتاعت دلوقتي النهارده اوي جدا خالص يا ثم قد
  سنن سنه الف سيدنا سيدتنا الامام عامل
`).split(' '))

/** Everyday words, and the ones the books say for them. */
const SAME: Record<string, string> = Object.fromEntries(Object.entries({
  اكل: 'طعام ياكل', الاكل: 'طعام', اشرب: 'شراب شرب', زعلان: 'حزن', زعل: 'حزن غضب', فلوس: 'مال', جواز: 'زواج نكاح متزوج', اتجوز: 'زوج تزوج', متجوز: 'زوج',
  مراتي: 'زوجه نساء', جوزي: 'زوج', ست: 'امراه نساء', ستات: 'نساء', بنات: 'بنات', عيال: 'اولاد', ولاد: 'اولاد', امي: 'والدين امك', ابويا: 'والدين ابوك', اهلي: 'والدين',
  كدب: 'كذب', بكدب: 'كذب', الكدب: 'كذب', صحابي: 'صاحب', صاحبي: 'صاحب', عيان: 'مريض', تعبان: 'مريض', مطر: 'مطر غيث', عربيه: 'ركوب', سواقه: 'ركوب', طياره: 'سفر',
  اصحي: 'استيقاظ', صاحي: 'استيقاظ', نايم: 'نوم', انام: 'نوم', بنام: 'نوم', صلاه: 'صلوات يصلي', اصلي: 'صلاه', صوم: 'صيام صائم', صيام: 'صوم صائم', اصوم: 'صيام صوم',
  حلم: 'رويا', كابوس: 'رويا فزع', حمام: 'خلاء', خناقه: 'هجر', غيبه: 'اغتياب', حسد: 'حسد عين', قبر: 'قبور', ميت: 'ميت جنازه', جيران: 'جار', جاري: 'جار',
  دين: 'دين قضاء', اتولد: 'ولد مولد', مات: 'توفي وفاه استشهاد مقتل', زوجه: 'نساء المراه', الزوجه: 'نساء المراه', وفاه: 'توفي مات', بيت: 'منزل', البيت: 'منزل', عدد: 'عدد', فطار: 'افطار', ابتسامه: 'تبسم', اتعامل: 'خلق معاشره', تعامل: 'خلق', اتولدت: 'ولد مولد', اطفال: 'اولاد صبيان', بخيل: 'بخل', نميمه: 'نميمه', جنه: 'جنه جنات',
}).map(([k, v]) => [fold(k), fold(v)]))

const PRE = /^(وال|فال|بال|كال|لل|ال)(?=.{3})/
/** A word down to what it shares with its kin: «الصابرين»، «صبر»، «اصبر» → صبر. */
function stem(word: string): string {
  let w = word.replace(PRE, '')
  if (w.length >= 5) w = w.replace(/(ات|ين|ون|ها|هم|كم|نا|يه)$/, '')
  if (w.length >= 4) w = w.replace(/[هي]$/, '')
  if (w.length >= 4) w = w.replace(/^[وفبلايتنمه]/, '')
  // Five letters and up: a shorter one is as often a name («عمار» is not «عمر»).
  if (w.length >= 5) w = w[0] + w.slice(1, -1).replace(/ا/g, '') + w.slice(-1)
  return w
}

/** «=» marks the word as written; without it, its stem. Both are searched, the first worth more. */
const termsOf = (word: string): [string, string] => [`=${core(word)}`, stem(word)]

/** The words of a question that say what it is about, folded. */
export function contentWords(question: string): string[] {
  return [...new Set(fold(question).split(' ').filter((w) => w.length > 1 && !STOP.has(w) && !STOP.has(core(w))))]
}

/* ─────────────────────────── the passages ─────────────────────────── */

const tidy = (t: string) => t.replace(/\s+/g, ' ')
  .replace(/صَ?لَّ?ى اللَّ?هُ? عَ?لَ?يْ?هِ? وَ?سَ?لَّ?م/g, 'ﷺ')
  .replace(/\(\(/g, '(').replace(/\)\)/g, ')').replace(/\s+([.،:])/g, '$1').trim()

const riyadByNumber = new Map<number, Doc>()

/** Riyad cut at its hadith numbers: each hadith with the chapter it stands in. */
function riyadDocs(): Doc[] {
  const out: Doc[] = []
  RIYAD.forEach((c, i) => {
    for (const part of c.content.split(/\n+(?=\s*\d+\s*[-–ـ])/)) {
      const m = part.match(/^\s*(\d+)\s*[-–ـ]+\s*([\s\S]*)/)
      if (!m) continue
      const n = Number(m[1])
      const doc: Doc = {
        kind: 'hadith', title: c.section, text: tidy(m[2]),
        cite: `رياض الصالحين · ${c.section} · حديث ${toArabicNum(n)}`, href: `/riyad/section/${i}`,
      }
      if (!riyadByNumber.has(n)) riyadByNumber.set(n, doc)
      out.push(doc)
    }
  })
  return out
}

const SOURCES: (() => Doc[])[] = [
  riyadDocs,
  () => HADITHS.map((h) => ({
    kind: 'hadith', title: h.name, text: h.text, plain: h.life?.simple, cite: `الأربعون النووية · ${h.title}`, href: `/hadith/${h.index}`,
  })),
  () => SUNAN.map((s) => ({ kind: 'sunnah', title: s.title, text: s.text, plain: s.meta.how, cite: refText(s), href: `/sunan/${s.n}` })),
  () => DUA_CATEGORIES.flatMap((c, i) => duasIn(c).map((d): Doc => ({
    kind: 'dua', title: c, text: d.zekr, plain: d.description || undefined,
    cite: ['حصن المسلم', c, d.reference].filter(Boolean).join(' · '), href: `/duas/${i}`,
  }))),
  () => NAMES.map((n) => ({ kind: 'name', title: `اسم الله ${n.name}`, text: n.meaningAr, cite: 'أسماء الله الحسنى', href: `/names/${n.id}` })),
  () => SEERAH.flatMap((c, i) => c.sections.map((x): Doc => ({
    kind: 'story', title: x.title ? `${c.title}: ${x.title}` : c.title, text: x.paragraphs.join('\n\n'), cite: SEERAH_SOURCE, href: `/seerah/${i}`,
  }))),
  () => SAHABA.flatMap((c, i) => c.sections.map((x): Doc => ({
    kind: 'story', title: `${c.name}: ${x.title ?? c.title}`, text: x.paragraphs.join('\n\n'), cite: SAHABA_SOURCE, href: `/sahaba/${i}`,
  }))),
  () => PROPHET_STORIES.flatMap((p) => prophetTextsOf(p.file).map((t): Doc => ({
    kind: 'story', title: `قصة سيدنا ${t.name}${t.part ? `: ${t.part}` : ''}`, text: t.story.join('\n\n'), cite: `قصص الأنبياء · ${t.sources.join('، ')}`, href: `/prophets/${p.file}`,
  }))),
  () => TAJWEED_LESSONS.map((l) => ({ kind: 'tajweed', title: l.title, text: `${l.what}\n\n${l.how}`, cite: 'اتعلم التجويد', href: `/tajweed/${l.id}` })),
  () => Array.from({ length: 114 }, (_, i) => sectionsOfSurah(i + 1)).flat().map((x) => ({
    kind: 'passage', title: x.title, text: '', cite: ayahPlace(x.surah, x.from, x.to), href: `/quran/${x.surah}?ayah=${x.from}`, at: { surah: x.surah, from: x.from, to: x.to },
  })),
  () => QUESTIONS.map((q) => ({ kind: 'qa', title: q.question, text: q.options[q.correctIndex] ?? '', plain: q.explanation || undefined, cite: 'سلّم العلم' })),
]

/* ─────────────────────────── the index ─────────────────────────── */

const TITLE = 3
const K = 1.2
const B = 0.6

interface Index { docs: Doc[]; sizes: number[]; mean: number; posts: Map<string, [doc: number, weight: number][]> }
let building: Promise<Index> | null = null

const breathe = () => new Promise<void>((done) => setTimeout(done, 0))

async function build(): Promise<Index> {
  const docs: Doc[] = []
  for (const read of SOURCES) { docs.push(...read()); await breathe() }
  const posts: Index['posts'] = new Map()
  const sizes: number[] = []
  const known = new Map<string, [string, string]>()
  let slice = Date.now()
  for (let i = 0; i < docs.length; i++) {
    const counts = new Map<string, number>()
    let size = 0
    const add = (text: string, weight: number) => {
      for (const w of fold(text).split(' ')) {
        if (w.length < 2 || STOP.has(w)) continue
        let t = known.get(w)
        if (!t) known.set(w, t = termsOf(w))
        counts.set(t[0], (counts.get(t[0]) ?? 0) + weight)
        counts.set(t[1], (counts.get(t[1]) ?? 0) + weight)
        size += weight
      }
    }
    add(docs[i].title, TITLE)
    add(docs[i].text, 1)
    if (docs[i].plain) add(docs[i].plain!, 1)
    sizes.push(size)
    for (const [t, n] of counts) {
      const list = posts.get(t)
      if (list) list.push([i, n]); else posts.set(t, [[i, n]])
    }
    // Never hold the page longer than a frame or so.
    if (Date.now() - slice > 12) { await breathe(); slice = Date.now() }
  }
  return { docs, sizes, mean: sizes.reduce((a, b) => a + b, 0) / Math.max(1, sizes.length), posts }
}

/** Gets the search ready; cheap to call again. */
export function warmCorpus(): Promise<Index> {
  building ??= build().catch((e) => { building = null; throw e })
  return building
}

/** A hadith of Riyad by its number. */
export async function riyadHadith(n: number): Promise<Doc | null> {
  await warmCorpus()
  return riyadByNumber.get(n) ?? null
}

export interface Hit {
  doc: Doc
  score: number
  /** How much of what was asked it speaks to, 0 to 1, rare words counting for more. */
  covers: number
  /** The same, by its title alone. */
  titled: number
  /** How much of its title was asked for: low for a title about more than the question. */
  tight: number
  /** A word asked for stands in it as written, more than once. */
  dense: boolean
}

const titles = new WeakMap<Doc, { terms: Set<string>; size: number }>()
/** A title's terms, and how many words of it carry its meaning. */
function heads(d: Doc) {
  let h = titles.get(d)
  if (!h) {
    const words = contentWords(d.title)
    titles.set(d, h = { terms: new Set(words.flatMap(termsOf)), size: Math.max(1, words.length) })
  }
  return h
}

/** The passages nearest a question, the best first. */
export async function searchCorpus(question: string, kinds?: DocKind[]): Promise<Hit[]> {
  const words = contentWords(question)
  if (!words.length) return []
  const { docs, sizes, mean, posts } = await warmCorpus()
  const idf = (n: number) => Math.log(1 + (docs.length - n + 0.5) / (n + 0.5))
  const found = new Map<number, Omit<Hit, 'doc'>>()
  let whole = 0

  for (const word of words) {
    const also = (SAME[word] ?? SAME[core(word)] ?? '').split(' ').filter(Boolean)
    const tries: [term: string, worth: number][] = []
    for (const [w, worth] of [[word, 1], ...also.map((x) => [x, 0.85])] as [string, number][]) {
      const [exact, kin] = termsOf(w)
      tries.push([exact, worth], [kin, worth * 0.6])
    }
    // A word no passage holds weighs as the rarest: the question is then hardly answered.
    let rarity = 0
    const best = new Map<number, { score: number; worth: number; dense: boolean }>()
    for (const [term, worth] of tries) {
      const list = posts.get(term)
      if (!list) continue
      const w = idf(list.length)
      rarity = Math.max(rarity, w)
      for (const [d, n] of list) {
        const score = worth * w * (n * (K + 1)) / (n + K * (1 - B + (B * sizes[d]) / mean))
        const was = best.get(d)
        const dense = !!was?.dense || (term === tries[0][0] && n >= 2)
        if (!was || score > was.score) best.set(d, { score, worth, dense }); else was.dense = dense
      }
    }
    if (!rarity) rarity = idf(0)
    whole += rarity
    for (const [d, b] of best) {
      const f = found.get(d) ?? { score: 0, covers: 0, titled: 0, tight: 0, dense: false }
      f.score += b.score
      f.covers += rarity * Math.min(1, b.worth + 0.25)
      // Kin alone («الغيب» for «الغيبة») may be another word altogether: worth less.
      const near = Math.max(0, ...tries.filter(([t]) => heads(docs[d]).terms.has(t)).map(([t]) => (t[0] === '=' ? 1 : 0.7)))
      if (near) { f.titled += rarity * near; f.tight += near }
      f.dense ||= b.dense
      found.set(d, f)
    }
  }
  return [...found]
    .map(([d, f]) => ({ doc: docs[d], score: f.score, covers: f.covers / whole, titled: f.titled / whole, dense: f.dense, tight: Math.min(1, f.tight / heads(docs[d]).size) }))
    .filter((h) => !kinds || kinds.includes(h.doc.kind))
    .map((h) => ({ ...h, score: h.score * (h.doc.kind === 'passage' ? 0.45 : 1) * (0.35 + h.covers) * (1 + 0.5 * h.titled + 0.8 * h.tight) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 40)
}
