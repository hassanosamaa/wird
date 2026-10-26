import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface FavReciter {
  id: string | number
  name: string
  moshafCount?: number
}

export interface FavSurah {
  id: string | number
  name: string
}

export interface FavRadio {
  id: string | number
  name: string
  url: string
}

interface FavoritesStore {
  reciters: FavReciter[]
  surahs: FavSurah[]
  radios: FavRadio[]
  addReciter: (r: FavReciter) => void
  removeReciter: (id: string | number) => void
  hasReciter: (id: string | number) => boolean
  addSurah: (s: FavSurah) => void
  removeSurah: (id: string | number) => void
  hasSurah: (id: string | number) => boolean
  addRadio: (r: FavRadio) => void
  removeRadio: (id: string | number) => void
  hasRadio: (id: string | number) => boolean
}

export const useFavorites = create<FavoritesStore>()(
  persist(
    (set, get) => ({
      reciters: [],
      surahs: [],
      radios: [],

      addReciter: (r) =>
        set((s) =>
          s.reciters.some((x) => x.id === r.id)
            ? s
            : { reciters: [r, ...s.reciters] }
        ),
      removeReciter: (id) =>
        set((s) => ({ reciters: s.reciters.filter((x) => x.id !== id) })),
      hasReciter: (id) => get().reciters.some((x) => x.id === id),

      addSurah: (surah) =>
        set((s) =>
          s.surahs.some((x) => x.id === surah.id)
            ? s
            : { surahs: [surah, ...s.surahs] }
        ),
      removeSurah: (id) =>
        set((s) => ({ surahs: s.surahs.filter((x) => x.id !== id) })),
      hasSurah: (id) => get().surahs.some((x) => x.id === id),

      addRadio: (r) =>
        set((s) =>
          s.radios.some((x) => x.id === r.id)
            ? s
            : { radios: [r, ...s.radios] }
        ),
      removeRadio: (id) =>
        set((s) => ({ radios: s.radios.filter((x) => x.id !== id) })),
      hasRadio: (id) => get().radios.some((x) => x.id === id),
    }),
    {
      name: 'islamic-favorites',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
