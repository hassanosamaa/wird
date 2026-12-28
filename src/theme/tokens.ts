// ─────────────────────────────────────────────────────────────────────────────
// Design tokens — single source of truth for every visual decision.
// All components must consume these; never hardcode colors or sizes.
// ─────────────────────────────────────────────────────────────────────────────

export type ThemeMode = 'light' | 'dark' | 'system' | 'sepia'
export type ResolvedTheme = 'light' | 'dark' | 'sepia'

// ── Colors ───────────────────────────────────────────────────────────────────

export interface ColorTokens {
  // Page background (use as LinearGradient colors)
  bgFrom: string
  bgTo: string
  bgMid: string

  // Surfaces
  surface: string        // primary glass surface
  surface2: string       // secondary / nested surface
  surfaceSolid: string   // opaque fallback for low-end devices

  // Borders
  border: string        // the hairline between rows: a divider, never an outline
  borderStrong: string  // a card's own edge
  /**
   * The edge of anything you can operate: a checkbox, an input, an outline
   * button. Clears 3:1 against surface, surface2 and the page in all three
   * themes. `border` and `borderStrong` do not, so they must never be used
   * for this.
   */
  borderControl: string

  // Primary — Emerald
  primary: string
  primaryLight: string
  primaryGlow: string    // shadow / glow color

  // Secondary — Gold
  secondary: string
  secondaryLight: string

  // Text
  textPrimary: string
  textSecondary: string
  textOnPrimary: string  // text on primary-coloured backgrounds
  textOnGlass: string    // meets WCAG AA on glass surface

  // Quran / Mushaf text
  quranText: string
  quranPaper: string        // the mushaf sheet behind the text
  quranPaperBorder: string  // hairline framing that sheet
  quranOrnament: string     // ayah rosettes and header rules

  // Glass system
  glassBackground: string
  glassBorder: string
  glassHighlight: string   // inner top gradient start
  glassTint: 'light' | 'dark'
  glassBlurIntensity: number

  // Tab bar
  tabBarBg: string
  tabBarBorder: string
  tabBarPill: string

  // Semantic state
  success: string
  warning: string
  error: string

  // Ayah highlight (playing)
  ayahHighlight: string
  ayahHighlightBorder: string

  // Icon tints
  iconActive: string
  iconInactive: string

  // Separator
  separator: string

  /** A row while a thumb is on it. The only state that changes a surface. */
  surfacePressed: string
  /** A translucent gold ground behind an icon, or under a selected row. */
  goldWash: string
  /** The unplayed part of a waveform, and of any progress bar. */
  waveTrack: string

  // Overlay (modal backdrop)
  overlay: string

  // Star field (dark only)
  starField: string
}

// ── Typography ────────────────────────────────────────────────────────────────

export interface TypographyTokens {
  // Font family names (must be loaded via expo-font)
  arabicUI: string
  arabicUIBold: string
  arabicQuran: string
  /**
   * Long-form Arabic reading that is not the Quran itself — a hadith, a
   * chapter of Riyad as-Salihin, a du'a. `arabicQuran` is shaped for exact
   * Uthmani verse text and renders anything else with missing or malformed
   * glyphs; this is an ordinary book face instead.
   */
  arabicBook: string
  /** The book face's own bold cut, for headings inside a reading page. */
  arabicBookBold: string
  english: string

  // Scale
  display: number    // hero / splash
  title: number      // screen headings
  subtitle: number   // card headings
  body: number       // default reading
  bodyLarge: number  // emphasis body
  caption: number    // metadata / labels
  ayahNumber: number // small numerals

  // Line-height multipliers
  lineHeightArabic: number
  lineHeightLatin: number

  // Quran font size range
  quranMin: number
  quranMax: number
  quranDefault: number
}

// ── Spacing (4 pt grid) ───────────────────────────────────────────────────────

export interface SpacingTokens {
  px: number    // 1  – hairline
  xs: number    // 4
  sm: number    // 8
  md: number    // 16
  lg: number    // 24
  xl: number    // 32
  xxl: number   // 48
  xxxl: number  // 64
}

// ── Radius ───────────────────────────────────────────────────────────────────

export interface RadiusTokens {
  xs: number     // 4
  sm: number     // 8
  md: number     // 12
  lg: number     // 16  – buttons
  xl: number     // 20
  card: number   // 24  – cards
  full: number   // 999 – chips / pills / avatars
}

// ── Shadows ───────────────────────────────────────────────────────────────────

export interface ShadowToken {
  shadowColor: string
  shadowOffset: { width: number; height: number }
  shadowOpacity: number
  shadowRadius: number
  elevation: number
}

