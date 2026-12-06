import { createContext, useContext } from 'react'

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
