// ─────────────────────────────────────────────────────────────────────────────
// «النهارده»: a feed of posts built from what the app already holds.
//
// Nothing is written ahead of time and nothing is stored. Each post is drawn
// from the app's own data — the mushaf and its easy tafsir, the memorization
// map, the tajweed lessons, the seerah, the prophets' stories, the Companions
// and their map, the Names, the Nawawi forty and how to live by them, the hundred sunan, the books, the tadabbur indexes, the
// adhkar — and from
// what the reader has put on the phone: the voice they chose for the mushaf
// and the surahs in the downloads.
//
// The draw is seeded by the day, the visit and the page: every time the page
// is opened its posts come in a new order, and the next day draws from a new
// seed altogether. Scrolling to the end draws the next page of the same visit.
// ─────────────────────────────────────────────────────────────────────────────

import type { ImageSourcePropType } from 'react-native'
import type { IconName } from '@/components/Icons'
import type { SavedText } from '@/store/savedTexts'
import { ayahKey, textKey } from '@/store/savedTexts'
import { getEasyAyah, hasEasyTafsir } from '@/services/easyTafsir'
import { getPassageExplanation } from '@/services/bookExplain'
import { ayahsIn, savedAyahs, voiceOf } from '@/services/ayahAudio'
import { useAyahAudio } from '@/store/ayahAudio'
import { packUri, useTajweedPack, PACK_TOTAL } from '@/services/tajweedAudio'
import { useDownloads, type DownloadedItem } from '@/store/downloads'
import { allThemes, sectionById, surahInfo, surahName, toArabicNum } from '@/memorizeMap'
import { TAJWEED_BRANCHES } from '@/tajweedLessons'
import { SEERAH, SEERAH_TITLE } from '@/seerah'
import { SAHABA, SAHABA_TITLE } from '@/sahaba'
import { neighboursOf, KIND_NAMES } from '@/sahabaLinks'
import { NAMES } from '@/namesOfAllah'
import { HADITHS } from '@/hadithNawawi'
import { PROPHET_STORIES, PROPHETS_TITLE } from '@/prophetStories'
import { prophetTextsOf } from '@/prophetTexts'
import { PROPHET_ART } from '@/prophetArt'
import { refText, SUNAN, SUNAN_TITLE, whenOf } from '@/sunan'
import { parseHijri, seasonsOf, slotState } from '@/sunnahDay'
import { timesOf } from '@/store/sunan'
import { getPrayerDay, type PrayerDay } from '@/api'
import { usePrayerSettings } from '@/store/prayer'
import { TAZKIYAH_BOOKS } from '@/tazkiyahBooks'
import { indexGroups, type IndexKind } from '@/tadabburIndexes'
import { DUAS, DUA_CATEGORIES } from '@/duas'
import { QUESTIONS, categoryName } from '@/trivia'
import {
  BOOKS_ART, HADITH_ART, LIBRARY_COVER, NAMES_ART, PROPHETS_ART, SAHABA_ART, SEERAH_ART, SUNNAH_POST_ART,
} from '@/libraryArt'

/* ─────────────────────────────── the post ─────────────────────────────── */

export type PostKind =
  | 'tafsir' | 'listen' | 'memorize' | 'tajweed' | 'seerah' | 'prophets' | 'sahaba'
  | 'sahabaMap' | 'names' | 'hadith' | 'sunnah' | 'books' | 'tadabbur' | 'dhikr' | 'surah' | 'poll' | 'note'

/** One piece of a post's body, drawn in order. */
export type Block =
  /** Mushaf text, on the mushaf's own paper and face. */
  | { type: 'quran'; text: string; ref: string }
  /** Plain prose, with an optional heading above it. */
  | { type: 'text'; text: string; heading?: string }
  /** Two names tied by a line: the Companions' map, the memorization map. */
  | { type: 'link'; a: string; b: string; label: string }
  /** A small set of letters or words, as chips. */
  | { type: 'chips'; items: string[] }
  /**
   * A poll from «سلّم العلم»: the options, and how the page voted on them —
   * the right answer always ahead — shown once the reader has voted.
   */
  | { type: 'poll'; options: string[]; correct: number; pct: number[]; voters: number; explanation?: string }

/** Something to hear, from a file already on the phone. */
export type PostAudio =
  /** A short clip played in the feed itself: an ayah, a tajweed example. */
  | { type: 'clip'; uri: string; label: string; sub?: string }
  /** A whole surah from the downloads, handed to the player bar. */
  | { type: 'track'; item: DownloadedItem; label: string; sub?: string }

export interface Post {
  /** Unique in the day's feed; also what stops the same thing appearing twice. */
  id: string
  kind: PostKind
  /** What the post is, under the page's name — «آية اليوم وتفسيرها الميسر». */
  author: string
  /** Under the author: what part of the app it is from. */
  where: string
  /** A picture under the words, on some posts and not others, as a feed mixes them. */
  image?: ImageSourcePropType
  /** The post's own picture, used in place of its kind's when it is drawn with one. */
  art?: ImageSourcePropType
  /** The post's first line, in bold. */
  title?: string
  blocks: Block[]
  audio?: PostAudio
  /** What the heart keeps in «المفضلة», when there is something to keep. */
  save?: Omit<SavedText, 'savedAt'>
  /** The text the share button sends. */
  share: string
}