export interface ShadowTokens {
  sm: ShadowToken
  md: ShadowToken
  lg: ShadowToken
  primary: ShadowToken   // gold glow
  secondary: ShadowToken // pale gold glow
}

// ── Motion ───────────────────────────────────────────────────────────────────

export interface MotionTokens {
  durationFast: number      // 150 ms
  durationNormal: number    // 250 ms
  durationSlow: number      // 400 ms
  durationVerySlow: number  // 600 ms

  springDamping: number     // 18
  springStiffness: number   // 180
  springMass: number        // 1

  scalePressed: number      // 0.96
}

// ── Full Theme ────────────────────────────────────────────────────────────────

export interface Theme {
  colors: ColorTokens
  typography: TypographyTokens
  spacing: SpacingTokens
  radius: RadiusTokens
  shadows: ShadowTokens
  motion: MotionTokens
  isDark: boolean
  isSepia: boolean
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared (non-color) tokens
// ─────────────────────────────────────────────────────────────────────────────

export const typography: TypographyTokens = {
  arabicUI: 'IBMPlexSansArabic-Regular',
  arabicUIBold: 'IBMPlexSansArabic-SemiBold',
  arabicQuran: 'UthmanicHafs',
  /*
   * Amiri's own regular cut — the general-purpose Naskh, not AmiriQuran —
   * which is what printed hadith and fiqh books are set in. (The Quran faces
   * are cut for exact Uthmani text only and break on ordinary prose.)
   */
  arabicBook: 'Amiri-Regular',
  arabicBookBold: 'Amiri-Bold',
  english: 'Inter-Regular',

  display: 34,
  title: 24,
  subtitle: 18,
  body: 15,
  bodyLarge: 17,
  caption: 12,
  ayahNumber: 13,

  lineHeightArabic: 1.8,
  lineHeightLatin: 1.5,

  quranMin: 18,
  quranMax: 40,
  quranDefault: 24,
}

const spacing: SpacingTokens = {
  px: 1,
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
}

const radius: RadiusTokens = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  card: 24,
  full: 999,
}

const motion: MotionTokens = {
  durationFast: 150,
  durationNormal: 250,
  durationSlow: 400,
  durationVerySlow: 600,
  springDamping: 18,
  springStiffness: 180,
  springMass: 1,
  scalePressed: 0.96,
}

// ─────────────────────────────────────────────────────────────────────────────
// Nova — three grounds
//
// The values below are the Nova design system, which was built from this file
// and now feeds back into it. Three things changed from the system that came
// before, and each of them is a decision rather than a repaint:
//
//  - The page is ONE colour. `bgFrom`, `bgMid` and `bgTo` are identical, so
//    the three-stop gradient every screen used to draw collapses to a flat
//    fill. The arabesque behind it is still there, and still still.
//  - The surfaces are OPAQUE and stepped — surface, surface2, surfacePressed.
//    `glassBlurIntensity` is 0 and `glassHighlight` transparent, so the
//    glassmorphism is gone: the blur cost real frames on the cheap Android
//    phones this app is for, and a flat surface reads better in sunlight.
//  - Control edges are their own token. `border` and `borderStrong` do not
//    clear 3:1 against the surfaces they sit on, so they are dividers only;
//    `borderControl` does clear it, and is what a checkbox or an input takes.
//
// Every text colour here clears 4.5:1 against every surface it is used on, in
// all three themes — `textSecondary` included, so a reciter's name or a page
// count is real information and not a decorative grey.
// ─────────────────────────────────────────────────────────────────────────────

// ── LIGHT · نهار — warm ivory, gold dark enough to carry text ───────────────

