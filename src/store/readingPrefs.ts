import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { READING_SIZES, VINTAGE, VINTAGE_FONTS, bodyLeading, bookSize, type ReadingSize } from '@/theme/vintage'

/** How big the reader likes the books set — for older eyes above all. */
interface ReadingPrefsState {
  size: ReadingSize
  setSize: (size: ReadingSize) => void
}

export const useReadingPrefs = create<ReadingPrefsState>()(
  persist(
    (set) => ({
      size: 'm',
      setSize: (size) => set({ size }),
    }),
    {
      name: 'islamic-reading-prefs',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ size: s.size }),
    }
  )
)

/** The reading text resolved to what a Text needs: Amiri Bold, brown-black, the chosen size. */
export function useReadingStyle() {
  const size = useReadingPrefs((s) => s.size)
  const px = (READING_SIZES.find((x) => x.key === size) ?? READING_SIZES[1]).size
  return {
    fontSize: px,
    lineHeight: bodyLeading(px),
    fontFamily: VINTAGE_FONTS.amiriBold,
    boldFamily: VINTAGE_FONTS.amiriBold,
    color: VINTAGE.ink,
    /** Any part of the book (BOOK_PT) at the size the reader chose. */
    pt: (n: number) => bookSize(n, px),
  }
}
