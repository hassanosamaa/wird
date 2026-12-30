import type { IconName } from '@/components/Icons'
import { contentWords, riyadHadith, searchCorpus, type Doc, type DocKind, type Hit } from '@/chat/corpus'
import { DAILY, type Daily } from '@/chat/daily'
import { FAQ } from '@/chat/faq'
import { FAQ_MORE } from '@/chat/faqMore'
import { FAQ_WIDE } from '@/chat/faqWide'
import { followUp, inPassing, isTelling, isTroubled, listen, OPINION, WANTS_COMFORT, type Memory } from '@/chat/followup'
import { HOWTOS, type HowTo } from '@/chat/howto'
import { afterGreeting, smallTalk } from '@/chat/smalltalk'
import { workedOut } from '@/chat/tools'
import { inDanger, subjectsFor } from '@/journey/ask'
import { SUBJECTS, type Subject } from '@/journey/data/ask'
import { momentById } from '@/journey/data/moments'
import { ayahPlace, mushafAyah, sourceOf, type AyahSource } from '@/journey/sources'
import type { Href, Ref } from '@/journey/types'
import AYAH_COUNTS from '@/data/ayahCounts.json'
import { surahName, toArabicNum } from '@/memorizeMap'
import { fold, searchAyahs } from '@/quranSearch'
import { getEasyAyah } from '@/services/easyTafsir'

/**
 * «اسأل رفيقك»: a question answered on the phone, from what the app holds.
 *
 * No model and no network. The question is read for what it is — a feeling, a
 * «how do I», a surah, a fact — and the answer is put together from the app's
 * own books, each text with its source. Everyday life is answered with plain
 * advice of the app's own (`daily`), and what is merely told is listened to
 * (`followup`). The connecting words are the app's;
 * an ayah or a hadith is never composed, and a ruling is never given.
 */
export type Part =
  | { k: 'say'; text: string }
  | { k: 'urgent'; title: string; text: string }
  | { k: 'steps'; items: string[] }
  | { k: 'ayah'; source: AyahSource }
  | { k: 'explain'; rows: string[]; name: string }
  | { k: 'text'; title?: string; text: string; plain?: string; cite: string; href?: string }
  | { k: 'link'; title: string; icon: IconName; href: Href }

export interface Reply {
  parts: Part[]
  /** What the reader might say next. */
  next: string[]
  /** What «كمان» brings, a helping at a time. */
  more: Part[][]
  /** What the conversation has to remember after it. */
  mem?: Memory
}

export const MORE = 'كمان'
/** Offered where there was no answer, as things that have one. */
const STARTERS = ['أنا حزين أعمل إيه؟', 'أحفظ القرآن إزاي؟', 'إزاي أصحى للفجر؟', 'دعاء السفر', 'حديث عن الصدق', 'قصة سيدنا يونس', 'مين أول مؤذن في الإسلام؟', 'تفسير آية الكرسي']

/* ─────────────────────────── what is asked ─────────────────────────── */

/** A pattern in the letters `fold` leaves: it drops the lone hamza, so «دعاء» is asked as «دعا». */
const folded = (re: RegExp) => new RegExp(re.source.replace(/ء/g, ''))
const asked = (list: HowTo[]) => list.map((h) => ({ h, asks: h.asks.map(folded) }))
const FAQS = asked([...FAQ_WIDE, ...FAQ_MORE, ...FAQ])
const HOWS = asked(HOWTOS)
const DAYS = DAILY.map((h) => ({ h, asks: h.asks.map(folded) }))

const has = (text: string, words: string) => new RegExp(`(^| )(?:ال)?(${words})( |$)`).test(text)

const AGAIN = /^(كمان|تاني|غيره|غيرها|زودني|كمل|المزيد|هات (كمان|تاني|غيره)|كمان (واحد|واحده|حديث|ايه)|(ايه|حديث|دعاء) (تاني|كمان|غيره|تانيه))$/
const RULING = 'حكم|يجوز|حلال|فتوي|افتيني|طلاق|الطلاق|بالطلاق|طلقت|طلقني|طلقها|ميراث|يفطر|بيفطر|بيبطل|يبطل|كفاره|حرام ولا|هو حرام'

