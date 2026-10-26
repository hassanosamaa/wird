import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { Lang } from '@/api'

interface SettingsStore {
  language: Lang
  wifiOnlyDownload: boolean
  defaultRiwayaId: number | null
  defaultReciterId: number | null
  autoPlayNext: boolean
  setLanguage: (l: Lang) => void
  setWifiOnly: (v: boolean) => void
  setDefaultRiwaya: (id: number | null) => void
  setDefaultReciter: (id: number | null) => void
  setAutoPlayNext: (v: boolean) => void
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      language: 'ar',
      wifiOnlyDownload: true,
      defaultRiwayaId: null,
      defaultReciterId: null,
      autoPlayNext: true,

      setLanguage: (language) => set({ language }),
      setWifiOnly: (wifiOnlyDownload) => set({ wifiOnlyDownload }),
      setDefaultRiwaya: (defaultRiwayaId) => set({ defaultRiwayaId }),
      setDefaultReciter: (defaultReciterId) => set({ defaultReciterId }),
      setAutoPlayNext: (autoPlayNext) => set({ autoPlayNext }),
    }),
    {
      name: 'islamic-settings',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
