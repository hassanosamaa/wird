import type { ColorProp } from 'react-native-android-widget'
import { lightTheme } from '@/theme/tokens'
import type { WidgetView } from './widgetData'

/** What the widgets share: the picture behind the card, the font and the two palettes. */

/**
 * The picture behind the card in the dark look: the home page's picture for
 * this hour of the day, cut to the widget's shape (assets/widget), turning
 * with the prayers.
 */
export const SCENE_BG: Record<WidgetView['scene'], number> = {
  fajr: require('../../assets/widget/fajr.jpg'),
  sunrise: require('../../assets/widget/sunrise.jpg'),
  dhuhr: require('../../assets/widget/dhuhr.jpg'),
  asr: require('../../assets/widget/asr.jpg'),
  maghrib: require('../../assets/widget/maghrib.jpg'),
  isha: require('../../assets/widget/isha.jpg'),
}

/** Width over height of those pictures. */
export const SCENE_RATIO = 800 / 420

/** The widgets' own font, bundled into the app by the widget plugin (see app.json). */
export const FONT = 'IBMPlexSansArabic-SemiBold'

export interface Palette {
  /** The prayer and the accents. */
  gold: ColorProp
  /** The main lines. */
  text: ColorProp
  /** The small print. */
  soft: ColorProp
  border: ColorProp
  chipBg: ColorProp
  chipBorder: ColorProp
  /** What the letters cast, to be read over a picture; nothing on the plain card. */
  shade: { textShadowColor?: ColorProp; textShadowRadius?: number; textShadowOffset?: { width: number; height: number } }
}

/** Thin, so the picture behind is what is seen. */
export const VEIL = { from: 'rgba(10, 9, 7, 0.25)', to: 'rgba(10, 9, 7, 0.4)', orientation: 'TOP_BOTTOM' } as const

/** Over the picture: light gold and white. */
export const DARK: Palette = {
  gold: '#E8C46E',
  text: '#FFFFFF',
  soft: 'rgba(255, 255, 255, 0.92)',
  border: 'rgba(232, 196, 110, 0.45)',
  chipBg: 'rgba(16, 14, 10, 0.44)',
  chipBorder: 'rgba(232, 196, 110, 0.45)',
  shade: { textShadowColor: 'rgba(0, 0, 0, 0.9)', textShadowRadius: 8, textShadowOffset: { width: 0, height: 2 } },
}

/** The white card: the app's light gold and near-black, straight from Nova's light theme. */
export const L = lightTheme.colors as unknown as Record<keyof typeof lightTheme.colors, ColorProp>
export const LIGHT: Palette = {
  gold: L.primary,
  text: L.textPrimary,
  soft: L.textSecondary,
  border: L.borderStrong,
  chipBg: L.surface2,
  chipBorder: L.border,
  shade: {},
}
