import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * What the reader keeps to come back to: a verse or a run of verses, or a
 * passage from a hadith, the seerah, a book or a Companion's story. Shown
 * under «المفضلة», each opening where it was found.
 */
export type SavedKind = 'ayah' | 'hadith' | 'seerah' | 'sahaba' | 'book' | 'sunnah'

export interface SavedText {
  id: string
  kind: SavedKind
  text: string
  /** Where it is from, as the reader reads it: «سورة البقرة · ٢٥٥», «صحيح البخاري». */
  source: string
  /** Opens it again. */
  route: string
  savedAt: number
  /** Verses: the surah and the run within it. */
  surah?: number
  from?: number
  to?: number
}

/** The same passage saved twice is one entry: a short fingerprint of its words. */
function fingerprint(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}

export const ayahKey = (surah: number, from: number, to: number) => `q:${surah}:${from}-${to}`
export const textKey = (route: string, text: string) => `t:${route}#${fingerprint(text)}`

interface SavedTextsState {
  items: SavedText[]
  add: (item: Omit<SavedText, 'savedAt'>) => void
  remove: (id: string) => void
}

export const useSavedTexts = create<SavedTextsState>()(
  persist(
    (set) => ({
      items: [],
      add: (item) =>
        set((s) => ({
          items: [{ ...item, savedAt: Date.now() }, ...s.items.filter((x) => x.id !== item.id)],
        })),
      remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
    }),
    { name: 'saved-texts', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

/** Whether this one is kept, watched so a heart redraws when it changes. */
export const useIsSaved = (id: string | null) =>
  useSavedTexts((s) => (id ? s.items.some((x) => x.id === id) : false))
