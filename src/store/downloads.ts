import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface DownloadedItem {
  id: string
  title: string
  reciterName?: string
  surahId?: number
  localUri: string
  size: number
  downloadedAt: number
}

export interface DownloadProgress {
  id: string
  title: string
  progress: number // 0–1
  totalBytes: number
  writtenBytes: number
}

interface DownloadsStore {
  items: DownloadedItem[]
  inProgress: DownloadProgress[]
  addItem: (item: DownloadedItem) => void
  removeItem: (id: string) => void
  hasItem: (id: string) => boolean
  getItem: (id: string) => DownloadedItem | undefined
  setProgress: (p: DownloadProgress) => void
  removeProgress: (id: string) => void
}

export const useDownloads = create<DownloadsStore>()(
  persist(
    (set, get) => ({
      items: [],
      inProgress: [],

      addItem: (item) =>
        set((s) => ({
          items: [item, ...s.items.filter((x) => x.id !== item.id)],
        })),
      removeItem: (id) =>
        set((s) => ({ items: s.items.filter((x) => x.id !== id) })),
      hasItem: (id) => get().items.some((x) => x.id === id),
      getItem: (id) => get().items.find((x) => x.id === id),

      setProgress: (p) =>
        set((s) => ({
          inProgress: [
            p,
            ...s.inProgress.filter((x) => x.id !== p.id),
          ],
        })),
      removeProgress: (id) =>
        set((s) => ({ inProgress: s.inProgress.filter((x) => x.id !== id) })),
    }),
    {
      name: 'islamic-downloads',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ items: s.items }), // don't persist in-progress
    }
  )
)
