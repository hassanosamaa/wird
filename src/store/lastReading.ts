import { useEffect } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { seerahRouteFromOld } from '@/seerah'

/** The last page opened in the reading library — a hadith, a Name, a seerah chapter, a book's chapter. */
export interface ReadingEntry {
  /** What it is: «السيرة النبوية», «الأربعون النووية», a book's title. */
  kicker: string
  /** Which one: the chapter or hadith as its page titles it. */
  title: string
  /** Where it opens again. */
  route: string
  at: number
}

/** How many sections keep their last page. */
const RECENT = 8

interface LastReadingStore {
  entry: ReadingEntry | null
  /** The last page of each section, the latest first: reading one does not lose the place in another. */
  recent: ReadingEntry[]
  save: (e: Omit<ReadingEntry, 'at'>) => void
}

export const useLastReading = create<LastReadingStore>()(
  persist(
    (set) => ({
      entry: null,
      recent: [],
      save: (e) => set((s) => {
        const entry = { ...e, at: Date.now() }
        // `entry` alone is what was kept before each section had its own.
        const had = s.recent.length ? s.recent : s.entry ? [s.entry] : []
        return { entry, recent: [entry, ...had.filter((r) => r.kicker !== e.kicker)].slice(0, RECENT) }
      }),
    }),
    {
      name: 'islamic-last-reading',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      // The seerah's 31 chapters became 36: a chapter read last opens where it is now.
      migrate: (persisted, version) => {
        const st = persisted as Pick<LastReadingStore, 'entry'>
        if (version < 1 && st?.entry?.route) st.entry = { ...st.entry, route: seerahRouteFromOld(st.entry.route) }
        return st as LastReadingStore
      },
    },
  ),
)

/** Writes the page down as the last thing read, once its title is known. */
export function useNoteReading(kicker: string | undefined, title: string | undefined, route: string) {
  const save = useLastReading((s) => s.save)
  useEffect(() => {
    if (!kicker || !title) return
    const note = () => { save({ kicker, title, route }) }
    // Opened straight on a page, the saved ones may not be back yet: written
    // now, this one would take the place of all of them on the phone.
    // Never returned: saving hands back a promise, and React would call it as the cleanup.
    if (!useLastReading.persist.hasHydrated()) return useLastReading.persist.onFinishHydration(note)
    note()
  }, [kicker, title, route, save])
}
