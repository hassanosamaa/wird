import { createContext, useContext } from 'react'

/**
 * Set by the cover-look pages: everything under one stands on a picture, not
 * on the page's plain ground, so cards inside it turn to glass on their own
 * rather than every screen having to say so card by card.
 */
export const GlassScope = createContext(false)

export function useGlassScope(): boolean {
  return useContext(GlassScope)
}
