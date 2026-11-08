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
  border: string
  borderStrong: string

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
  primary: ShadowToken   // emerald glow
  secondary: ShadowToken // gold glow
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
// LIGHT theme — warm ivory page, antique-gold accent
// ─────────────────────────────────────────────────────────────────────────────

const lightColors: ColorTokens = {
  bgFrom: '#FEFCF6',
  bgTo: '#F1EDE4',
  bgMid: '#F9F7F0',

  surface: 'rgba(255,255,255,0.75)',
  surface2: 'rgba(255,255,255,0.52)',
  surfaceSolid: '#FCF9F0',

  border: 'rgba(154,117,38,0.16)',
  borderStrong: 'rgba(154,117,38,0.34)',

  // Deep antique gold — dark enough to carry label text on ivory.
  primary: '#8A6A1C',
  primaryLight: '#A8842C',
  primaryGlow: '#A8842C',

  // Ornament gold — ayah markers, surah titles, bookmarks.
  secondary: '#9A7726',
  secondaryLight: '#B8913A',

  textPrimary: '#241C0C',
  textSecondary: '#6B5E47',
  textOnPrimary: '#FFFDF7',
  textOnGlass: '#241C0C',

  quranText: '#1C1608',
  quranPaper: '#FAF8F1',
  quranPaperBorder: 'rgba(154,117,38,0.22)',
  quranOrnament: '#9A7526',

  glassBackground: 'rgba(255,255,255,0.72)',
  glassBorder: 'rgba(154,117,38,0.18)',
  glassHighlight: 'rgba(255,255,255,0.50)',
  glassTint: 'light',
  glassBlurIntensity: 40,

  tabBarBg: 'rgba(253,250,243,0.92)',
  tabBarBorder: 'rgba(154,117,38,0.16)',
  tabBarPill: '#8A6A1C',

  success: '#2E7D4F',
  warning: '#B45309',
  error: '#B3261E',

  ayahHighlight: 'rgba(154,117,38,0.12)',
  ayahHighlightBorder: 'rgba(154,117,38,0.30)',

  iconActive: '#8A6A1C',
  iconInactive: '#A09576',

  separator: 'rgba(154,117,38,0.14)',
  overlay: 'rgba(36,28,12,0.45)',
  starField: 'transparent',
}

