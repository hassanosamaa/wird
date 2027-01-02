import { useEffect, useMemo, useState } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { debouncedStorage } from '@/store/debouncedStorage'

/** Where a chapter was left: a block, and how far into its text. It outlives a change of type size. */
export interface ReadingPlace {
  block: number
  from: number
  /** The page that was, as last laid out, from 1. */
  page: number
  /** How many there were; missing until the whole chapter has been laid out. */
  pages?: number
  at: number
}

interface ReadingPlaces {
  /** By book, then by chapter: each book keeps its own place. */
  places: Record<string, Record<string, ReadingPlace>>
  save: (book: string, item: string, place: Omit<ReadingPlace, 'at'>) => void
}

export const useReadingPlaces = create<ReadingPlaces>()(
  persist(
    (set) => ({
      places: {},
      save: (book, item, place) => set(({ places }) => ({
        places: {
          ...places,
          // `pages` is kept from before while the chapter is still being laid out.
          [book]: { ...places[book], [item]: { ...places[book]?.[item], ...place, at: Date.now() } },
        },
      })),
    }),
    { name: 'wird-reading-places', storage: createJSONStorage(() => debouncedStorage()) },
  ),
)

/** A book of the library under one key, whether opened from «الكتب» or as «كتابي». */
export const libraryBookKey = (bookId: string) => `book:${bookId}`

/** Whether what was kept on the phone has been read yet. */
export function usePlacesReady(): boolean {
  const [ready, setReady] = useState(() => useReadingPlaces.persist.hasHydrated())
  useEffect(() => {
    const off = useReadingPlaces.persist.onFinishHydration(() => setReady(true))
    if (useReadingPlaces.persist.hasHydrated()) setReady(true)
    return off
  }, [])
  return ready
}

export const usePlace = (book: string, item: string): ReadingPlace | undefined =>
  useReadingPlaces((s) => s.places[book]?.[item])

/** The chapter of a book read last. */
export function useLastPlace(book: string): { item: string; place: ReadingPlace } | null {
  const places = useReadingPlaces((s) => s.places[book])
  return useMemo(() => {
    let last: { item: string; place: ReadingPlace } | null = null
    for (const [item, place] of Object.entries(places ?? {})) {
      if (!last || place.at > last.place.at) last = { item, place }
    }
    return last
  }, [places])
}

const toArabicNum = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

export const atEnd = (p: ReadingPlace) => p.pages != null && p.page >= p.pages

/** «صفحة ٣ من ١٢». */
export const placeText = (p: ReadingPlace) =>
  atEnd(p) ? 'وصلت لآخر صفحة' : `صفحة ${toArabicNum(p.page)}${p.pages ? ` من ${toArabicNum(p.pages)}` : ''}`

/** How much of the chapter is read, 0 to 1. */
export const placeShare = (p: ReadingPlace) => (p.pages ? Math.min(1, p.page / p.pages) : undefined)