/** What each kind is, for the strip of circles at the top and the avatars. */
export const KINDS: { kind: PostKind; label: string; icon: IconName; art: ImageSourcePropType }[] = [
  { kind: 'tafsir', label: 'تفسير', icon: 'tafsir', art: require('../../assets/bgSounds/quranBg.jpg') },
  { kind: 'listen', label: 'اسمع آية', icon: 'headphones', art: require('../../assets/bgSounds/ListenBg.jpg') },
  { kind: 'surah', label: 'سورة', icon: 'download', art: require('../../assets/bgSounds/DownloadBg.jpg') },
  { kind: 'memorize', label: 'خريطة الحفظ', icon: 'memorize', art: require('../../assets/bgSounds/memorizeBg.jpg') },
  { kind: 'tajweed', label: 'تجويد', icon: 'school', art: require('../../assets/tajweed-cover.jpg') },
  { kind: 'seerah', label: 'السيرة', icon: 'mosque', art: SEERAH_ART },
  { kind: 'prophets', label: 'قصص الأنبياء', icon: 'book', art: PROPHETS_ART },
  { kind: 'sahaba', label: 'الصحابة', icon: 'heart', art: SAHABA_ART },
  { kind: 'sahabaMap', label: 'خريطة الصحابة', icon: 'map', art: require('../../assets/sahaba.jpeg') },
  { kind: 'names', label: 'أسماء الله', icon: 'tahlil', art: NAMES_ART },
  { kind: 'hadith', label: 'حديث', icon: 'scroll', art: HADITH_ART },
  { kind: 'sunnah', label: 'أحيِ سنة', icon: 'leaf', art: SUNNAH_POST_ART },
  { kind: 'books', label: 'الكتب', icon: 'book', art: BOOKS_ART },
  { kind: 'tadabbur', label: 'تدبر', icon: 'bulb', art: LIBRARY_COVER },
  { kind: 'poll', label: 'استطلاع', icon: 'games', art: require('../../assets/bgStart.jpg') },
  { kind: 'dhikr', label: 'ذكر ودعاء', icon: 'salawat', art: require('../../assets/duas-cover.jpg') },
  { kind: 'note', label: 'منشور', icon: 'bulb', art: LIBRARY_COVER },
]

/**
 * Kinds that come twice in each round of the kinds: each has several posts to
 * a story or a hadith, and once a round would leave most of them unseen.
 */
const TWICE: PostKind[] = ['prophets', 'hadith']

/**
 * Told in a lesson whose picture is another prophet's — the ark, the whale —
 * so their posts take the series' own picture instead.
 */
const NOT_PICTURED = ['هود', 'إسحاق', 'يعقوب', 'زكريا', 'يحيى']

/** Kinds that are words alone and never carry a picture. */
const NO_IMAGE: PostKind[] = ['poll', 'note']

export const kindInfo = (kind: PostKind) => KINDS.find((k) => k.kind === kind)!

/* ─────────────────────────────── the draw ─────────────────────────────── */

/** A small seeded generator (mulberry32): the same seed, the same draws. */
export type Rng = () => number

function mulberry32(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

const pick = <T,>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]
const int = (rng: Rng, n: number) => Math.floor(rng() * n)

/** Today, as the key the draw is seeded by. Local time: a new feed at the reader's midnight. */
export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/* ─────────────────────────────── sources ─────────────────────────────── */

let quran: string[][] | null = null
/** The mushaf text, read once the first post needs it. */
function ayahText(surah: number, ayah: number): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (!quran) quran = require('../../assets/quran-simple.json') as string[][]
  return quran[surah - 1]?.[ayah - 1] ?? ''
}

let tajweedAyat: Record<string, string> | null = null
function tajweedAyah(surah: number, ayah: number): string {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (!tajweedAyat) tajweedAyat = require('../../assets/tajweed-ayat.json') as Record<string, string>
  return tajweedAyat[`${surah}:${ayah}`] ?? ayahText(surah, ayah)
}

const ref = (surah: number, ayah: number) => `سورة ${surahName(surah)} · ${toArabicNum(ayah)}`
const refRange = (surah: number, from: number, to: number) =>
  from === to ? ref(surah, from) : `سورة ${surahName(surah)} · ${toArabicNum(from)}–${toArabicNum(to)}`

/** A paragraph worth a post: long enough to say something, short enough to read in the feed. */
function goodParagraph(rng: Rng, paragraphs: string[]): string | null {
  const fit = paragraphs.filter((p) => p.length >= 90 && p.length <= 900)
  const pool = fit.length ? fit : paragraphs.filter((p) => p.length >= 40)
  return pool.length ? pick(rng, pool) : null
}

/** The first few sentences of a long text, for a post that links to the rest. */
function lead(text: string, max = 600): string {
  const t = text.trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max)
  const stop = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('،'), cut.lastIndexOf('\n'))
  return `${(stop > max * 0.5 ? cut.slice(0, stop + 1) : cut).trim()} …`
}

/** A few points as one block, a dash before each. */
const bullets = (items: readonly string[]) => items.map((t) => `– ${t}`).join('\n')

/** Text from the bundled files, without stray carriage returns or edge space. */
const clean = (s: string) => s.replace(/\r/g, '').trim()

/** The chosen voice's folder, listed once a minute at most rather than on every page. */
let listed: { voice: string; at: number; list: ReturnType<typeof savedAyahs> } | null = null
function savedFor(voice: Parameters<typeof savedAyahs>[0]) {
  if (!listed || listed.voice !== voice || Date.now() - listed.at > 60_000) {
    listed = { voice, at: Date.now(), list: savedAyahs(voice) }
  }
  return listed.list
}

/** Today's prayers and hijri date; null when they are slow to come, so a page never waits on the network. */
function today(): Promise<PrayerDay | null> {
  const { city, country, method } = usePrayerSettings.getState()
  return Promise.race([
    getPrayerDay(city, country, method).catch(() => null),
    new Promise<null>((res) => setTimeout(() => res(null), 400)),
  ])
}