const lightShadows: ShadowTokens = {
  sm: {
    shadowColor: '#4A3A14',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#4A3A14',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 4,
  },
  lg: {
    shadowColor: '#4A3A14',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8,
  },
  primary: {
    shadowColor: '#8A6A1C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4,
  },
  secondary: {
    shadowColor: '#9A7726',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4,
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

// ─────────────────────────────────────────────────────────────────────────────
// DARK theme — near-black ground, illuminated gold
// ─────────────────────────────────────────────────────────────────────────────

const darkColors: ColorTokens = {
  bgFrom: '#070708',
  bgTo: '#141109',
  bgMid: '#0D0C0A',

  surface: 'rgba(255,255,255,0.055)',
  surface2: 'rgba(255,255,255,0.035)',
  surfaceSolid: '#121110',

  border: 'rgba(212,175,55,0.18)',
  borderStrong: 'rgba(212,175,55,0.38)',

  primary: '#D4AF37',
  primaryLight: '#E7C963',
  primaryGlow: '#D4AF37',

  // Pale champagne — reads as illumination against black.
  secondary: '#E8D9A8',
  secondaryLight: '#F2E8C4',

  textPrimary: '#F4F0E6',
  textSecondary: '#9C9382',
  textOnPrimary: '#0A0906',
  textOnGlass: '#F4F0E6',

  quranText: '#F8F3E6',
  quranPaper: '#17150F',
  quranPaperBorder: 'rgba(212,175,55,0.22)',
  quranOrnament: '#D4AF37',

  glassBackground: 'rgba(255,255,255,0.06)',
  glassBorder: 'rgba(212,175,55,0.20)',
  glassHighlight: 'rgba(255,255,255,0.05)',
  glassTint: 'dark',
  glassBlurIntensity: 30,

  tabBarBg: 'rgba(8,8,9,0.90)',
  tabBarBorder: 'rgba(212,175,55,0.16)',
  tabBarPill: '#D4AF37',

  success: '#4ADE80',
  warning: '#FBBF24',
  error: '#F87171',

  ayahHighlight: 'rgba(212,175,55,0.14)',
  ayahHighlightBorder: 'rgba(212,175,55,0.38)',

  iconActive: '#D4AF37',
  iconInactive: '#6A6354',

  separator: 'rgba(212,175,55,0.12)',
  overlay: 'rgba(0,0,0,0.72)',
  starField: 'rgba(255,255,255,0.025)',
}

const darkShadows: ShadowTokens = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 3,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.55,
    shadowRadius: 14,
    elevation: 6,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.65,
    shadowRadius: 24,
    elevation: 12,
  },
  primary: {
    shadowColor: '#D4AF37',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.40,
    shadowRadius: 14,
    elevation: 6,
  },
  secondary: {
    shadowColor: '#E8D9A8',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.30,
    shadowRadius: 12,
    elevation: 5,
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

// ─────────────────────────────────────────────────────────────────────────────
// SEPIA (Mushaf reading) theme — warm parchment, minimal distraction
// ─────────────────────────────────────────────────────────────────────────────

const sepiaColors: ColorTokens = {
  bgFrom: '#F4F1E7',
  bgTo: '#EAE4D8',
  bgMid: '#EEEBDF',

  surface: 'rgba(244,241,231,0.80)',
  surface2: 'rgba(244,241,231,0.55)',
  surfaceSolid: '#F4F1E7',

  border: 'rgba(160,130,80,0.25)',
  borderStrong: 'rgba(120,90,40,0.30)',

  primary: '#7B5B2A',
  primaryLight: '#9A7040',
  primaryGlow: '#9A7040',

  secondary: '#A67C3A',
  secondaryLight: '#B8904E',

  textPrimary: '#2D1F0E',
  textSecondary: '#6B5035',
  textOnPrimary: '#F4F1E7',
  textOnGlass: '#2D1F0E',

  quranText: '#1C1208',
  quranPaper: '#F4EFE5',
  quranPaperBorder: 'rgba(123,91,42,0.26)',
  quranOrnament: '#7B5B2A',

  glassBackground: 'rgba(244,241,231,0.80)',
  glassBorder: 'rgba(160,130,80,0.30)',
  glassHighlight: 'rgba(255,240,200,0.30)',
  glassTint: 'light',
  glassBlurIntensity: 20,

  tabBarBg: 'rgba(237,233,220,0.95)',
  tabBarBorder: 'rgba(160,130,80,0.30)',
  tabBarPill: '#7B5B2A',

  success: '#4A7C35',
  warning: '#A06020',
  error: '#A03020',

  ayahHighlight: 'rgba(123,91,42,0.12)',
  ayahHighlightBorder: 'rgba(123,91,42,0.35)',

  iconActive: '#7B5B2A',
  iconInactive: '#9A7C55',

  separator: 'rgba(120,90,40,0.15)',
  overlay: 'rgba(45,31,14,0.50)',
  starField: 'transparent',
}

export const sepiaTheme: Theme = {
  colors: sepiaColors,
  typography,
  spacing,
  radius,
  shadows: {
    sm: { shadowColor: '#5A3A10', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.10, shadowRadius: 6, elevation: 2 },
    md: { shadowColor: '#5A3A10', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.13, shadowRadius: 14, elevation: 4 },
    lg: { shadowColor: '#5A3A10', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.16, shadowRadius: 20, elevation: 8 },
    primary: { shadowColor: '#7B5B2A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.30, shadowRadius: 10, elevation: 4 },
    secondary: { shadowColor: '#A67C3A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.30, shadowRadius: 10, elevation: 4 },
  },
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