const lightColors: ColorTokens = {
  // The reading page's cream paper (assets/bgReading.jpg), under every page.
  bgFrom: '#F9F1E5',
  bgTo: '#F9F1E5',
  bgMid: '#F9F1E5',

  // The cards wear the reading page's tan, made opaque: a step warmer than the paper.
  surface: '#F3E3C6',
  surface2: '#EEDAB5',
  surfaceSolid: '#F3E3C6',

  border: '#E6D6B9',
  borderStrong: '#D3BF98',
  // Darker than before: it must still clear 3:1 on the deeper cream cards.
  borderControl: '#857B66',

  // Emerald is the action. Gold stayed the accent for a long time and did
  // both jobs; now it keeps only the one it is good at — marking.
  primary: '#8A6A1E',
  primaryLight: '#A8842C',
  primaryGlow: '#8A6A1E',

  secondary: '#A8842C',
  secondaryLight: '#A8842C',

  textPrimary: '#1A1510',
  textSecondary: '#645C4E',
  textOnPrimary: '#FDFDF8',
  textOnGlass: '#1A1510',

  quranText: '#1C1608',
  quranPaper: '#FFFEFA',
  quranPaperBorder: 'rgba(154,117,38,0.22)',
  quranOrnament: '#9A7526',

  glassBackground: '#F3E3C6',
  glassBorder: '#D3BF98',
  glassHighlight: 'transparent',
  glassTint: 'light',
  glassBlurIntensity: 0,

  tabBarBg: '#FBF6EC',
  tabBarBorder: '#D3BF98',
  tabBarPill: '#8A6A1E',

  success: '#856616',
  warning: '#A14A07',
  error: '#B3261E',

  ayahHighlight: 'rgba(154,117,38,0.12)',
  ayahHighlightBorder: 'rgba(154,117,38,0.22)',

  iconActive: '#8A6A1E',
  iconInactive: '#645C4E',

  separator: '#E5DFD1',
  overlay: 'rgba(36,28,12,0.45)',
  starField: 'transparent',

  surfacePressed: '#E8D2A6',
  goldWash: 'rgba(133,102,22,0.12)',
  waveTrack: '#DED7C6',
}

const lightShadows: ShadowTokens = {
  sm: {
    shadowColor: '#4A3A14',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#4A3A14',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 2,
  },
  // Cast upward: everything that takes this — a bottom sheet, a toast, a
  // menu — sits below the content it shadows.
  lg: {
    shadowColor: '#4A3A14',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.16,
    shadowRadius: 32,
    elevation: 8,
  },
  primary: {
    shadowColor: '#8A6A1E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 4,
  },
  secondary: {
    shadowColor: '#A8842C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.20,
    shadowRadius: 12,
    elevation: 3,
  },
}

export const lightTheme: Theme = {
  colors: lightColors,
  typography,
  spacing,
  radius,
  shadows: lightShadows,
  motion,
  isDark: false,
  isSepia: false,
}

// ── DARK · ليل — near-black ground, illuminated gold ────────────────────────

const darkColors: ColorTokens = {
  bgFrom: '#08080A',
  bgTo: '#08080A',
  bgMid: '#08080A',

  surface: '#131316',
  surface2: '#1C1C20',
  surfaceSolid: '#131316',

  border: '#2A2A30',
  borderStrong: '#3F3F49',
  borderControl: '#6B6B78',

  primary: '#E7C963',
  primaryLight: '#F2DC95',
  primaryGlow: '#E7C963',

  secondary: '#F3DFA0',
  secondaryLight: '#F3DFA0',

  textPrimary: '#F5F1E8',
  textSecondary: '#9C9488',
  textOnPrimary: '#1A1206',
  textOnGlass: '#F5F1E8',

  quranText: '#F8F3E6',
  quranPaper: '#15130E',
  quranPaperBorder: 'rgba(212,175,55,0.22)',
  quranOrnament: '#D4AF37',

  glassBackground: '#131316',
  glassBorder: '#3F3F49',
  glassHighlight: 'transparent',
  glassTint: 'dark',
  glassBlurIntensity: 0,

  tabBarBg: '#131316',
  tabBarBorder: '#3F3F49',
  tabBarPill: '#E7C963',

  success: '#D4AF37',
  warning: '#FBBF24',
  error: '#F87171',

  ayahHighlight: 'rgba(212,175,55,0.14)',
  ayahHighlightBorder: 'rgba(212,175,55,0.22)',

  iconActive: '#E7C963',
  iconInactive: '#9C9488',

  separator: '#2A2A30',
  overlay: 'rgba(0,0,0,0.72)',
  starField: 'transparent',

  surfacePressed: '#26262B',
  goldWash: 'rgba(212,175,55,0.12)',
  waveTrack: '#34343C',
}

const darkShadows: ShadowTokens = {
  sm: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.50,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.60,
    shadowRadius: 10,
    elevation: 3,
  },
  lg: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.70,
    shadowRadius: 32,
    elevation: 10,
  },
  primary: {
    shadowColor: '#E7C963',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 4,
  },
  secondary: {
    shadowColor: '#F3DFA0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 3,
  },
}

export const darkTheme: Theme = {
  colors: darkColors,
  typography,
  spacing,
  radius,
  shadows: darkShadows,
  motion,
  isDark: true,
  isSepia: false,
}

// ── SEPIA · ورق — parchment, for an hour with the mushaf ────────────────────
//
// Not a dimmer light theme: the lowest contrast of the three and still well
// clear of 4.5:1, because reading for an hour is not the same as glancing at
// a settings screen for a second.