/** The written posts bundled with the app: seerah, Companions, ayat, prophets, reflections, questions. */
type Written = { id: number; category: string; emoji: string; text: string }
let written: Written[] | null = null
function writtenPosts(): Written[] {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  if (!written) written = (require('../../assets/islamic_posts_1000.json') as { posts: Written[] }).posts
  return written
}

/**
 * The written «أسئلة مشوقة» as polls. The file gives each question with its
 * answer in brackets; here each one — matched by a piece of its wording — has
 * the right answer first and three wrong ones that sound as likely.
 */
const QUIZ: { match: string; q: string; options: [string, string, string, string]; note?: string }[] = [
  { match: 'أمين هذه الأمة', q: 'من هو الصحابي الذي عُرف بلقب «أمين هذه الأمة»؟', options: ['أبو عبيدة بن الجراح', 'عمر بن الخطاب', 'أبو بكر الصديق', 'عثمان بن عفان'] },
  { match: 'عروس القرآن', q: 'ما هي السورة التي تُسمّى «عروس القرآن»؟', options: ['سورة الرحمن', 'سورة يس', 'سورة الملك', 'سورة الكهف'], note: 'سورة الرحمن تُسمّى عروس القرآن، وسورة يس تُسمّى قلب القرآن.' },
  { match: 'دعوة سيدنا نوح', q: 'كم عدد سنوات دعوة سيدنا نوح عليه السلام لقومه؟', options: ['٩٥٠ سنة', '٥٠٠ سنة', '١٠٠٠ سنة', '٣٠٠ سنة'], note: '﴿فَلَبِثَ فِيهِمْ أَلْفَ سَنَةٍ إِلَّا خَمْسِينَ عَامًا﴾' },
  { match: 'اهتز لموته', q: 'من هو الصحابي الذي اهتز لموته عرش الرحمن؟', options: ['سعد بن معاذ', 'سعد بن أبي وقاص', 'حمزة بن عبد المطلب', 'مصعب بن عمير'] },
  { match: 'تبدأ بالتسبيح', q: 'ما هي السورة التي تبدأ بالتسبيح وتنتهي بالتسبيح؟', options: ['سورة الحشر', 'سورة الحديد', 'سورة الجمعة', 'سورة الأعلى'] },
  { match: 'أول من ركب الخيل', q: 'من هو أول من ركب الخيل؟', options: ['إسماعيل عليه السلام', 'إبراهيم عليه السلام', 'داود عليه السلام', 'سليمان عليه السلام'] },
  { match: '«الدنيا» وكلمة «الآخرة»', q: 'كم مرة ذُكرت كلمة «الدنيا» وكلمة «الآخرة» في القرآن؟', options: ['١١٥ مرة لكل منهما', '٧٠ مرة لكل منهما', '١٠٠ مرة لكل منهما', '٢٠٠ مرة لكل منهما'] },
  { match: 'ذُكر اسمه صريحًا', q: 'من هو الصحابي الوحيد الذي ذُكر اسمه صريحًا في القرآن الكريم؟', options: ['زيد بن حارثة', 'أبو بكر الصديق', 'بلال بن رباح', 'علي بن أبي طالب'] },
  { match: 'سبعون ألف ملك', q: 'ما هي السورة التي نزلت كاملة دفعة واحدة وشيّعها سبعون ألف ملك؟', options: ['سورة الأنعام', 'سورة البقرة', 'سورة الكهف', 'سورة يس'] },
  { match: '«ذو النون»', q: 'من هو النبي الذي أُطلق عليه لقب «ذو النون»؟', options: ['يونس عليه السلام', 'يوسف عليه السلام', 'نوح عليه السلام', 'إلياس عليه السلام'] },
  { match: 'استُشهد حمزة', q: 'في أي غزوة استُشهد حمزة بن عبد المطلب رضي الله عنه؟', options: ['غزوة أحد', 'غزوة بدر', 'غزوة الخندق', 'غزوة حنين'] },
  { match: 'أطول آية', q: 'ما هي أطول آية في القرآن الكريم؟', options: ['آية الدَّين', 'آية الكرسي', 'آية النور', 'آية المواريث'], note: 'آية الدَّين في سورة البقرة، الآية ٢٨٢.' },
  { match: 'أول من آمنت', q: 'من هي أول من آمنت بالنبي ﷺ من النساء؟', options: ['السيدة خديجة بنت خويلد', 'السيدة عائشة بنت أبي بكر', 'السيدة فاطمة الزهراء', 'أسماء بنت أبي بكر'] },
  { match: 'اسم الناقة', q: 'ما اسم الناقة التي كان يركبها النبي ﷺ في الهجرة؟', options: ['القصواء', 'البيضاء', 'الشهباء', 'الدهماء'] },
  { match: 'أبواب الجنة', q: 'كم عدد أبواب الجنة وكم عدد أبواب النار؟', options: ['٨ للجنة و٧ للنار', '٧ للجنة و٨ للنار', '١٠ للجنة و٧ للنار', '٨ للجنة و٨ للنار'] },
  { match: 'سُخرت له الريح', q: 'من هو النبي الذي سُخّرت له الريح والجن؟', options: ['سليمان عليه السلام', 'داود عليه السلام', 'موسى عليه السلام', 'إبراهيم عليه السلام'] },
  { match: 'تخلو من البسملة', q: 'ما هي السورة التي تخلو من البسملة في أولها؟', options: ['سورة التوبة', 'سورة الأنفال', 'سورة الفاتحة', 'سورة الإخلاص'] },
  { match: '«ترجمان القرآن»', q: 'من هو الصحابي الذي لُقّب بـ«ترجمان القرآن»؟', options: ['عبد الله بن عباس', 'عبد الله بن مسعود', 'زيد بن ثابت', 'أُبيّ بن كعب'] },
  { match: 'فتح مكة', q: 'في أي سنة هجرية كان فتح مكة؟', options: ['السنة الثامنة', 'السنة السادسة', 'السنة العاشرة', 'السنة الخامسة'] },
  { match: 'قيام الليل كله', q: 'ما هي الصلاة التي تساوي أجر قيام الليل كله؟', options: ['العشاء والفجر في جماعة', 'صلاة الضحى', 'صلاة الوتر', 'المغرب في جماعة'] },
]

