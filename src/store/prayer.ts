import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

interface PrayerStore {
  /** As the API names it, not as it is shown. */
  city: string
  country: string
  /** The calculation authority, by the API's own id. */
  method: number
  /** How the place is shown, when it is the phone's own position («@lat,lng» in `city`). */
  placeLabel?: string
  setPlace: (city: string, country: string, placeLabel?: string) => void
  setMethod: (method: number) => void
}

/**
 * Where prayer times are reckoned for, and by whom.
 *
 * Both matter and neither can be guessed: the same evening is a different
 * Isha in Cairo and in Mecca, and a different Isha again depending on which
 * authority is followed. So they are asked for once and kept.
 */
export const usePrayerSettings = create<PrayerStore>()(
  persist(
    (set) => ({
      city: 'Cairo',
      country: 'EG',
      method: 5,

      setPlace: (city, country, placeLabel) => set({ city, country, placeLabel }),
      setMethod: (method) => set({ method }),
    }),
    {
      name: 'islamic-prayer',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