/** Someone being hurt: met with their safety, never with «make peace». */
const HURT = /(بيضرب|بتضرب|ضربني|ضربتني|يضرب|بيعذب|بيهدد|بتهدد|هددني|بيأذي|بيودي|بياذي|بتاذي|اذاني|بيتحرش|اتحرش|تحرش|اغتصب|بيغتصب|بيبتز|ابتزاز)(ني|نا|بيا)?( |$)|تحرش بيا/

type Want = 'ayah' | DocKind
function wanted(text: string): Want | null {
  if (has(text, 'حديث|احاديث|الحديث|حديثا')) return 'hadith'
  if (has(text, 'دعاء|ادعيه|الدعاء|دعا|ادعي|ذكر|اذكار')) return 'dua'
  if (has(text, 'ايات|الايات|القران') || /(^| )ايه (عن|في|من|بتتكلم|قرانيه|تتحدث|لل)/.test(text)) return 'ayah'
  if (has(text, 'قصه|قصص|حكايه|احكيلي|احكي|سيره')) return 'story'
  if (/اسم الله/.test(text)) return 'name'
  if (has(text, 'سنه|سنن')) return 'sunnah'
  return null
}

/* ─────────────────────────── a surah or an ayah ─────────────────────────── */

const SURAHS = Array.from({ length: 114 }, (_, i) => ({ n: i + 1, name: fold(surahName(i + 1)) }))
  .sort((a, b) => b.name.length - a.name.length)

const FAMED: [RegExp, number, number, number][] = [
  [/ايه الكرسي|ايت الكرسي/, 2, 255, 255],
  [/(خواتيم|اواخر|اخر ايتين).*بقره/, 2, 285, 286],
  [/ايه الدين/, 2, 282, 282],
]

/** The ayah or the surah a question names: «البقرة ٢٥٥», «سورة الملك», «2:255». */
function placeOf(question: string): { surah: number; from?: number; to?: number } | null {
  const text = fold(question)
  for (const [re, surah, from, to] of FAMED) if (re.test(text)) return { surah, from, to }
  const plain = question.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  const pair = plain.match(/(\d{1,3})\s*:\s*(\d{1,3})/)
  if (pair && Number(pair[1]) >= 1 && Number(pair[1]) <= 114) return { surah: Number(pair[1]), from: Number(pair[2]) }
  const number = Number(plain.match(/\d{1,3}/)?.[0] ?? 0)
  const named = /(^| )(ال)?سوره( |$)/.test(text)
  if (!named && !number) return null
  const s = SURAHS.find((x) => (named
    ? new RegExp(`سوره (ال)?${x.name.replace(/^ال/, '')}( |$)`)
    : new RegExp(`(^| )${x.name}( |$)`)).test(text))
  if (!s) return null
  return number ? { surah: s.n, from: number } : { surah: s.n }
}

const EASY = 'شرح مبسّط من التطبيق، مش بديل عن كتب التفسير'
/** An explanation read aloud in one breath, no more. */
const SHORT_SURAH = 11

async function explained(source: AyahSource): Promise<Part[]> {
  const nums = source.ayat.map((_, i) => source.from + i)
  const rows = await Promise.all(nums.map((n) => getEasyAyah(source.surah, n).catch(() => null)))
  const said = rows.flatMap((x, i) => (x?.t ? [nums.length > 1 ? `${toArabicNum(nums[i])}. ${x.t}` : x.t] : []))
  const ayah: Part = { k: 'ayah', source }
  return said.length ? [ayah, { k: 'explain', rows: said, name: EASY }] : [ayah]
}

