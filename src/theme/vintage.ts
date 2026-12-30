// ─────────────────────────────────────────────────────────────────────────────
// The vintage reading look — the books, Riyad, the hadith and the Names.
//
// Aged paper in a gold frame (assets/bgReading.png): Amiri Bold in brown-black for
// everything read, Playpen Sans Arabic in gold for the page's title, Cairo for the
// few controls. Every reading page takes its colours, faces and
// sizes from here and nowhere else.
// ─────────────────────────────────────────────────────────────────────────────

import { sepiaTheme, type Theme } from './tokens'

/** The palette. No pure black, no pure white. */
export const VINTAGE = {
  /** The text itself — a brown-black. */
  ink: '#1D160B',
  /** Titles, headings, and the ordinal that opens a point («الثاني:») — gold. */
  heading: '#B18424',
  /** The small headings and labels — «ببساطة», «مثال من الحياة» — in brown. */
  secondary: '#5D503C',
  /** Ornaments: the diamond before each paragraph. */
  accent: '#B18424',
  /** References, page numbers, dates. */
  muted: '#5D503C',
  /** Buttons and icons to press: the gold is too pale on the paper to carry them. */
  control: '#5D503C',
  /** The paper's own colour, under its picture and for text on `control`. */
  paper: '#F2EBD8',
  /** Hairline rules, a faded gold. */
  divider: '#D3B878',
  /** Behind an ayah or a hadith quoted in the text. */
  quoteBg: '#EBDDB9',
} as const

/**
 * The extra colours of «علوم شرعية»: the story's warm card, the purple of
 * «تعمق», and the gold thread that marks how far the reader has come.
 */
export const SCIENCE = {
  storyBg: '#FBF5E9',
  deep: '#6B3A6E',
  thread: '#C9A24B',
  /** «الخطأ الشائع» — a muted red, never alarming. */
  wrong: '#9A3B2E',
  wrongBg: '#FBEEEA',
} as const

/** Registered font names (app/_layout.tsx). */
export const VINTAGE_FONTS = {
  amiri: 'Amiri-Regular',
  amiriBold: 'Amiri-Bold',
  title: 'PlaypenSansArabic-SemiBold',
  ui: 'Cairo-Regular',
  uiMedium: 'Cairo-Medium',
  uiBold: 'Cairo-Bold',
  /** Ayat quoted as evidence, vocalized. */
  quran: 'AmiriQuran-Regular',
} as const

/** The type scale. Body is the default; the reader can move it (readingPrefs). */
export const VINTAGE_TYPE = {
  pageTitle: { fontSize: 28, lineHeight: 42 },
  entryTitle: { fontSize: 24, lineHeight: 38 },
  section: { fontSize: 20, lineHeight: 32 },
  body: { fontSize: 20, lineHeight: 32 },
  meta: { fontSize: 15, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 22 },
  button: { fontSize: 16, lineHeight: 24 },
} as const

/**
 * The book's type, as printed: each part's face, weight and size in points.
 * On the phone every size is scaled together so the body lands on the size
 * the reader chose — the proportions between them are the book's.
 */
export const BOOK_PT = {
  /** اسم الكتاب على الغلاف — Cairo Bold */
  coverTitle: 36,
  /** العنوان الفرعي على الغلاف — Amiri */
  coverSub: 16,
  /** عنوان الباب — Playpen Sans Arabic: 12 on a body of 20 */
  chapter: 7.5,
  /** عنوان الدرس — Amiri Bold in gold, the size of the text */
  lesson: 12.5,
  /** سؤال الباب — Cairo Bold */
  question: 12.5,
  /** «مثال من الحياة» و«تعمق أكثر» — Amiri Bold, brown */
  label: 10.5,
  /** نص الشرح — Amiri Bold */
  body: 12.5,
  /** الآيات والأحاديث — Amiri Bold, on quoteBg */
  quote: 13.5,
  /** مرجع الآية أو الحديث — Cairo */
  ref: 9,
  /** أسئلة الاختبار — Cairo Bold */
  quizQuestion: 11,
  /** اختيارات الأسئلة — Amiri */
  quizOption: 12.5,
  /** الفهرس — Cairo */
  index: 11,
  /** رقم الصفحة — Amiri Bold: 14 on a body of 20 */
  pageNumber: 8.75,
} as const

/** Line spacing of the explanation text. */
export const BODY_LEADING = 1.6

/** A part of the book at a given body size: `pt` scaled so `BOOK_PT.body` becomes `body`. */
export function bookSize(pt: number, body: number) {
  return Math.round((pt * body) / BOOK_PT.body * 2) / 2
}

/** The size of a part at the default reading size, for pages the reader's choice does not reach. */
export const bookPx = (pt: number) => bookSize(pt, VINTAGE_TYPE.body.fontSize)

/** Body line height for any size. */
export function bodyLeading(size: number) {
  return Math.round(size * BODY_LEADING)
}

/** The reader's one choice: how big. The face is Amiri Bold and the ink brown-black, fixed. */
export const READING_SIZES = [
  { key: 's', label: 'صغير', size: 18 },
  { key: 'm', label: 'متوسط', size: 20 },
  { key: 'l', label: 'كبير', size: 22 },
  { key: 'xl', label: 'كبير جدًا', size: 25 },
] as const
export type ReadingSize = (typeof READING_SIZES)[number]['key']

/**
 * The app's tokens re-inked for the paper, so the shared pieces on a reading
 * page (header, banners, sheets) speak the same browns without each knowing
 * about it. Surfaces are a faint wash of the paper, not a card.
 */
export const vintageTheme: Theme = {
  ...sepiaTheme,
  colors: {
    ...sepiaTheme.colors,
    surface: 'rgba(233,201,140,0.35)',
    surface2: 'rgba(233,201,140,0.5)',
    surfaceSolid: '#EFD9AC',
    glassBackground: 'rgba(233,201,140,0.35)',
    border: 'rgba(185,155,107,0.55)',
    borderStrong: VINTAGE.divider,
    borderControl: VINTAGE.control,
    separator: 'rgba(185,155,107,0.55)',
    glassBorder: VINTAGE.divider,
    primary: VINTAGE.control,
    primaryLight: VINTAGE.secondary,
    primaryGlow: VINTAGE.accent,
    secondary: VINTAGE.secondary,
    secondaryLight: VINTAGE.accent,
    textPrimary: VINTAGE.ink,
    textSecondary: VINTAGE.secondary,
    textOnPrimary: VINTAGE.paper,
    textOnGlass: VINTAGE.ink,
    quranText: VINTAGE.ink,
    iconActive: VINTAGE.control,
    iconInactive: VINTAGE.secondary,
    success: '#5E6B2E',
  },
}

/**
 * The desert's colours, for the seerah's video scenes: the beige of the
 * paper, the sand of the dunes and a gold that marks where you are.
 * Text on gold is set on `goldDeep`, which clears 4.5:1 with `onGold`.
 */
export const DESERT = {
  beige: '#F5E9D0',
  sand: '#EBD6AA',
  dune: '#D6B47A',
  gold: '#C59A3E',
  goldDeep: '#8A5F17',
  onGold: '#FFF8E8',
  ink: VINTAGE.ink,
  muted: VINTAGE.secondary,
} as const
