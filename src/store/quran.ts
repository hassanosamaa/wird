import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface QuranBookmark {
  surahId: number
  ayahNum: number
  surahName: string
  ayahText: string
  /**
   * The mushaf page the verse falls on.
   *
   * Kept so a flag says how far through the book the reader has got, not
   * only which verse they liked. Absent on flags saved before this existed.
   */
  page?: number
  savedAt: number
  note?: string
  kind?: BookmarkKind
}

export interface LastRead {
  surahId: number
  ayahNum: number
  surahName: string
  savedAt: number
}

/** What a bookmark is for, which is also how it is coloured in the list. */
export type BookmarkKind = 'khatmah' | 'memorize' | 'review'

export interface Khatmah {
  startedAt: number | null
  /**
   * How many days the reader means to finish in, or null for no deadline.
   *
   * The daily share is worked out from this against what is left rather than
   * fixed once: fall behind and it asks for a little more, read ahead and it
   * asks for less. A number set in stone on the first day is a number that is
   * wrong by the second.
   */
  targetDays: number | null
  /** Mushaf pages already read, kept sorted and unique. */
  pagesRead: number[]
  /** The daily wird, in pages. */
  dailyPages: number
  /** Pages finished per day, keyed YYYY-MM-DD, for the streak count. */
  history: Record<string, number>
}

/** Warm overlay for night reading: always, never, or after sunset. */
export type NightShift = 'off' | 'auto' | 'on'

export interface WirdReminder {
  enabled: boolean
  hour: number
  minute: number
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

  // Reading comfort
  keepAwake: boolean
  setKeepAwake: (v: boolean) => void

  nightShift: NightShift
  setNightShift: (v: NightShift) => void

  /** 0 = no warming, 1 = fully warm. Used when nightShift is active. */
  nightShiftStrength: number
  setNightShiftStrength: (n: number) => void

  /** Screen brightness held while reading, 0-1. Null leaves the system alone. */
  readerBrightness: number | null
  setReaderBrightness: (n: number | null) => void

  // Memorisation: blanks the verse text so it can be recalled from memory.
  memorizeMode: boolean
  setMemorizeMode: (v: boolean) => void

  /**
   * Creeps the page upward while reading, at `autoScrollSpeed` points a
   * second. It belongs to reading, not to playback — following a reciter
   * is a different thing and the page used to do it whether asked or not.
   */
  autoScroll: boolean
  setAutoScroll: (v: boolean) => void
  /** Points per second. Reading pace, not skimming pace. */
  autoScrollSpeed: number
  setAutoScrollSpeed: (n: number) => void

  // Tajweed: colours the rules of recitation over the page.
  tajweed: boolean
  setTajweed: (v: boolean) => void

  /** How many times the player should loop a single ayah. 0 = off. */
  repeatAyahCount: number
  setRepeatAyahCount: (n: number) => void

  // Khatmah / daily wird
  khatmah: Khatmah
  markPageRead: (page: number) => void
  setDailyPages: (n: number) => void
  setKhatmahTarget: (days: number | null) => void
  resetKhatmah: () => void

  reminder: WirdReminder
  setReminder: (r: WirdReminder) => void
}

/** Local calendar day, which is what a wird streak is counted in. */
function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return d.getFullYear() + '-' + m + '-' + day
}

const EMPTY_KHATMAH: Khatmah = {
  startedAt: null,
  targetDays: null,
  pagesRead: [],
  dailyPages: 4,
  history: {},
}

export const useQuranStore = create<QuranStore>()(
  persist(
    (set, get) => ({
      lastRead: null,
      setLastRead: (r) => set({ lastRead: r }),

      bookmarks: [],
      // One mark to a surah. Marking a second verse moves the mark rather than
      // leaving two behind, so the list answers 'where did I get to in this
      // surah' rather than accumulating every verse ever flagged.
      addBookmark: (b) =>
        set((s) => ({
          bookmarks: [b, ...s.bookmarks.filter((x) => x.surahId !== b.surahId)],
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

      keepAwake: true,
      setKeepAwake: (keepAwake) => set({ keepAwake }),

      // Off unless asked for: the reader should look like the rest of the
      // app, not like a different one with an orange cast over it.
      nightShift: 'off',
      setNightShift: (nightShift) => set({ nightShift }),

      nightShiftStrength: 0.1,
      setNightShiftStrength: (nightShiftStrength) =>
        set({ nightShiftStrength: Math.max(0, Math.min(1, nightShiftStrength)) }),

      readerBrightness: null,
      setReaderBrightness: (readerBrightness) =>
        set({
          readerBrightness:
            readerBrightness == null
              ? null
              : Math.max(0.05, Math.min(1, readerBrightness)),
        }),

      memorizeMode: false,
      setMemorizeMode: (memorizeMode) => set({ memorizeMode }),

      autoScroll: false,
      setAutoScroll: (autoScroll) => set({ autoScroll }),
      autoScrollSpeed: 24,
      setAutoScrollSpeed: (n) =>
        set({ autoScrollSpeed: Math.max(6, Math.min(96, Math.round(n))) }),

      tajweed: false,
      setTajweed: (tajweed) => set({ tajweed }),

      repeatAyahCount: 0,
      setRepeatAyahCount: (repeatAyahCount) =>
        set({ repeatAyahCount: Math.max(0, Math.min(99, repeatAyahCount)) }),

      khatmah: EMPTY_KHATMAH,
      markPageRead: (page) =>
        set((s) => {
          if (!Number.isFinite(page) || page < 1 || page > 604) return s
          if (s.khatmah.pagesRead.includes(page)) return s
          const key = todayKey()
          return {
            khatmah: {
              ...s.khatmah,
              startedAt: s.khatmah.startedAt ?? Date.now(),
              pagesRead: [...s.khatmah.pagesRead, page].sort((a, b) => a - b),
              history: { ...s.khatmah.history, [key]: (s.khatmah.history[key] ?? 0) + 1 },
            },
          }
        }),
      setDailyPages: (n) =>
        set((s) => ({
          khatmah: { ...s.khatmah, dailyPages: Math.max(1, Math.min(60, Math.round(n))) },
        })),

      setKhatmahTarget: (days) =>
        set((s) => ({
          khatmah: {
            ...s.khatmah,
            targetDays: days == null ? null : Math.max(1, Math.min(365, Math.round(days))),
            // A deadline starts counting from the day it is set, unless
            // reading had already begun.
            startedAt: days == null ? s.khatmah.startedAt : (s.khatmah.startedAt ?? Date.now()),
          },
        })),
      resetKhatmah: () =>
        set((s) => ({
          // The streak history survives a reset; only the current run restarts.
          khatmah: { ...EMPTY_KHATMAH, dailyPages: s.khatmah.dailyPages, history: s.khatmah.history },
        })),

      reminder: { enabled: false, hour: 20, minute: 0 },
      setReminder: (reminder) => set({ reminder }),
    }),
    {
      name: 'islamic-quran',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      /**
       * Version 0 shipped the night shift on 'auto' at 0.35, which laid a
       * strong amber over the whole reader — `#F8CCA0` against the `#F4F1E7`
       * of every other screen. A default alone would not reach anyone who had
       * already run the app, since their choice is on disk, so the old default
       * is cleared once here. A strength that was deliberately raised is kept.
       */
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Partial<QuranStore>
        if (version >= 1) return s
        return {
          ...s,
          nightShift: 'off' as NightShift,
          nightShiftStrength: Math.min(s.nightShiftStrength ?? 0.1, 0.2),
        }
      },
    }
  )
)
