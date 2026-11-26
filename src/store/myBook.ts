import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

interface MyBookState {
  /** The id of the one book the wird is currently working through, or none
   *  chosen yet. */
  bookId: string | null
  setBook: (id: string) => void
  clearBook: () => void
}

export const useMyBook = create<MyBookState>()(
  persist(
    (set) => ({
      bookId: null,
      setBook: (id) => set({ bookId: id }),
      clearBook: () => set({ bookId: null }),
    }),
    { name: 'islamic-my-book', storage: createJSONStorage(() => AsyncStorage) }
  )
)