/**
 * A written question as a poll. Its order and its votes are drawn from the
 * question itself, not the day, so a vote kept from yesterday still points
 * at the same option.
 */
function quizPost(p: Written): Post | null {
  const quiz = QUIZ.find((x) => p.text.includes(x.match))
  if (!quiz) return null
  const rng = mulberry32(hash(quiz.q))
  const order = shuffle(rng, [0, 1, 2, 3])
  const options = order.map((k) => quiz.options[k])
  const correct = order.indexOf(0)
  return {
    id: `quiz:${hash(quiz.q)}`,
    kind: 'note',
    author: 'استطلاع رأي · أسئلة مشوقة',
    where: 'رفيق المسلم',
    title: `${p.emoji} ${quiz.q}`,
    blocks: [{
      type: 'poll',
      options,
      correct,
      pct: pollSplit(rng, options.length, correct, 2),
      voters: 300 + int(rng, 4200),
      explanation: quiz.note,
    }],
    share: `${quiz.q}\n\n${options.map((o, i) => `${i + 1}. ${o}`).join('\n')}`,
  }
}

/* ─────────────────────────────── generators ─────────────────────────────── */

type Gen = (rng: Rng) => Promise<Post | null> | Post | null

const TOTAL_SURAHS = 114

const GENERATORS: Record<PostKind, Gen> = {
  /** An ayah and its very-simple tafsir. */
  async tafsir(rng) {
    for (let tries = 0; tries < 6; tries++) {
      const surah = 1 + int(rng, TOTAL_SURAHS)
      if (!hasEasyTafsir(surah)) continue
      const ayah = 1 + int(rng, ayahsIn(surah))
      const easy = await getEasyAyah(surah, ayah)
      if (!easy) continue
      const text = ayahText(surah, ayah)
      const blocks: Block[] = [
        { type: 'quran', text, ref: ref(surah, ayah) },
        { type: 'text', heading: 'معناها ببساطة', text: clean(easy.t) },
      ]
      if (easy.n) blocks.push({ type: 'text', heading: 'لمسة', text: clean(easy.n) })
      return {
        id: `tafsir:${surah}:${ayah}`,
        kind: 'tafsir',
        author: 'آية اليوم وتفسيرها الميسر',
        where: 'التفسير الميسّر جدًا',
        blocks,
        save: { id: ayahKey(surah, ayah, ayah), kind: 'ayah', text, source: ref(surah, ayah), route: `/quran/${surah}?ayah=${ayah}`, surah, from: ayah, to: ayah },
        share: `${text}\n﴿${ref(surah, ayah)}﴾\n\n${clean(easy.t)}`,
      }
    }
    return null
  },

  /** An ayah in the voice the reader chose — only what that voice has on the phone. */
  listen(rng) {
    const voice = useAyahAudio.getState().voice
    const have = savedFor(voice)
    if (!have.length) return null
    const { surah, ayah, uri } = pick(rng, have)
    const text = ayahText(surah, ayah)
    return {
      id: `listen:${surah}:${ayah}`,
      kind: 'listen',
      author: 'اسمع آية',
      where: `بصوت ${voiceOf(voice).name}`,
      blocks: [{ type: 'quran', text, ref: ref(surah, ayah) }],
      audio: { type: 'clip', uri, label: `استمع بصوت الشيخ ${voiceOf(voice).name}`, sub: 'قارئك المفضّل' },
      save: { id: ayahKey(surah, ayah, ayah), kind: 'ayah', text, source: ref(surah, ayah), route: `/quran/${surah}?ayah=${ayah}`, surah, from: ayah, to: ayah },
      share: `${text}\n﴿${ref(surah, ayah)}﴾`,
    }
  },

  /** A whole surah from the downloads, played in the player bar. */
  surah(rng) {
    const items = useDownloads.getState().items
    if (!items.length) return null
    const item = pick(rng, items)
    const info = item.surahId ? surahInfo(item.surahId) : null
    const blocks: Block[] = []
    if (info) {
      blocks.push({
        type: 'chips',
        items: [info.place, `ترتيب نزولها ${toArabicNum(info.nuzul_order)}`, `${toArabicNum(ayahsIn(item.surahId!))} آية`],
      })
      if (info.thread) blocks.push({ type: 'text', heading: 'محور السورة', text: info.thread })
    }
    if (item.surahId) blocks.unshift({ type: 'quran', text: ayahText(item.surahId, 1), ref: ref(item.surahId, 1) })
    return {
      id: `surah:${item.id}`,
      kind: 'surah',
      author: 'من تحميلاتك',
      where: item.reciterName ? `بصوت ${item.reciterName}` : 'التحميلات',
      title: item.title,
      blocks,
      audio: { type: 'track', item, label: `استمع لسورة ${item.surahId ? surahName(item.surahId) : item.title} كاملة`, sub: item.reciterName ? `بصوت ${item.reciterName}` : 'من تحميلاتك' },
      share: `${item.title}${item.reciterName ? ` · ${item.reciterName}` : ''}`,
    }
  },

  /** Two passages from two surahs, tied by the theme they share. */
  memorize(rng) {
    const themes = allThemes().filter((t) => new Set(t.ids.map((id) => id.split('.')[0])).size >= 2)
    if (!themes.length) return null
    const theme = pick(rng, themes)
    const a = sectionById(pick(rng, theme.ids))
    const others = theme.ids.map(sectionById).filter((s): s is NonNullable<typeof s> => !!s && !!a && s.surah !== a.surah)
    if (!a || !others.length) return null
    const b = pick(rng, others)
    const ta = ayahText(a.surah, a.from)
    const tb = ayahText(b.surah, b.from)
    return {
      id: `memorize:${a.id}:${b.id}`,
      kind: 'memorize',
      author: 'خريطة الحفظ',
      where: `موضوع: ${theme.name}`,
      title: theme.name,
      blocks: [
        { type: 'link', a: `سورة ${surahName(a.surah)}`, b: `سورة ${surahName(b.surah)}`, label: theme.name },
        { type: 'text', heading: a.title, text: refRange(a.surah, a.from, a.to) },
        { type: 'quran', text: ta, ref: ref(a.surah, a.from) },
        { type: 'text', heading: b.title, text: refRange(b.surah, b.from, b.to) },
        { type: 'quran', text: tb, ref: ref(b.surah, b.from) },
      ],
      share: `«${theme.name}» في سورتين:\n\n${ta}\n﴿${ref(a.surah, a.from)}﴾\n\n${tb}\n﴿${ref(b.surah, b.from)}﴾`,
    }
  },

  /** A tajweed rule, an ayah it is heard in, and Al-Husary when the pack is on the phone. */
  tajweed(rng) {
    const branch = pick(rng, TAJWEED_BRANCHES)
    const lesson = pick(rng, branch.lessons)
    const blocks: Block[] = [
      { type: 'text', heading: 'يعني إيه', text: lesson.what },
      { type: 'text', heading: 'بنقرأه إزاي', text: lesson.how },
    ]
    if (lesson.letters?.length) blocks.push({ type: 'chips', items: lesson.letters })
    if (lesson.rhyme) blocks.push({ type: 'text', text: `«${lesson.rhyme}»` })
    const ex = lesson.examples.length ? pick(rng, lesson.examples) : null
    let audio: PostAudio | undefined
    if (ex) {
      blocks.push({ type: 'quran', text: tajweedAyah(ex.s, ex.a), ref: ref(ex.s, ex.a) })
      blocks.push({ type: 'text', heading: 'اسمع هنا', text: ex.note })
      // Counted here and not as the feed opens: it lists a folder, for this one kind of post.
      useTajweedPack.getState().refresh()
      const pack = useTajweedPack.getState()
      if (pack.saved >= PACK_TOTAL) audio = { type: 'clip', uri: packUri(ex.s, ex.a), label: 'الشيخ محمود خليل الحصري', sub: 'اسمع الحكم في الآية' }
    }
    return {
      id: `tajweed:${lesson.id}:${ex ? `${ex.s}:${ex.a}` : ''}`,
      kind: 'tajweed',
      author: 'معلومة تجويد',
      where: branch.title,
      title: lesson.title,
      blocks,
      audio,
      share: `${lesson.title}\n\n${lesson.what}\n${lesson.how}`,
    }
  },

  /** A paragraph from the seerah. */
  seerah(rng) {
    const index = int(rng, SEERAH.length)
    const chapter = SEERAH[index]
    const section = pick(rng, chapter.sections)
    const text = section ? goodParagraph(rng, section.paragraphs) : null
    if (!text) return null
    const route = `/seerah/${index}`
    return {
      id: `seerah:${index}:${text.length}`,
      kind: 'seerah',
      author: 'من السيرة',
      where: SEERAH_TITLE,
      title: chapter.title,
      blocks: [{ type: 'text', heading: section.title ?? undefined, text }],
      save: { id: textKey(route, text), kind: 'seerah', text, source: `${SEERAH_TITLE} · ${chapter.title}`, route },
      share: `${chapter.title}\n\n${text}`,
    }
  },

  /**
   * From a prophet's written story: the story itself, what it teaches, a
   * pause over it, the sign he was given, or what he endured.
   */
  prophets(rng) {
    const lesson = pick(rng, PROPHET_STORIES)
    const texts = prophetTextsOf(lesson.file)
    if (!texts.length) return null
    const p = pick(rng, texts)
    const facet = pick(rng, ['story', 'lessons', 'thought', 'miracle', 'endured'] as const)
    const route = `/prophets/${lesson.file}`
    // The file brackets the ayah for the reading page; the post draws its own.
    const ayah: Block = { type: 'quran', text: p.ayah.text.replace(/[﴿﴾]/g, ''), ref: p.ayah.source }
    const whole = p.part ? `${p.name} · ${p.part}` : p.name

    const make = (author: string, title: string, text: string, blocks: Block[]): Post => ({
      id: `prophets:${lesson.file}:${p.name}:${facet}`,
      kind: 'prophets',
      author: `${PROPHETS_TITLE} · ${author}`,
      where: whole,
      art: NOT_PICTURED.some((n) => p.name.startsWith(n)) ? undefined : PROPHET_ART[lesson.item.slug],
      title,
      blocks,
      save: { id: textKey(route, text), kind: 'book', text, source: `${PROPHETS_TITLE} · ${p.name}`, route },
      share: `${title}\n\n${text}`,
    })

    switch (facet) {
      case 'story':
        return make(p.nickname, whole, [p.hook, ...p.story].join('\n'), [
          { type: 'text', text: p.hook },
          ...p.story.map((text): Block => ({ type: 'text', text })),
          ayah,
        ])
      case 'lessons': {
        const points = bullets(p.lessons)
        return make('نتعلم إيه؟', whole, `${points}\n\n${p.takeaway}`, [
          { type: 'text', text: points },
          { type: 'text', text: p.takeaway },
          ayah,
        ])
      }
      case 'thought':
        return make('وقفة', whole, `${p.thought}\n\nاسأل نفسك: ${p.question}`, [
          { type: 'text', text: p.thought },
          { type: 'text', heading: 'اسأل نفسك', text: p.question },
        ])
      case 'miracle':
        return make(p.nickname, whole, `${p.miracle.title}: ${p.miracle.description}`, [
          { type: 'text', heading: p.miracle.title, text: p.miracle.description },
          ayah,
        ])
      case 'endured': {
        const points = bullets(p.endured)
        return make('ابتلاؤه', whole, `${points}\n\n${p.takeaway}`, [
          { type: 'text', text: points },
          { type: 'text', text: p.takeaway },
        ])
      }
    }
  },

  /** Who a Companion was, or a moment they are remembered by. */
  sahaba(rng) {
    const index = int(rng, SAHABA.length)
    const sahabi = SAHABA[index]
    const section = pick(rng, sahabi.sections)
    const text = section ? goodParagraph(rng, section.paragraphs) : null
    if (!text) return null
    const route = `/sahaba/${index}`
    return {
      id: `sahaba:${index}:${text.length}`,
      kind: 'sahaba',
      author: 'قصص الصحابة',
      where: sahabi.title,
      title: `${sahabi.name} ${sahabi.female ? 'رضي الله عنها' : 'رضي الله عنه'}`,
      blocks: [{ type: 'text', heading: section.title ?? undefined, text }],
      save: { id: textKey(route, text), kind: 'sahaba', text, source: `${SAHABA_TITLE} · ${sahabi.name}`, route },
      share: `${sahabi.name}\n\n${text}`,
    }
  },

  /** Two Companions and what ties them. */
  sahabaMap(rng) {
    for (let tries = 0; tries < 4; tries++) {
      const sahabi = pick(rng, SAHABA)
      const near = neighboursOf(sahabi.id)
      if (!near.length) continue
      const n = pick(rng, near)
      const other = SAHABA.find((x) => x.id === n.id)
      if (!other) continue
      return {
        id: `sahabaMap:${sahabi.id}:${n.id}`,
        kind: 'sahabaMap',
        author: 'خريطة الصحابة',
        where: KIND_NAMES[n.kind],
        blocks: [
          { type: 'link', a: sahabi.name, b: other.name, label: n.label },
          { type: 'text', text: n.why },
        ],
        share: `${sahabi.name} و${other.name}: ${n.label}\n\n${n.why}`,
      }
    }
    return null
  },

  /** One of the Names, what it means, and its plain explanation. */
  async names(rng) {
    const name = pick(rng, NAMES)
    const explain = await getPassageExplanation('names', String(name.id)).catch(() => null)
    const blocks: Block[] = [{ type: 'text', heading: 'المعنى', text: name.meaningAr }]
    if (explain) blocks.push({ type: 'text', heading: 'ببساطة', text: lead(explain) })
    if (name.virtue) blocks.push({ type: 'text', heading: 'فضله', text: name.virtue })
    const route = `/names/${name.id}`
    return {
      id: `names:${name.id}`,
      kind: 'names',
      author: 'أسماء الله الحسنى',
      where: `الاسم ${toArabicNum(name.id)} من ${toArabicNum(NAMES.length)}`,
      title: name.name,
      blocks,
      save: { id: textKey(route, name.meaningAr), kind: 'book', text: `${name.name}: ${name.meaningAr}`, source: `أسماء الله الحسنى · ${name.name}`, route },
      share: `${name.name}\n\n${name.meaningAr}`,
    }
  },

  /**
   * From the Forty: the hadith with its plain explanation, how to live by it,
   * or the one small thing it asks of today.
   */
  async hadith(rng) {
    const h = pick(rng, HADITHS)
    const route = `/hadith/${h.index}`
    const facet = h.life ? pick(rng, ['text', 'life', 'today'] as const) : 'text'
    const base = {
      kind: 'hadith' as const,
      where: `الأربعون النووية · ${h.title}`,
      title: h.name,
      save: { id: textKey(route, h.text), kind: 'hadith' as const, text: h.text, source: `الأربعون النووية · ${h.title}`, route },
    }
    // The post's head does not say `where`, so which hadith it is is said here.
    const from: Block = { type: 'chips', items: ['الأربعون النووية', h.title] }

    if (h.life && facet === 'life') {
      const points = bullets(h.life.life)
      return {
        ...base,
        id: `hadith:${h.index}:life`,
        author: 'الأربعون النووية · عيش بالحديث',
        blocks: [
          { type: 'text', text: h.life.simple },
          { type: 'text', heading: 'إزاي أستفيد بيه في حياتي', text: `\n${points}` },
          from,
        ],
        share: `${h.name}\n\n${h.life.simple}\n\nإزاي أستفيد بيه في حياتي:\n${points}\n\nالأربعون النووية · ${h.title}`,
      }
    }
    if (h.life && facet === 'today') {
      return {
        ...base,
        id: `hadith:${h.index}:today`,
        author: 'الأربعون النووية · جرّب النهارده',
        blocks: [
          { type: 'text', text: h.life.simple },
          { type: 'text', heading: 'جرّب النهارده', text: h.life.today },
          from,
        ],
        share: `${h.name}\n\n${h.life.simple}\n\nجرّب النهارده: ${h.life.today}\n\nالأربعون النووية · ${h.title}`,
      }
    }
    const explain = await getPassageExplanation('nawawi', String(h.index)).catch(() => null)
    const plain = lead(explain ?? h.life?.simple ?? h.description)
    return {
      ...base,
      id: `hadith:${h.index}`,
      author: 'الأربعون النووية · شرح الحديث',
      blocks: [
        { type: 'text', text: lead(h.text, 700) },
        { type: 'text', heading: 'ببساطة', text: plain },
        from,
      ],
      share: `${h.text}\n\n${plain}`,
    }
  },

  /**
   * One of the hundred sunan: how to do it and its hadith. One tied to a
   * season — Friday, Arafah, the Eid — comes only in it, and then half the time.
   */
  async sunnah(rng) {
    const day = await today()
    const now = new Date()
    const minute = now.getHours() * 60 + now.getMinutes()
    const times = timesOf(day)
    const seasons = seasonsOf(parseHijri(day?.hijri), now.getDay())
    const inSeason = seasons.flatMap(({ season, eve }) => SUNAN
      .filter((x) => x.meta.season === season && (eve || slotState(x.meta.slot ?? 'any', times, minute).state !== 'over'))
      .map((sunnah) => ({ sunnah, eve })))
    const always = SUNAN.filter((x) => !x.meta.season).map((sunnah) => ({ sunnah, eve: false }))
    const { sunnah, eve } = pick(rng, inSeason.length && rng() < 0.5 ? inSeason : always)
    const blocks: Block[] = [
      { type: 'text', heading: 'طبّقها كده', text: sunnah.meta.how },
      { type: 'text', heading: 'الحديث', text: sunnah.text },
    ]
    if (sunnah.note) blocks.push({ type: 'text', text: sunnah.note })
    const when = eve ? 'بكرة — استعد من النهارده' : whenOf(sunnah)
    // The post's head does not say `where`, so when it is done is said here.
    blocks.push({ type: 'chips', items: [when, refText(sunnah)] })
    const route = `/sunan/${sunnah.n}`
    return {
      id: `sunnah:${sunnah.n}`,
      kind: 'sunnah',
      author: SUNAN_TITLE,
      where: when,
      title: sunnah.name,
      blocks,
      save: { id: textKey(route, sunnah.text), kind: 'sunnah', text: sunnah.text, source: `${SUNAN_TITLE} · ${sunnah.name}`, route },
      share: `${sunnah.name}\n\n${sunnah.meta.how}\n\n${sunnah.text}\n${refText(sunnah)}`,
    }
  },

  /** A passage from one of the books. */
  books(rng) {
    const books = TAZKIYAH_BOOKS.filter((b) => b.id !== 'riyad_al_salihin')
    const book = pick(rng, books)
    const index = int(rng, book.chapters.length)
    const chapter = book.chapters[index]
    const text = chapter ? goodParagraph(rng, chapter.entries) : null
    if (!text) return null
    const route = `/books/${book.id}/${index}`
    return {
      id: `books:${book.id}:${index}:${text.length}`,
      kind: 'books',
      author: book.titleAr,
      where: book.authorAr,
      title: chapter.titleAr,
      blocks: [{ type: 'text', text: lead(text, 700) }],
      save: { id: textKey(route, text), kind: 'book', text, source: `${book.titleAr} · ${chapter.titleAr}`, route },
      share: `${text}\n\n— ${book.titleAr}`,
    }
  },

  /** From the tadabbur indexes: ayat for how you feel, the Quran's duas, the prophets, names and places. */
  tadabbur(rng) {
    const kinds: { kind: IndexKind; sub?: string; author: string }[] = [
      { kind: 'needs', author: 'آيات لحالك' },
      { kind: 'duas', author: 'أدعية القرآن' },
      { kind: 'timeline', author: 'قصص الأنبياء' },
      { kind: 'entities', sub: 'persons', author: 'أعلام القرآن' },
      { kind: 'entities', sub: 'places', author: 'أماكن في القرآن' },
    ]
    const k = pick(rng, kinds)
    const groups = indexGroups(k.kind, k.sub).filter((g) => g.items.length)
    if (!groups.length) return null
    const group = pick(rng, groups)
    const item = pick(rng, group.items)
    const text = item.ayahText ?? ayahText(item.surah, item.from)
    const blocks: Block[] = []
    if (k.kind === 'needs') blocks.push({ type: 'text', text: `لو حاسس بـ«${group.title}»، اقرا دي:` })
    blocks.push({ type: 'quran', text, ref: ref(item.surah, item.from) })
    blocks.push({ type: 'text', heading: item.title, text: item.note ?? refRange(item.surah, item.from, item.to) })
    if (group.subtitle && k.kind !== 'needs') blocks.push({ type: 'chips', items: [group.subtitle] })
    return {
      id: `tadabbur:${k.kind}:${group.key}:${item.surah}:${item.from}`,
      kind: 'tadabbur',
      author: k.author,
      where: 'فهارس التدبر',
      title: group.title.replace(/^[\d٠-٩]+\.\s*/, ''),
      blocks,
      save: { id: ayahKey(item.surah, item.from, item.from), kind: 'ayah', text, source: ref(item.surah, item.from), route: `/quran/${item.surah}?ayah=${item.from}`, surah: item.surah, from: item.from, to: item.from },
      share: `${text}\n﴿${ref(item.surah, item.from)}﴾`,
    }
  },

  /** A question from «سلّم العلم» as a poll: vote, then see how the page answered and which is right. */
  poll(rng) {
    const q = pick(rng, QUESTIONS)
    if (q.options.length < 2) return null
    return {
      id: `poll:${q.id}`,
      kind: 'poll',
      author: 'استطلاع رأي · سلّم العلم',
      where: categoryName(q.category),
      title: q.question,
      blocks: [{
        type: 'poll',
        options: q.options,
        correct: q.correctIndex,
        pct: pollSplit(rng, q.options.length, q.correctIndex, q.difficulty),
        voters: 300 + int(rng, 4200),
        explanation: q.explanation || undefined,
      }],
      share: `${q.question}\n\n${q.options.map((o, i) => `${i + 1}. ${o}`).join('\n')}`,
    }
  },

  /** One of the written posts; its lead-in before the first colon becomes the bold line. */
  note(rng) {
    const list = writtenPosts()
    if (!list.length) return null
    const p = pick(rng, list)
    if (p.category === 'أسئلة مشوقة') return quizPost(p)
    const text = clean(p.text)
    const at = text.indexOf(': ')
    const split = at > 0 && at <= 70
    const title = split ? text.slice(0, at).trim() : undefined
    const body = split ? text.slice(at + 2).trim() : text
    return {
      // Keyed by the body: the same words under another lead-in count as the same post.
      id: `note:${hash(body)}`,
      kind: 'note',
      author: p.category,
      where: 'رفيق المسلم',
      title: title ? `${p.emoji} ${title}` : undefined,
      blocks: [{ type: 'text', text: split ? body : `${p.emoji} ${body}` }],
      share: text,
    }
  },

  /** A dhikr or a dua, and what is said of its reward. */
  dhikr(rng) {
    const withVirtue = DUAS.filter((d) => d.description && d.zekr.length < 700)
    if (!withVirtue.length) return null
    const d = pick(rng, withVirtue)
    const blocks: Block[] = [{ type: 'text', text: clean(d.zekr) }]
    if (d.count && d.count > 1) blocks.push({ type: 'chips', items: [`${toArabicNum(d.count)} مرات`] })
    blocks.push({ type: 'text', heading: 'فضله', text: clean(d.description) })
    if (d.reference) blocks.push({ type: 'chips', items: [d.reference] })
    const cat = DUA_CATEGORIES.indexOf(d.category)
    return {
      id: `dhikr:${hash(d.zekr)}`,
      kind: 'dhikr',
      author: 'ذكر وفضله',
      where: d.category,
      blocks,
      share: `${clean(d.zekr)}\n\n${clean(d.description)}`,
    }
  },
}

