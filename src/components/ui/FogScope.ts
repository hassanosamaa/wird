import { createContext, useContext } from 'react'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/**
 * True inside a cover page, whose content sits on the picture's black fog
 * in either theme: words laid straight on it, not on a card, go white.
 */
export const FogScope = createContext(false)

export function useFogScope(): boolean {
  return useContext(FogScope)
}

/** The words on the fog: a title, and the quieter line under it. */
export const ON_FOG = { text: '#FFFFFF', muted: 'rgba(255,255,255,0.75)' } as const

/**
 * A control laid on the fog — a search box, a button, a tab — as glass: a
 * pale see-through pane and a bright rim, in either theme. `on` is a chosen
 * tab or the page's main button: gold-tinted glass with a gold rim.
 */
export const FOG_GLASS = {
  fill: 'rgba(255,255,255,0.12)',
  rim: 'rgba(255,255,255,0.3)',
  onFill: 'rgba(232,196,110,0.24)',
  onRim: 'rgba(232,196,110,0.85)',
} as const

/**
 * Gold as metal, for a picture's frame and its one main button: lit at the
 * top and deep at the foot. On a picture it is the same in every theme.
 */
export const FOG_GOLD = {
  light: '#F6E3AE',
  mid: '#E0B55E',
  deep: '#A2772F',
  line: 'rgba(232,196,110,0.5)',
  glow: 'rgba(232,196,110,0.45)',
} as const

/**
 * The fog's colours for the theme in use. The fog is the dark theme's: in
 * the light theme a cover page is the plain cream page — the picture fading
 * into it, white cards, dark words — so everything drawn "on the fog" takes
 * the page's own colours there instead.
 */
export function useFogPalette() {
  const { colors, isDark } = useTokens()
  if (isDark) {
    return {
      dark: true,
      ON_FOG,
      FOG_GLASS,
      FOG_BUTTONS: { bg: 'rgba(10,8,6,0.38)', fg: '#FFFFFF', border: 'rgba(255,255,255,0.35)' },
      dock: 'rgba(10,8,6,0.62)',
    }
  }
  return {
    dark: false,
    ON_FOG: { text: colors.textPrimary, muted: colors.textSecondary },
    FOG_GLASS: {
      fill: colors.surfaceSolid,
      rim: colors.borderControl,
      onFill: alpha(colors.primary, 0.16),
      onRim: colors.primary,
    },
    FOG_BUTTONS: { bg: colors.surfaceSolid, fg: colors.textPrimary, border: colors.borderControl },
    dock: colors.surfaceSolid,
  }
}
