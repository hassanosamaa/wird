import { create } from 'zustand'
import type { AyahLoop } from '@/hooks/useAyatTiming'

interface AyahRepeatStore {
  /** The ayah being repeated and how many runs are left, or null for none. */
  loop: AyahLoop | null
  setLoop: (loop: AyahLoop | null) => void
}

/**
 * Which ayah is on repeat, held outside any one screen.
 *
 * The reader starts a repeat, but the player that carries it out lives at the
 * root and keeps going when the reader is closed. Both need the same answer,
 * so neither owns it.
 *
 * Deliberately not persisted: a verse left on repeat is about this sitting,
 * and finding the app still drilling it a day later would be a surprise.
 */
export const useAyahRepeat = create<AyahRepeatStore>()((set) => ({
  loop: null,
  setLoop: (loop) => set({ loop }),
}))
