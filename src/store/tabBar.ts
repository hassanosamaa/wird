import { create } from 'zustand'

interface TabBarStore {
  /** How tall the tab bar is right now, or 0 where there is none. */
  height: number
  setHeight: (height: number) => void
}

/**
 * The height of the tab bar, for whatever has to sit on top of it.
 *
 * The player bar lives outside the tabs navigator — it has to outlast moving
 * between tabs and into screens that have no tab bar at all — so it cannot
 * measure the bar through layout. The bar reports its own height instead, and
 * reports zero on the way out, which is what the screens without one read.
 */
export const useTabBar = create<TabBarStore>()((set) => ({
  height: 0,
  setHeight: (height) => set({ height }),
}))