const sepiaColors: ColorTokens = {
  bgFrom: '#F2EFE4',
  bgTo: '#F2EFE4',
  bgMid: '#F2EFE4',

  surface: '#FAF7EC',
  surface2: '#EAE5D6',
  surfaceSolid: '#FAF7EC',

  border: '#D9D2BF',
  borderStrong: '#BFB49A',
  borderControl: '#857C66',

  primary: '#7E601B',
  primaryLight: '#9A7726',
  primaryGlow: '#7E601B',

  secondary: '#9A7726',
  secondaryLight: '#9A7726',

  textPrimary: '#2B2416',
  textSecondary: '#5F5540',
  textOnPrimary: '#FDFAF0',
  textOnGlass: '#2B2416',

  quranText: '#241C0E',
  quranPaper: '#F6F1E2',
  quranPaperBorder: 'rgba(125,95,24,0.25)',
  quranOrnament: '#7D5F18',

  glassBackground: '#FAF7EC',
  glassBorder: '#BFB49A',
  glassHighlight: 'transparent',
  glassTint: 'light',
  glassBlurIntensity: 0,

  tabBarBg: '#FAF7EC',
  tabBarBorder: '#BFB49A',
  tabBarPill: '#7E601B',

  success: '#7D5F18',
  warning: '#9C4A08',
  error: '#A3221B',

  ayahHighlight: 'rgba(125,95,24,0.14)',
  ayahHighlightBorder: 'rgba(125,95,24,0.25)',

  iconActive: '#7E601B',
  iconInactive: '#5F5540',

  separator: '#D9D2BF',
  overlay: 'rgba(43,36,22,0.45)',
  starField: 'transparent',

  surfacePressed: '#DED8C6',
  goldWash: 'rgba(125,95,24,0.12)',
  waveTrack: '#D2CAB4',
}

const sepiaShadows: ShadowTokens = {
  sm: {
    shadowColor: '#5A3A10',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.09,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#5A3A10',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.13,
    shadowRadius: 10,
    elevation: 2,
  },
  lg: {
    shadowColor: '#5A3A10',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.17,
    shadowRadius: 32,
    elevation: 8,
  },
  primary: {
    shadowColor: '#7E601B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 4,
  },
  secondary: {
    shadowColor: '#9A7726',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.20,
    shadowRadius: 12,
    elevation: 3,
  },
}

export const sepiaTheme: Theme = {
  colors: sepiaColors,
  typography,
  spacing,
  radius,
  shadows: sepiaShadows,
  motion,
  isDark: false,
  isSepia: true,
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

export function resolveTheme(mode: ThemeMode, systemIsDark: boolean): Theme {
  switch (mode) {
    case 'dark': return darkTheme
    case 'sepia': return sepiaTheme
    case 'system': return systemIsDark ? darkTheme : lightTheme
    case 'light':
    default: return lightTheme
  }
}

/**
 * Apply an alpha channel to a token color.
 * Accepts `#RRGGBB`, `rgb(...)` and `rgba(...)`; returns an `rgba()` string.
 * Use this instead of string-concatenating hex opacity suffixes.
 */
export function alpha(color: string, a: number): string {
  const clamped = Math.max(0, Math.min(1, a))

  if (color.startsWith('#')) {
    const hex = color.length === 4
      ? color.slice(1).split('').map((c) => c + c).join('')
      : color.slice(1, 7)
    const n = parseInt(hex, 16)
    const r = (n >> 16) & 255
    const g = (n >> 8) & 255
    const b = n & 255
    return `rgba(${r},${g},${b},${clamped})`
  }

  const nums = color.match(/[\d.]+/g)
  if (nums && nums.length >= 3) {
    return `rgba(${nums[0]},${nums[1]},${nums[2]},${clamped})`
  }

  return color
}

/**
 * The inks drawn over the picture of the radio (assets/radio/radio-body.webp).
 *
 * One set for all three themes: the radio is a photograph, and its brass,
 * wood and lit glass do not change with the page around it.
 */
export const radioInk = {
  /** Raised lettering: the verse on the cloth, the names under the knobs. */
  brass: '#E9C987',
  /** The dark display's lit words, and its second line. */
  glow: '#F6C869',
  glowSoft: '#D2A95C',
  /** Print on the lit scale, its fine marks, and its needle. */
  print: '#3B2A12',
  mark: '#8A6630',
  needle: '#B3261E',
  /** The cut in a brass knob, and the sign on the brass button. */
  cut: '#3A2C14',
  shade: '#000000',
} as const
