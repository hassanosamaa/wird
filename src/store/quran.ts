import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface QuranBookmark {
  surahId: number
  ayahNum: number
  surahName: string
  ayahText: string
  savedAt: number
  note?: string
}

export interface LastRead {
  surahId: number
  ayahNum: number
  surahName: string
  savedAt: number
}

export type QuranDisplayMode = 'surah' | 'page'
export type TabMode = 'reading' | 'listening'

interface QuranStore {
  // Reading progress
  lastRead: LastRead | null
  setLastRead: (r: LastRead) => void

  // Bookmarks
  bookmarks: QuranBookmark[]
  addBookmark: (b: QuranBookmark) => void
  removeBookmark: (surahId: number, ayahNum: number) => void
  isBookmarked: (surahId: number, ayahNum: number) => boolean

  // Display settings
  fontSize: number  // 18–34
  setFontSize: (n: number) => void

  displayMode: QuranDisplayMode
  setDisplayMode: (m: QuranDisplayMode) => void

  // Tab toggle in surahs tab
  tabMode: TabMode
  setTabMode: (m: TabMode) => void

  // Show translation toggle
  showTranslation: boolean
  setShowTranslation: (v: boolean) => void
}

export const useQuranStore = create<QuranStore>()(
  persist(
    (set, get) => ({
      lastRead: null,
      setLastRead: (r) => set({ lastRead: r }),

      bookmarks: [],
      addBookmark: (b) =>
        set((s) => ({
          bookmarks: [
            b,
            ...s.bookmarks.filter(
              (x) => !(x.surahId === b.surahId && x.ayahNum === b.ayahNum)
            ),
          ],
        })),
      removeBookmark: (surahId, ayahNum) =>
        set((s) => ({
          bookmarks: s.bookmarks.filter(
            (x) => !(x.surahId === surahId && x.ayahNum === ayahNum)
          ),
        })),
      isBookmarked: (surahId, ayahNum) =>
        get().bookmarks.some(
          (x) => x.surahId === surahId && x.ayahNum === ayahNum
        ),

      fontSize: 24,
      setFontSize: (fontSize) => set({ fontSize }),

      displayMode: 'surah',
      setDisplayMode: (displayMode) => set({ displayMode }),

      tabMode: 'reading',
      setTabMode: (tabMode) => set({ tabMode }),

      showTranslation: false,
      setShowTranslation: (showTranslation) => set({ showTranslation }),
    }),
    {
      name: 'islamic-quran',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
