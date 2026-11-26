import type { Theme } from '@/theme/tokens'
import { alpha } from '@/theme/tokens'

export interface GlassSurface {
  intensity: number
  background: string
  border: string
  /** The specular run along the top edge, which is what reads as glass. */
  highlight: string
}

/**
 * Glass that works in both themes, which is not the same glass twice.
 *
 * A dark card over a photograph can be thin — three quarters of near-black
 * still lets the bright parts of the picture through as a glow, and that
 * glow is the whole effect. The same recipe in the light theme gives three
 * quarters of near-white, and near-white over anything is white: the card
 * goes opaque and the picture disappears under it.
 *
 * So the light card is thinner and leans harder on the blur, and gets a
 * white edge and a white run along its top to carry the effect that its
 * fill no longer can.
 *
 * It does not go thinner than this. Under the card can be a black midnight
 * or a white noon, and the text has to hold over both: at these weights the
 * worst case — the page's own text on the lightest card over the darkest
 * picture — still clears 4.5:1, and a step further would not.
 */
export function glassSurface(colors: Theme['colors'], isDark: boolean): GlassSurface {
  if (isDark) {
    return {
      // Light glass, not smoked: the photograph shows through a pale tint.
      intensity: 42,
      // The audio page's card: deep, round, and with no edge or shine.
      background: alpha(colors.bgFrom, 0.78),
      border: 'transparent',
      highlight: 'transparent',
    }
  }
  return {
    intensity: 64,
    background: alpha(colors.surfaceSolid, 0.55),
    border: alpha('#FFFFFF', 0.62),
    highlight: alpha('#FFFFFF', 0.38),
  }
}
