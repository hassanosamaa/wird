// ─────────────────────────────────────────────────────────────────────────────
// The vintage reading look — the books, Riyad, the hadith and the Names.
//
// Warm aged paper (assets/backgroundReading.jpg) with brown ink: the page of
// an old Arabic novel. Amiri in dark brown for everything read, dark red for titles,
// Cairo for the few controls. Every reading page takes its colours, faces and
// sizes from here and nowhere else.
// ─────────────────────────────────────────────────────────────────────────────

import { sepiaTheme, type Theme } from './tokens'

/** The palette. No pure black, no pure white. */
export const VINTAGE = {
  /** The text itself — dark brown, always. */
  ink: '#382C22',
  /** Titles, headings, the main buttons — dark red, as rubricated in old books. */
  heading: '#7A1E1E',
  /** Dates, labels, the line under a title. */
  secondary: '#765334',
  /** Icons, ornaments, labels like «ببساطة» — a softer dark red. */
  accent: '#8E3A2E',
  /** The paper's own colour — for text set on the red. */
  paper: '#F1DDB3',
  /** Hairline rules, a faded red. */
  divider: '#B4796B',
} as const

/** Registered font names (app/_layout.tsx). */
export const VINTAGE_FONTS = {
  amiri: 'Amiri-Regular',
  amiriBold: 'Amiri-Bold',
  ui: 'Cairo-Regular',
  uiMedium: 'Cairo-Medium',
  uiBold: 'Cairo-Bold',
} as const

/** The type scale. Body is the default; the reader can move it (readingPrefs). */
export const VINTAGE_TYPE = {
  pageTitle: { fontSize: 28, lineHeight: 42 },
  entryTitle: { fontSize: 24, lineHeight: 38 },
  section: { fontSize: 20, lineHeight: 32 },
  body: { fontSize: 19, lineHeight: 35 },
  meta: { fontSize: 15, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 22 },
  button: { fontSize: 16, lineHeight: 24 },
} as const

/** Body line height for any size: the 19/35 proportion, kept. */
export function bodyLeading(size: number) {
  return Math.round(size * (35 / 19))
}

/** The reader's one choice: how big. The face is Amiri and the ink dark brown, fixed. */
export const READING_SIZES = [
  { key: 's', label: 'صغير', size: 17 },
  { key: 'm', label: 'متوسط', size: 19 },
  { key: 'l', label: 'كبير', size: 21 },
  { key: 'xl', label: 'كبير جدًا', size: 24 },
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
    borderControl: VINTAGE.accent,
    separator: 'rgba(185,155,107,0.55)',
    glassBorder: VINTAGE.divider,
    primary: VINTAGE.heading,
    primaryLight: VINTAGE.secondary,
    primaryGlow: VINTAGE.heading,
    secondary: VINTAGE.secondary,
    secondaryLight: VINTAGE.accent,
    textPrimary: VINTAGE.ink,
    textSecondary: VINTAGE.secondary,
    textOnPrimary: '#F3E2BE',
    textOnGlass: VINTAGE.ink,
    quranText: VINTAGE.heading,
    iconActive: VINTAGE.heading,
    iconInactive: VINTAGE.accent,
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