/**
 * How the page voted, in whole percents summing to 100: the right answer
 * always ahead of every other — by less the harder the question — and the
 * rest shared unevenly among the wrong ones.
 */
function pollSplit(rng: Rng, n: number, correct: number, difficulty: number): number[] {
  const lead = [0.68, 0.55, 0.44][Math.min(2, Math.max(0, difficulty - 1))] + rng() * 0.12
  const raw = Array.from({ length: n }, () => 0.25 + rng())
  raw[correct] = 0
  const sum = raw.reduce((a, b) => a + b, 0) || 1
  const shares = raw.map((w, i) => (i === correct ? lead : ((1 - lead) * w) / sum))
  const pct = shares.map((x) => Math.round(x * 100))
  pct[correct] += 100 - pct.reduce((a, b) => a + b, 0)
  // However the wrong ones fell, the right answer leads each of them by at
  // least five: points move to it from whichever wrong one stands highest.
  for (;;) {
    let i = -1
    for (let k = 0; k < n; k++) if (k !== correct && (i < 0 || pct[k] > pct[i])) i = k
    if (i < 0 || pct[correct] >= pct[i] + 5) break
    const give = Math.min(pct[i], Math.ceil((pct[i] + 5 - pct[correct]) / 2))
    pct[i] -= give
    pct[correct] += give
  }
  return pct
}