async function aboutPlace(p: NonNullable<ReturnType<typeof placeOf>>): Promise<Reply> {
  const count = (AYAH_COUNTS as number[])[p.surah - 1]
  const name = surahName(p.surah)
  const open: Part = { k: 'link', title: `افتح سورة ${name}`, icon: 'mushaf', href: `/quran/${p.surah}${p.from && p.from <= count ? `?ayah=${p.from}` : ''}` }
  const learn: Part = { k: 'link', title: 'احفظها', icon: 'memorize', href: '/quran/memorize-setup' }
  if (p.from) {
    const source = mushafAyah(p.surah, p.from, p.to ?? p.from)
    if (!source) return reply([{ k: 'say', text: `سورة ${name} آياتها ${toArabicNum(count)}، فالرقم ده مش فيها.` }, open])
    return reply([...(await explained(source)), open], p.from < count && !p.to ? [`سورة ${name} آية ${toArabicNum(p.from + 1)}`] : [])
  }
  const flow = (require('../../assets/tadabbur_flow.json') as { surahs: Record<string, { place: string; thread: string }> }).surahs[p.surah]
  const parts: Part[] = [{ k: 'say', text: `سورة ${name}${flow ? ` ${flow.place}` : ''}، وعدد آياتها ${toArabicNum(count)}.` }]
  if (flow) parts.push({ k: 'explain', rows: flow.thread.split('\n'), name: 'خيط السورة، قراءة اجتهادية من التطبيق' })
  if (count <= SHORT_SURAH) {
    const source = mushafAyah(p.surah, 1, count)
    if (source) parts.push(...(await explained(source)))
  }
  return reply([...parts, open, learn], [`سورة ${name} آية ١`])
}

/* ─────────────────────────── putting an answer together ─────────────────────────── */

const reply = (parts: Part[], next: string[] = [], more: Part[][] = []): Reply => ({ parts, next, more })

/** As much of a passage of the mushaf as an answer opens with; its page holds the rest. */
const OPENING = 3

function ofDoc(d: Doc): Part[] {
  if (d.at) {
    const { surah, from, to } = d.at
    const source = mushafAyah(surah, from, Math.min(to, from + OPENING - 1))
    if (!source) return []
    const all: Part = { k: 'link', title: `اقرا المقطع كله (${ayahPlace(surah, from, to)})`, icon: 'mushaf', href: source.href }
    return [{ k: 'say', text: `«${d.title}»:` }, { k: 'ayah', source }, ...(to > source.to ? [all] : [])]
  }
  return [{ k: 'text', title: d.kind === 'hadith' ? undefined : d.title, text: d.text, plain: d.plain, cite: d.cite, href: d.href }]
}

/** What a reference holds; the journeys' own file first, then the books themselves. */
async function ofRef(ref: Ref): Promise<Part[]> {
  const [kind, a, b = ''] = ref.split(':')
  const src = sourceOf(ref) ?? (kind === 'q' ? mushafAyah(Number(a), ...(b.split('-').map(Number) as [number, number?])) : null)
  if (src?.kind === 'ayah') return [{ k: 'ayah', source: src }]
  if (src?.kind === 'hadith') return [{ k: 'text', text: src.text, cite: src.cite, href: src.href }]
  if (src?.kind === 'story') return [{ k: 'text', title: src.title ?? undefined, text: src.paragraphs.join('\n\n'), cite: src.cite, href: src.href }]
  const doc = kind === 'r' ? await riyadHadith(Number(a)) : null
  return doc ? ofDoc(doc) : []
}
const ofRefs = async (refs: Ref[]) => (await Promise.all(refs.map(ofRef))).flat()

const chunks = <T,>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))

async function ofHowTo(h: HowTo): Promise<Reply> {
  const [first = [], ...rest] = chunks(await ofRefs(h.refs), 2)
  return reply(
    [{ k: 'say', text: h.say }, ...(h.steps ? [{ k: 'steps', items: h.steps } as Part] : []), ...(h.source ? [{ k: 'explain', rows: [], name: `المصدر: ${h.source}` } as Part] : []), ...first, ...h.links.map((l): Part => ({ k: 'link', ...l }))],
    [], rest,
  )
}

/** For someone troubled the ayah is said first, and what to do after it. */
async function ofDay(h: Daily): Promise<Reply> {
  const said = await ofHowTo(h)
  if (h.soothe) {
    const ayat = said.parts.filter((p) => p.k === 'ayah')
    const [open, ...rest] = said.parts.filter((p) => p.k !== 'ayah')
    const steps: Part[] = h.steps ? [{ k: 'say', text: 'ومع الدعاء، خد بالأسباب:' }] : []
    said.parts = [open, { k: 'say', text: 'وربنا بيقول:' }, ...ayat, ...steps, ...rest]
  }
  return { ...said, mem: { then: h.then } }
}

