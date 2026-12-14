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

interface LastReadingStore {
  entry: ReadingEntry | null
  save: (e: Omit<ReadingEntry, 'at'>) => void
}

export const useLastReading = create<LastReadingStore>()(
  persist(
    (set) => ({
      entry: null,
      save: (e) => set({ entry: { ...e, at: Date.now() } }),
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
    save({ kicker, title, route })
  }, [kicker, title, route, save])
}
