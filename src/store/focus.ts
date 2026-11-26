import { create } from 'zustand'

interface FocusStore {
  /** True while the reader is in focus mode, on whichever screen. */
  on: boolean
  set: (on: boolean) => void
}

/**
 * Focus mode, as a fact the whole app can see.
 *
 * The reader screen owns the decision, but it is not the only thing that has
 * to obey it: the player bar floats above every screen from its own place in
 * the tree, and a page stripped of its header with a player still sitting on
 * it is not stripped.
 *
 * Deliberately not persisted. Focus is a thing someone turns on for a stretch
 * of reading, and coming back to the app a day later to find the chrome gone
 * and no obvious way to bring it back is the kind of state that gets an app
 * uninstalled.
 */
export const useFocus = create<FocusStore>()((set) => ({
  on: false,
  set: (on) => set({ on }),
}))
