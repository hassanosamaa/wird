import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { TUNE_MAX, type PrayerTune, type TunedPrayer } from '@/prayerTune'

interface PrayerStore {
  /** As the API names it, not as it is shown. */
  city: string
  country: string
  /** The calculation authority, by the API's own id. */
  method: number
  /** How the place is shown, when it is the phone's own position («@lat,lng» in `city`). */
  placeLabel?: string
  /** Minutes the reader moved each prayer by, to match the mosque of this place. */
  tune: PrayerTune
  setPlace: (city: string, country: string, placeLabel?: string) => void
  setMethod: (method: number) => void
  nudge: (prayer: TunedPrayer, by: number) => void
  clearTune: () => void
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
      tune: {},

      setPlace: (city, country, placeLabel) => set((s) => {
        // Another town is another mosque; the same one found again by GPS is not.
        const same = city === s.city || (city.startsWith('@') && s.city.startsWith('@') && !!placeLabel && placeLabel === s.placeLabel)
        return { city, country, placeLabel, tune: same ? s.tune : {} }
      }),
      setMethod: (method) => set({ method }),
      nudge: (prayer, by) => set(({ tune }) => {
        const { [prayer]: was = 0, ...rest } = tune
        const to = Math.min(TUNE_MAX, Math.max(-TUNE_MAX, was + by))
        return { tune: to ? { ...rest, [prayer]: to } : rest }
      }),
      clearTune: () => set({ tune: {} }),
    }),
    {
      name: 'islamic-prayer',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
