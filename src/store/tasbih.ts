import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { debouncedStorage } from '@/store/debouncedStorage'

/** Saved once the hand pauses, not on every bead (see debouncedStorage). */
const tasbihStorage = debouncedStorage()

/**
 * The one answer a stale day gives back, always this same object — see the
 * matching note in `store/daily.ts`. `todayCounts` is not read through a
 * selector anywhere today, but a fresh `{}` on every call is a trap for
 * whichever caller is first to read it that way, for no cost to fix now.
 */
const EMPTY_COUNTS: Record<string, number> = {}

/** Local calendar day, which is the day the counting belongs to. */
export function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

export interface Dhikr {
  id: string
  /** What is said. */
  text: string
  /** How many times it is meant to be said. */
  target: number
}

/**
 * What the beads start out holding.
 *
 * The tasbih after prayer, then the ones counted in hundreds. Every one of
 * them can be reworded, re-counted or removed — these are a starting point,
 * not a prescription.
 */
export function defaultAdhkar(): Dhikr[] {
  return [
    { id: 'subhan', text: 'سُبْحَانَ اللَّهِ', target: 33 },
    { id: 'hamd', text: 'الْحَمْدُ لِلَّهِ', target: 33 },
    { id: 'akbar', text: 'اللَّهُ أَكْبَرُ', target: 34 },
    { id: 'istighfar', text: 'أَسْتَغْفِرُ اللَّهَ', target: 100 },
    { id: 'tahlil', text: 'لَا إِلَهَ إِلَّا اللَّهُ', target: 100 },
    { id: 'salawat', text: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', target: 100 },
    { id: 'hawqala', text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', target: 100 },
  ]
}

interface TasbihStore {
  adhkar: Dhikr[]
  /** Which one the beads are on. */
  activeId: string
  /** The day `counts` belongs to. */
  day: string
  /** Dhikr id to how many times it has been said today. */
  counts: Record<string, number>
  /** Whether the phone taps back on every bead. */
  haptics: boolean
  /** The auto beads' pace, seconds a count, by the dhikr's words: each is said at its own length. */
  autoPace: Record<string, number>
  /** When a bead was last counted, epoch ms. */
  touchedAt: number
  /** The beads floating over other apps once the app is left mid-count: not asked yet, on, or off. */
  float: 'ask' | 'on' | 'off'

  todayCounts: () => Record<string, number>
  countOf: (id: string) => number
  /** One more. Returns the new count, so the caller can react to a round. */
  increment: (id: string) => number
  undo: (id: string) => void
  reset: (id: string) => void
  /** Today's count set outright: what the floating beads counted. */
  setCount: (id: string, n: number) => void
  setFloat: (f: 'ask' | 'on' | 'off') => void

  setActive: (id: string) => void
  addDhikr: (text: string, target: number) => void
  updateDhikr: (id: string, next: Partial<Omit<Dhikr, 'id'>>) => void
  removeDhikr: (id: string) => void
  moveDhikr: (id: string, by: number) => void
  restoreDefaults: () => void
  setHaptics: (on: boolean) => void
  setAutoPace: (text: string, seconds: number) => void
}

/**
 * The beads, and what has been counted on them today.
 *
 * The list is kept; the counts are cleared when the date turns over, because
 * a day's dhikr is that day's. Nothing is inferred — a bead is only counted
 * when it is touched.
 */
export const useTasbih = create<TasbihStore>()(
  persist(
    (set, get) => ({
      adhkar: defaultAdhkar(),
      activeId: 'subhan',
      day: today(),
      counts: {},
      haptics: true,
      autoPace: {},
      touchedAt: 0,
      float: 'ask',

      todayCounts: () => (get().day === today() ? get().counts : EMPTY_COUNTS),
      countOf: (id) => (get().day === today() ? (get().counts[id] ?? 0) : 0),

      increment: (id) => {
        const fresh = get().day === today() ? get().counts : {}
        const next = (fresh[id] ?? 0) + 1
        set({ day: today(), counts: { ...fresh, [id]: next }, touchedAt: Date.now() })
        return next
      },

      undo: (id) =>
        set((s) => {
          const fresh = s.day === today() ? s.counts : {}
          return {
            day: today(),
            counts: { ...fresh, [id]: Math.max(0, (fresh[id] ?? 0) - 1) },
          }
        }),

      reset: (id) =>
        set((s) => {
          const fresh = s.day === today() ? s.counts : {}
          return { day: today(), counts: { ...fresh, [id]: 0 } }
        }),

      setCount: (id, n) =>
        set((s) => {
          const fresh = s.day === today() ? s.counts : {}
          return { day: today(), counts: { ...fresh, [id]: Math.max(0, n) }, touchedAt: Date.now() }
        }),

      setFloat: (float) => set({ float }),

      setActive: (activeId) => set({ activeId }),

      addDhikr: (text, target) =>
        set((s) => {
          const clean = text.trim()
          if (!clean) return s
          return {
            adhkar: [
              ...s.adhkar,
              {
                // Unique without a uuid library: the clock does not repeat.
                id: 'dhikr-' + Date.now().toString(36),
                text: clean,
                target: Math.max(1, Math.min(10000, Math.round(target) || 33)),
              },
            ],
          }
        }),

      updateDhikr: (id, next) =>
        set((s) => ({
          adhkar: s.adhkar.map((d) =>
            d.id !== id
              ? d
              : {
                  ...d,
                  ...(next.text != null ? { text: next.text } : {}),
                  ...(next.target != null
                    ? { target: Math.max(1, Math.min(10000, Math.round(next.target) || 1)) }
                    : {}),
                }
          ),
        })),

      removeDhikr: (id) =>
        set((s) => {
          const adhkar = s.adhkar.filter((d) => d.id !== id)
          const { [id]: _gone, ...counts } = s.counts
          return {
            adhkar,
            counts,
            // The beads cannot rest on something that is no longer there.
            activeId: s.activeId === id ? (adhkar[0]?.id ?? '') : s.activeId,
          }
        }),

      moveDhikr: (id, by) =>
        set((s) => {
          const from = s.adhkar.findIndex((d) => d.id === id)
          const to = from + by
          if (from < 0 || to < 0 || to >= s.adhkar.length) return s
          const adhkar = [...s.adhkar]
          const [moved] = adhkar.splice(from, 1)
          adhkar.splice(to, 0, moved)
          return { adhkar }
        }),

      restoreDefaults: () =>
        set({ adhkar: defaultAdhkar(), activeId: 'subhan' }),

      setHaptics: (haptics) => set({ haptics }),
      setAutoPace: (text, seconds) =>
        set((st) => ({ autoPace: { ...st.autoPace, [text.trim()]: seconds } })),
    }),
    {
      name: 'islamic-tasbih',
      storage: createJSONStorage(() => tasbihStorage),
      // Old saves carried a bead style ("template"); the styles are gone, so it is dropped.
      merge: (persisted, current) => {
        const { template: _gone, ...p } = (persisted ?? {}) as Partial<typeof current> & { template?: unknown }
        return { ...current, ...p }
      },
    }
  )
)