/** A trouble no subject names: heard, and answered with what comforts any of them. */
async function comfort(): Promise<Reply> {
  const sad = SUBJECTS.find((s) => s.id === 'sad')
  const [ayat, duas] = await Promise.all([ofRefs(['q:94:5-6', 'q:2:286', 'q:13:28', 'q:2:186']), ofRefs(sad?.duas ?? [])])
  return reply([
    { k: 'say', text: 'سامعك، وحاسس إن الموضوع تقيل عليك. ربنا شايفك وعارف اللي في قلبك من غير ما تشرح، ومش هيسيبك لوحدك. قال ربنا:' },
    ...ayat.slice(0, 1),
    ...(duas[0] ? [{ k: 'say', text: 'وادعي بالدعاء ده:' } as Part, duas[0]] : []),
    { k: 'say', text: 'ولو حابب تفضفض، احكيلي حصل إيه.' },
  ], [], ayat.slice(1).map((p) => [p]))
}

/** The app's own words to someone in a state, before the books speak. */
const COMFORT: Record<string, string> = {
  sad: 'سلامة قلبك. الحزن مش ضعف، وسيدنا يعقوب حزن وبكى. خد نفس، وبص ربنا بيقول إيه:',
  worry: 'خد نفس بالراحة. اللي شايل همّه مش في إيدك لوحدك، سيبه على ربنا واعمل اللي تقدر عليه.',
  fear: 'طبيعي تخاف، وربنا قريب منك وأقوى من أي حاجة مخوّفاك.',
  sin: 'كلنا بنغلط، والباب لسه مفتوح. إنك زعلان من الذنب دي علامة خير.',
  provision: 'ربنا ييسّرها عليك. خد بالأسباب، ورزقك مكتوب ومحدش هياخده.',
  patience: 'عارف إن الحمل تقيل. مش لازم تبقى قوي طول الوقت، وربنا شايف تعبك.',
  ill: 'ربنا يشفي ويعافي. خد بالعلاج وكلام الدكتور، وده دعاء ومواساة معاه:',
  loss: 'البقاء لله، ربنا يرحم اللي راح ويصبّر قلبك. ابكي عادي، النبي ﷺ دمعت عينه على اللي بيحبهم.',
  thanks: 'الحمد لله، فرحتلك! تمّم فرحتك بالشكر:',
  anger: 'اسكت لحظة، وغيّر مكانك أو اقعد، واتوضى. الرد هيستنى.',
  wronged: 'حقك مش هيضيع عند ربنا. خد حقك بالطريق الصح، وادعي.',
  parents: 'أهلك باب كبير للجنة، حتى لو العلاقة صعبة أحيانًا. كلمة حلوة النهارده تفرق.',
  prayer: 'المهم إنك مهتم. ابدأ بالصلاة الجاية بس، وما تفكرش في اللي فات دلوقتي.',
  envy: 'الإحساس ده بيعدّي على ناس كتير. كل واحد له نصيبه، وانت شايف من حياة غيرك حتة بس.',
  choice: 'فكّر بهدوء، واستشير حد فاهم، واستخير ربنا.',
  people: 'الخلاف بيوجع، خصوصًا مع اللي بنحبهم. اللي يبدأ بالصلح هو الكسبان.',
}

