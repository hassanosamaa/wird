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
