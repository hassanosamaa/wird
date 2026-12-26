import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/**
 * What is new in the library, and what of it this reader has seen.
 *
 * Bump `LIBRARY_NEWS.id` with each new arrival: the library tab gets its dot
 * again until the tab is opened, and the library's cover its «جديد» until
 * the reader opens what came (or closes the note).
 */
export const LIBRARY_NEWS = {
  id: 'sciences-2026-12-tazkiya',
  label: 'جديد',
  title: 'تزكية النفس ببساطة',
  line: 'كتاب جديد في علوم شرعية · ثلاثون يومًا لإصلاح القلب',
  /** The shelf card that carries the «جديد» tag too. */
  shelf: 'sciences',
  route: '/sciences',
} as const

interface NewsState {
  /** The news id last seen on the tab, and on the cover. */
  tab: string | null
  hero: string | null
  seeTab: () => void
  seeHero: () => void
}

export const useNews = create<NewsState>()(
  persist(
    (set) => ({
      tab: null,
      hero: null,
      seeTab: () => set({ tab: LIBRARY_NEWS.id }),
      seeHero: () => set({ tab: LIBRARY_NEWS.id, hero: LIBRARY_NEWS.id }),
    }),
    { name: 'islamic-news', storage: createJSONStorage(() => AsyncStorage) }
  )
)

export const useTabNews = () => useNews((s) => s.tab !== LIBRARY_NEWS.id)
export const useHeroNews = () => useNews((s) => s.hero !== LIBRARY_NEWS.id)