async function ofSubject(s: Subject, others: Subject[], want: Want | null): Promise<Reply> {
  const [ayat, hadith, duas] = await Promise.all([ofRefs(s.ayat), ofRefs(s.hadith), ofRefs(s.duas)])
  const moments = s.moments.flatMap((id): Part[] => {
    const m = momentById(id)
    return m ? [{ k: 'link', title: `موقف: ${m.title}`, icon: 'book', href: `/journey/moments/${id}` }] : []
  })
  const next = others.map((x) => x.title)
  // Asked for one kind of text: that kind alone, one after another.
  const only = want === 'ayah' ? ayat : want === 'hadith' ? hadith : want === 'dua' ? duas : null
  if (only?.length) {
    const [first, ...rest] = only
    return reply([first], next, rest.map((p) => [p]))
  }
  const rounds: Part[][] = []
  for (let i = 0; i < Math.max(ayat.length, hadith.length, duas.length); i++) {
    const say: Part[] = i === 0 && duas[0] ? [{ k: 'say', text: 'وادعي بالدعاء ده:' }] : []
    rounds.push([ayat[i], hadith[i], ...say, duas[i], moments[i]].filter(Boolean) as Part[])
  }
  const [first, ...rest] = rounds
  const open = COMFORT[s.id]
  return reply([...(open ? [{ k: 'say', text: open } as Part] : []), ...first], next, rest)
}

const GOOD = 0.62
const SURE = 0.8

/** The hits worth showing: those that speak to most of what was asked. */
function worthy(hits: Hit[], words: number, factual: boolean, when: boolean): Hit[] {
  const kept = hits.filter((h) => {
    // The quiz answers one question exactly: a near one is a wrong answer.
    if (h.doc.kind === 'qa') return words > 1 && h.titled >= SURE && h.tight >= (when && /متي|عام|سنه/.test(fold(h.doc.title)) ? 0.3 : factual ? 0.6 : 0.8)
    // Words met in passing, in a text about something else, answer nothing.
    if (!h.titled) return h.covers >= 0.85 && (words > 2 || (words === 1 && h.dense))
    if (h.doc.kind === 'passage' && h.titled < SURE) return false
    return h.covers >= (words <= 2 ? 0.85 : GOOD)
  })
  return kept.filter((h) => h.score >= kept[0].score * 0.45)
}

async function ofSearch(question: string, want: Want | null, factual: boolean): Promise<Reply | null> {
  const words = contentWords(question)
  if (!words.length) return null
  if (want === 'ayah') {
    const passages = worthy(await searchCorpus(question, ['passage']), words.length, false, false).slice(0, 6)
    if (passages.length) return reply(await ofDoc(passages[0].doc), [], await Promise.all(passages.slice(1).map((h) => ofDoc(h.doc))))
    const { hits } = searchAyahs(words.join(' '), 12)
    if (!hits.length) return null
    const [first, ...rest] = hits.map((h): Part => ({
      k: 'ayah', source: { kind: 'ayah', surah: h.surah, from: h.numberInSurah, to: h.numberInSurah, ayat: [h.text.replace(/^۞\s*/, '')], cite: ayahPlace(h.surah, h.numberInSurah, h.numberInSurah), href: `/quran/${h.surah}?ayah=${h.numberInSurah}` },
    }))
    return reply([{ k: 'say', text: 'من القرآن:' }, first], [], rest.map((p) => [p]))
  }
  let good = worthy(await searchCorpus(question, want ? (want === 'story' ? ['story', 'passage'] : [want]) : factual ? ['qa', 'story', 'passage'] : undefined), words.length, factual, has(fold(question), 'متي|امتي'))
  if (!good.length) return null
  // «سيدنا موسى» is the prophet, before any Companion of the name.
  if (/سيدنا|النبي/.test(fold(question)) && want === 'story') {
    const prophet = (h: Hit) => h.doc.title.startsWith('قصة سيدنا')
    good = [...good.filter(prophet), ...good.filter((h) => !prophet(h))]
  }
  if (factual) good = [...good.filter((h) => h.doc.kind === 'qa'), ...good.filter((h) => h.doc.kind !== 'qa')]
  // One passage, and beside it the best of another kind.
  const [top] = good
  const beside = want || top.doc.kind === 'qa' ? undefined : good.find((h) => h.doc.kind !== top.doc.kind && h.doc.kind !== 'qa' && h.tight >= 0.5)
  const shown = beside ? [top, beside] : [top]
  const rest = good.filter((h) => !shown.includes(h)).slice(0, 8)
  const say = top.doc.kind === 'qa' || want ? [] : [{ k: 'say', text: 'أقرب حاجة لسؤالك لقيتها في كتب التطبيق:' } as Part]
  return reply([...say, ...shown.flatMap((h) => ofDoc(h.doc))], [], rest.map((h) => ofDoc(h.doc)))
}

