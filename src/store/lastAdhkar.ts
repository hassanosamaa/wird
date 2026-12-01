import { useEffect } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** The last dhikr or dua that was in hand, so «تابع» can open it again. */
export interface AdhkarEntry {
  kind: 'adhkar' | 'duas'
  /** The section: «أذكار الصباح», «أدعية من السنة». */
  kicker: string
  /** The opening words of the dhikr itself. */
  title: string
  /** Where it opens again, already at the dhikr (`at=`). */
  route: string
  at: number
}

interface LastAdhkarStore {
  entry: AdhkarEntry | null
  save: (e: Omit<AdhkarEntry, 'at'>) => void
}

export const useLastAdhkar = create<LastAdhkarStore>()(
  persist(
    (set) => ({
      entry: null,
      save: (e) => set({ entry: { ...e, at: Date.now() } }),
    }),
    { name: 'islamic-last-adhkar', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/** The first few words of a dhikr, without its vowel marks, for a card's title. */
export function openingWords(text: string, words = 6): string {
  const plain = text.replace(/[ً-ْٰۖ-ۭ]/g, '').replace(/\s+/g, ' ').trim()
  const cut = plain.split(' ').slice(0, words).join(' ')
  return cut.length < plain.length ? `${cut}…` : cut
}

/**
 * Writes down the dhikr in hand. Held a moment first: scrolling passes
 * through many, and only the one the reader stopped on is worth keeping.
 */
export function useNoteAdhkar(entry: Omit<AdhkarEntry, 'at'> | null) {
  const save = useLastAdhkar((s) => s.save)
  const key = entry ? `${entry.route}|${entry.title}` : ''
  useEffect(() => {
    if (!entry) return
    const t = setTimeout(() => save(entry), 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, save])
}
