import { create } from 'zustand'

/**
 * The auto beads («تلقائي») as they run now, for the beads outside the app to
 * carry them on (see tasbihBubble). Of the moment only, so never saved.
 */
interface TasbihAuto {
  /** Seconds a count while they run; null while they do not. */
  pace: number | null
  /** What came back from outside: how many were counted there, and whether they were stopped there. */
  back: { id: string; by: number; held: boolean } | null
}

export const useTasbihAuto = create<TasbihAuto>()(() => ({ pace: null, back: null }))