/* ─────────────────────────── the answer ─────────────────────────── */

const RULING_NOTE = 'ده سؤال حكم شرعي، وأنا مش بفتي. اسأل دار الإفتاء أو عالم تثق فيه.'

/** `before` is the last answer: «كمان», «ليه؟» and «وبعدين؟» are said about it. The name is kept past it. */
export async function answer(question: string, before: Reply | null): Promise<Reply> {
  const said = await respond(question, before)
  const name = said.mem?.name ?? before?.mem?.name
  return name ? { ...said, mem: { ...said.mem, name } } : said
}

async function respond(question: string, before: Reply | null): Promise<Reply> {
  const text = fold(question)

  if (inDanger(question)) {
    return reply([
      { k: 'urgent', title: 'انت مهم، ومش لوحدك', text: 'لو بتفكر تأذي نفسك، كلّم حد بتثق فيه دلوقتي حالًا وخليه معاك، أو اتصل بالطوارئ. وكلّم دكتور نفسي: طلب المساعدة قوة مش ضعف.' },
      ...(await ofRefs(['q:94:5-6'])),
    ])
  }
  if (HURT.test(text)) {
    return reply([
      { k: 'urgent', title: 'اللي بيحصلك ده مش غلطتك', text: 'محدش له حق يأذيك. سلامتك الأول: ابعد عن المكان لو فيه خطر، وكلّم حد بتثق فيه يقف معاك، أو اتصل بالشرطة أو الطوارئ. ومش مطلوب منك تستحمل الأذى أو تسكت عليه.' },
      ...(await ofRefs(['q:14:42', 'r:203'])),
    ])
  }
  if (AGAIN.test(text)) {
    const [now, ...rest] = before?.more ?? []
    return now ? reply(now, [], rest) : reply([{ k: 'say', text: 'ده كل اللي عندي في الموضوع ده. اسألني في حاجة تانية.' }], STARTERS.slice(0, 4))
  }
  const said = before?.parts[0]?.k === 'say' ? before.parts[0].text : undefined
  // After someone spoke of harm, a short word is not small talk nor a riddle's answer: they are kept company.
  if (before?.parts[0]?.k === 'urgent' && !placeOf(question) && (text.split(' ').length <= 3 || isTelling(question))) {
    return { ...before, parts: [{ ...before.parts[0], title: 'أنا سامعك، وكلامك مهم', text: 'أنا برنامج، ومش كفاية لوحدي في حاجة زي دي. كلّم دلوقتي حد بتثق فيه وقوله: «أنا مش كويس، خليك معايا». ولو حاسس بخطر، اتصل بالطوارئ حالًا.' }], next: [], more: [] }
  }
  const worked = workedOut(question)
  if (worked) return reply([{ k: 'say', text: worked }])
  const follows = followUp(question, before?.mem ?? {}, !!before, !!before?.more.length)
  if (follows) {
    const [now, ...rest] = follows.more ? before!.more : []
    return { ...reply([{ k: 'say', text: follows.say }, ...(now ?? [])], follows.next, now ? rest : []), mem: follows.mem }
  }
  const talk = smallTalk(question, said)
  if (talk) return reply([{ k: 'say', text: talk.say }, ...(talk.link ? [{ k: 'link', ...talk.link } as Part] : [])])
  const greeted = afterGreeting(question)
  if (greeted) {
    const rest = await answer(greeted.rest, before)
    return greeted.salam && rest.parts[0]?.k !== 'urgent' ? { ...rest, parts: [{ k: 'say', text: 'وعليكم السلام ورحمة الله وبركاته.' }, ...rest.parts] } : rest
  }

  const factual = has(text, 'مين|متي|امتي|فين|اين|كام|كم|من هو|من هي|من هم') || /(ازاي|كيف) (مات|ماتت|توفي|استشهد|اتولد|ولد)|(مات|ماتت|توفي|استشهد) (ازاي|كيف)/.test(text)
  const want = factual ? null : wanted(text)
  const ruling = has(text, RULING) || /(^| )(هل|هو|هي) .*حرام|[^ ]+ حرام$/.test(text)

  // Asked for an ayah, a hadith or a dua, the books answer; for the rest of life, plain advice.
  // «هدفي إيه في الحياة» only looks like «آية في …».
  const book = want !== null && want !== 'story' && !(want === 'ayah' && /(^| )ايه (في|من)( |$)/.test(text) && !/قران/.test(text))
  const day = ruling || book ? undefined : DAYS.find((x) => x.asks.some((re) => re.test(text)))?.h
  if (day) return ofDay(day)
  // «حديث يطمّن القلب»: the kind asked for, from what the books say to the sad.
  if ((book || /^ايه /.test(text)) && /(^| )(ي|ت)(طمن|طمني|ريح|ريحني|هدي|هديني|صبرني|واسيني)( |$)/.test(text)) return ofSubject(SUBJECTS.find((s) => s.id === 'sad')!, [], want ?? 'ayah')
  if (!ruling && !factual && !book && text.split(' ').length <= 9 && WANTS_COMFORT.test(text)) return comfort()
  const known = FAQS.find((x) => (!ruling || x.h.settled) && x.asks.some((re) => re.test(text)))?.h
  if (known) return ofHowTo(known)
  const place = placeOf(question)
  if (place) return aboutPlace(place)

  if (!ruling && want !== 'story') {
    const h = HOWS.find((x) => (!factual || x.h.fact) && x.asks.some((re) => re.test(text)))?.h
    if (h && (!want || want === 'ayah' || h.id !== 'closer')) return ofHowTo(h)
  }

  const near = subjectsFor(question)
  const subjects = near.length && inPassing(question, near[0].id) ? [] : near
  const words = contentWords(question)
  // A question that says more than its subject does («متى مات النبي») is looked for first.
  const covered = words.every((w) => subjectsFor(w).some((x) => x.id === subjects[0]?.id))
  const specific = factual || (!covered && (want !== null || /(^| )(ازاي|كيف|ايه هو|ايه هي|ما هو|ما هي|يعني ايه|معني)( |$)/.test(text)))
  const feel = subjects.length && want !== 'story' && !ruling ? () => ofSubject(subjects[0], subjects.slice(1), want) : null

  // «دعاء للميت»: the book's own chapter on it, where it has one, before the subject's.
  if (feel && !specific && (want === 'dua' || want === 'hadith') && words.length) {
    const [top] = await searchCorpus(question, [want])
    if (top?.titled >= SURE) return (await ofSearch(question, want, false)) ?? feel()
  }
  if (feel && !specific) return feel()
  // Told, not asked: a passage that shares a word with it is no answer.
  if (!ruling && !want && isTelling(question)) return isTroubled(question) ? comfort() : reply([{ k: 'say', text: listen(question, said) }])
  const found = await ofSearch(question, want, factual)
  if (found) return ruling ? { ...found, parts: [{ k: 'say', text: `${RULING_NOTE} ده اللي في كتب التطبيق عن الموضوع:` }, ...found.parts.filter((p) => p.k !== 'say')] } : found
  if (feel && !factual) return feel()
  if (ruling) return reply([{ k: 'say', text: RULING_NOTE }])
  if (!factual && !want && isTroubled(question)) return comfort()
  if (OPINION.test(text)) return reply([{ k: 'say', text: 'أنا برنامج، فماليش رأي زيك. بس أساعدك تفكّر: إيه اللي عاجبك فيه، وإيه اللي مقلقك؟' }])

  return reply([
    { k: 'say', text: 'دي مش عندي، ومش هألّف لك إجابة. جرّب تسأل بكلمات تانية، أو احكيلي أكتر عن اللي محتاجه، أو اختار من دول:' },
    ...(words.length ? [{ k: 'link', title: 'دوّر في القرآن', icon: 'search', href: `/quran/search?q=${encodeURIComponent(words.join(' '))}` } as Part] : []),
  ], STARTERS)
}
