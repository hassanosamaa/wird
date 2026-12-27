import raw from '../assets/qisas_al_anbiya.json'

/** An ayah as the mushaf has it, with where it is. */
export interface StoryAyah { text: string; source: string }

/** One prophet's story in a lesson; a lesson may tell of more than one. */
export interface ProphetText {
  name: string
  /** Where a story told over several lessons has reached. */
  part: string | null
  nickname: string
  hook: string
  story: string[]
  endured: string[]
  miracle: { title: string; description: string }
  lessons: string[]
  thought: string
  ayah: StoryAyah
  /** Where the Quran tells it. */
  sources: string[]
  takeaway: string
  question: string
}

interface RawAyah { text: string; surah: string; ref: string }
interface RawProphet {
  name: string; nickname: string; part_title: string | null; hook: string; story: string[]; endured: string[]
  miracle: { title: string; description: string }; lessons: string[]; creative_touch: string; ayah: RawAyah
  quran_sources: string[]; takeaway: string; reflection_question: string
}
interface RawFile {
  series: { title: string; note: string; intro: { hook: string; why: string; how_to_read: string; ayah: RawAyah } }
  episodes: { episodes: string[]; prophets: RawProphet[] }[]
}

const data = raw as unknown as RawFile

/** The file writes 950 and 30-38; the reader is shown ٩٥٠ and ٣٠-٣٨. */
const ar = (t: string) => t.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

const ayahOf = (a: RawAyah): StoryAyah => ({
  text: `﴿${a.text}﴾`,
  source: `سورة ${a.surah} · آية ${ar(a.ref.split(':')[1])}`,
})

/** The series' opening, read before the first story. */
export const PROPHETS_INTRO = {
  title: data.series.title,
  hook: ar(data.series.intro.hook),
  why: ar(data.series.intro.why),
  how: ar(data.series.intro.how_to_read),
  ayah: ayahOf(data.series.intro.ayah),
}

/** How the stories are told and what they rest on; said at the foot of each. */
export const PROPHETS_NOTE = ar(data.series.note)

const TEXTS = new Map(data.episodes.flatMap((e) => {
  const stories = e.prophets.map((p): ProphetText => ({
    name: p.name,
    part: p.part_title,
    nickname: p.nickname,
    hook: ar(p.hook),
    story: p.story.map(ar),
    endured: p.endured.map(ar),
    miracle: { title: ar(p.miracle.title), description: ar(p.miracle.description) },
    lessons: p.lessons.map(ar),
    thought: ar(p.creative_touch),
    ayah: ayahOf(p.ayah),
    sources: p.quran_sources.map(ar),
    takeaway: ar(p.takeaway),
    question: ar(p.reflection_question),
  }))
  return e.episodes.map((file) => [file, stories] as const)
}))

/** The stories to read for a lesson, by its recording's file («06»). */
export const prophetTextsOf = (file: string): ProphetText[] => TEXTS.get(file) ?? []