/* ─────────────────────────────── pages ─────────────────────────────── */

export const PAGE_SIZE = 8
/** After a post of any other kind, how often the next is a written post. */
const NOTE_SHARE = 0.6

/**
 * One page of the feed: `PAGE_SIZE` posts drawn for this day and page.
 *
 * The kinds go round in a shuffled order so the feed mixes, never the same
 * kind twice running. `seen` carries what earlier pages showed, so nothing
 * comes back the same day. A kind that has nothing to offer — no voice on
 * the phone, no downloads — is passed over and the next one takes its place.
 * With `only`, every post is of that one kind. `breathe` is waited for before
 * each post, for a page drawn ahead behind another screen.
 */
export async function buildPage(
  day: string, page: number, seen: Set<string>, only?: PostKind, breathe?: () => Promise<void>,
): Promise<Post[]> {
  const rng = mulberry32(hash(`${day}:${only ?? 'all'}:${page}`))
  const all = only ? [only] : shuffle(rng, [...KINDS.map((k) => k.kind).filter((k) => k !== 'note'), ...TWICE])
  const out: Post[] = []
  let last: PostKind | null = null
  let misses = 0
  let i = 0
  while (out.length < PAGE_SIZE && misses < PAGE_SIZE * 4) {
    // The written posts come most: after any other post, the next is one of
    // them three times in five — about three posts in eight — never two running.
    const takeNote: boolean = !only && last !== 'note' && rng() < NOTE_SHARE
    const kind: PostKind = takeNote ? 'note' : all[i++ % all.length]
    if (!only && kind === last) continue
    if (breathe) await breathe()
    let post: Post | null = null
    try {
      post = await GENERATORS[kind](rng)
    } catch {
      post = null
    }
    if (!post || seen.has(post.id)) {
      misses++
      continue
    }
    seen.add(post.id)
    // About two posts in five carry their section's picture; the rest are words alone.
    if (!NO_IMAGE.includes(kind) && rng() < 0.4) post.image = post.art ?? kindInfo(kind).art
    out.push(post)
    last = kind
    // Once round all the kinds, shuffle again so page two is not page one's order.
    if (!only && !takeNote && i % all.length === 0) all.splice(0, all.length, ...shuffle(rng, all))
  }
  return out
}

function shuffle<T>(rng: Rng, list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
