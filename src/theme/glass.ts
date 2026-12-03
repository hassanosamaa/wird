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
  // Light: smoked glass — see LIGHT_GLASS.
  return {
    intensity: LIGHT_GLASS.blur,
    background: LIGHT_GLASS.fill,
    border: LIGHT_GLASS.edge,
    highlight: LIGHT_GLASS.sheen,
  }
}

/**
 * The light theme's glass: smoked, not white.
 *
 * A white pane over a bright photograph is just white; a faint black tint
 * keeps it reading as glass — the picture darkened a little behind it —
 * with a pale edge and sheen for the pane itself. Dark text stays on it.
 * Used by every light-mode glass surface: the cards, the prayer times, the
 * «تابع» shelf and the small buttons on the home page.
 */
export const LIGHT_GLASS = {
  /** A card's fill: the mushaf's yellow paper, nearly opaque over the cover picture. */
  fill: 'rgba(247,235,203,0.92)',
  /** A small control's fill, a step firmer so it holds as a button. */
  fillStrong: 'rgba(247,235,203,0.97)',
  /** The paper's edge: the mushaf's own gold hairline. */
  edge: 'rgba(154,117,38,0.30)',
  /** The light along its top. */
  sheen: 'rgba(255,255,255,0.30)',
  /**
   * The home page's frosted pane, over a sharp photograph: milky, the way
   * the settings cards read over their blurred picture. Android draws no
   * real blur, so the frost has to be in the fill itself.
   */
  frost: 'rgba(250,246,238,0.62)',
  /** The same for a small round button. */
  frostStrong: 'rgba(250,246,238,0.78)',
  /** Its edge and the light along its top. */
  frostEdge: 'rgba(255,255,255,0.75)',
  frostSheen: 'rgba(255,255,255,0.45)',
  /** BlurView intensity. */
  blur: 50,
  /** BlurView tint: neither milky nor dark. */
  tint: 'default' as const,
}
