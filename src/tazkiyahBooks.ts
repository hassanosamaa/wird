import alDaWalDawa from '../assets/tazkiyah/al_da_wal_dawa.combined.json'
import alTawwabin from '../assets/tazkiyah/al_tawwabin.combined.json'
import alWabilAlSayyib from '../assets/tazkiyah/al_wabil_al_sayyib.combined.json'
import amradAlQulub from '../assets/tazkiyah/amrad_al_qulub.combined.json'
import bidayatAlHidaya from '../assets/tazkiyah/bidayat_al_hidaya.combined.json'
import bustanAlArifin from '../assets/tazkiyah/bustan_al_arifin.combined.json'
import ighathatAlLahfan from '../assets/tazkiyah/ighathat_al_lahfan.combined.json'
import ihyaUlumAlDin from '../assets/tazkiyah/ihya_ulum_al_din.combined.json'
import madarijAlSalikin from '../assets/tazkiyah/madarij_al_salikin.combined.json'
import muslim from '../assets/tazkiyah/muslim.combined.json'
import riqqaWaBuka from '../assets/tazkiyah/riqqa_wa_buka.combined.json'
import uddatAlSabirin from '../assets/tazkiyah/uddat_al_sabirin.combined.json'
import { RIYAD } from './riyadSalihin'

export interface BookChapter {
  chapterId: number
  titleAr: string
  entries: string[]
  /** A long chapter cut into parts keeps its first chapter's number and its
   *  place in it, so the written explanations still find their passages. */
  explainChapter?: number
  entryOffset?: number
}

/** The key a passage's explanation is filed under: chapter:entry:part, as first written. */
export function explainKeyOf(chapter: BookChapter, entry: number, part: number): string {
  return `${chapter.explainChapter ?? chapter.chapterId}:${(chapter.entryOffset ?? 0) + entry}:${part}`
}

export interface TazkiyahBook {
  id: string
  titleAr: string
  authorAr: string
  chapters: BookChapter[]
}

interface RawBook {
  id: string
  titleAr: string
  titleEn: string
  authorAr: string
  authorEn: string
  chapters: BookChapter[]
}

const RAW_BOOKS = [
  alDaWalDawa, alTawwabin, alWabilAlSayyib, amradAlQulub, bidayatAlHidaya,
  bustanAlArifin, ighathatAlLahfan, ihyaUlumAlDin, madarijAlSalikin, muslim,
  riqqaWaBuka, uddatAlSabirin,
] as unknown as RawBook[]

/**
 * Riyad as-Salihin, read the same way as the other eleven — each of its
 * three hundred and sixty-two chapters standing in for one of theirs, its
 * one paragraph of content standing in for their several. It already has a
 * screen of its own (`app/riyad`); this is only so it can also be picked as
 * someone's one chosen book, on the same terms as the rest.
 */
const RIYAD_AS_BOOK: TazkiyahBook = {
  id: 'riyad_al_salihin',
  titleAr: 'رياض الصالحين',
  authorAr: 'الإمام النووي',
  chapters: RIYAD.map((s, i) => ({ chapterId: i + 1, titleAr: s.section, entries: [s.content] })),
}

/** The thirteen books a reader can choose as the one they are working through. */
export const TAZKIYAH_BOOKS: TazkiyahBook[] = [
  ...RAW_BOOKS.map((b) => ({
    id: b.id, titleAr: b.titleAr, authorAr: b.authorAr, chapters: b.chapters,
  })),
  RIYAD_AS_BOOK,
]

export function bookById(id: string): TazkiyahBook | null {
  return TAZKIYAH_BOOKS.find((b) => b.id === id) ?? null
}
