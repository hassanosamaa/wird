import { create } from 'zustand'
import {
  after, pageStart, planByUnit, planFrom, sameOrAfter, UNIT_PAGES,
  type AyahPos, type WirdPlan, type WirdUnit,
} from '@/wird'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'

/** Al-Muyassar, the simple one from published works, or the very simple one written for this app. */
export type TafsirStyle = 'muyassar' | 'simple' | 'easy'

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
  /** The daily wird as a juz, hizb or quarter — when set, the day's share ends on that boundary. */
  wirdUnit?: WirdUnit
  /** Pages finished per day, keyed YYYY-MM-DD, for the streak count. */
  history: Record<string, number>
  /**
   * Today's pages in the order they were read, and the day they belong to.
   *
   * `history` keeps the count, which is all a streak needs. The reader needs
   * more than the count: to say "your wird ended here" on the page itself it
   * has to know *which* page was the last of the day's share. Absent on a
   * khatmah saved before this existed, and empty again every new day.
   */
  today?: { day: string; pages: number[] }
  /** Khatmat read to the end before this one, oldest first. Survives a reset. */
  done?: { startedAt: number | null; finishedAt: number }[]
}

/** Warm overlay for night reading: always, never, or after sunset. */
export type NightShift = 'off' | 'auto' | 'on'

export interface WirdReminder {
  enabled: boolean
  hour: number
  minute: number
}

export type QuranDisplayMode = 'surah' | 'page'
/** The flowing mushaf, sized to taste, or the Madani print page by page. */
export type MushafStyle = 'flow' | 'madani'
export type TabMode = 'reading' | 'listening'

interface QuranStore {
  // Reading progress
  lastRead: LastRead | null
  setLastRead: (r: LastRead) => void

  // Bookmarks
  bookmarks: QuranBookmark[]
  addBookmark: (b: QuranBookmark) => void
  /**
   * Flags a verse and settles the reading position in a single write.
   *
   * Marking a verse means both things at once, and doing them as two `set`
   * calls re-rendered the reader twice and serialised this whole store to
   * disk twice. In Al-Baqarah that was two rebuilds of two hundred and
   * eighty-six verses for one tap.
   */
  markHere: (b: QuranBookmark) => void
  removeBookmark: (surahId: number, ayahNum: number) => void
  isBookmarked: (surahId: number, ayahNum: number) => boolean

  // Display settings
  fontSize: number  // 18–34
  setFontSize: (n: number) => void

  displayMode: QuranDisplayMode
  setDisplayMode: (m: QuranDisplayMode) => void

  mushafStyle: MushafStyle
  setMushafStyle: (m: MushafStyle) => void
  /** The Madani mushaf's letters, as a multiple of the size its own lines take. */
  madaniScale: number
  setMadaniScale: (n: number) => void

  // Tab toggle in surahs tab
  tabMode: TabMode
  setTabMode: (m: TabMode) => void

  // Show translation toggle
  showTranslation: boolean
  setShowTranslation: (v: boolean) => void

  /**
   * Which tafsir explains an ayah: Al-Muyassar as before, or the simple one —
   * plain meaning, word meanings, and why this word was chosen.
   */
  tafsirStyle: TafsirStyle
  setTafsirStyle: (v: TafsirStyle) => void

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
  /** The mushaf coloured by tajweed rule (the coloured edition, cached per surah). */
  tajweed: boolean
  setTajweed: (v: boolean) => void
  /** Points per second. Reading pace, not skimming pace. */
  autoScrollSpeed: number
  setAutoScrollSpeed: (n: number) => void

  /** How many times the player should loop a single ayah. 0 = off. */
  repeatAyahCount: number
  setRepeatAyahCount: (n: number) => void
  /** Listening to a whole surah: how many times the surah goes round. */
  repeatSurahCount: number
  setRepeatSurahCount: (n: number) => void

  // Khatmah / daily wird
  khatmah: Khatmah
  markPageRead: (page: number) => void
  setDailyPages: (n: number) => void
  /** A juz, a hizb or a quarter a day. */
  setWirdUnit: (unit: WirdUnit) => void
  setKhatmahTarget: (days: number | null) => void
  resetKhatmah: () => void

  reminder: WirdReminder
  setReminder: (r: WirdReminder) => void

  /** Today's wird as a span of ayat, fixed for the day. */
  wirdPlan: (WirdPlan & { pages: number; unit?: WirdUnit }) | null
  /** Where the next day's wird begins: just after the last mark in it. */
  wirdNext: AyahPos | null
  /** Makes sure today has its span, and returns it. */
  ensureWirdPlan: () => WirdPlan
  /**
   * A mark put down in the mushaf, as the wird reads it: 'done' when it is
   * at or past the end of today's span, 'progress' when inside it.
   */
  noteWirdMark: (pos: AyahPos) => 'done' | 'progress' | null
}

/** Local calendar day, which is what a wird streak is counted in. */
function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return d.getFullYear() + '-' + m + '-' + day
}

/** How many pages of the khatmah were read today. The streak's number. */
export function pagesToday(k: Khatmah): number {
  return k.history[todayKey()] ?? 0
}

/**
 * Which pages they were, in the order they were read.
 *
 * Shorter than `pagesToday` on the day this first shipped, and on a khatmah
 * carried over from before it — the count was always kept, the list was not.
 * Everything reading this treats a short list as "not known yet" rather than
 * as a smaller day.
 */
export function pagesReadToday(k: Khatmah): number[] {
  return k.today && k.today.day === todayKey() ? k.today.pages : []
}

/** Where the first span starts when nothing has been marked under the new scheme. */
function firstWirdStart(st: { bookmarks: QuranBookmark[]; khatmah: Khatmah }): AyahPos {
  const flag = st.bookmarks
    .filter((b) => b.kind === 'khatmah')
    .sort((a, b) => b.savedAt - a.savedAt)[0]
  if (flag) return after([flag.surahId, flag.ayahNum])
  const read = st.khatmah.pagesRead
  if (read.length) {
    const last = read[read.length - 1]
    return last >= 604 ? [1, 1] : pageStart(last + 1)
  }
  return [1, 1]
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
      markHere: (b) =>
        set((s) => ({
          bookmarks: [b, ...s.bookmarks.filter((x) => x.surahId !== b.surahId)],
          // The reader saying "this is where I stopped" settles the position
          // outright, rather than leaving it to wherever the page is scrolled.
          lastRead: {
            surahId: b.surahId,
            ayahNum: b.ayahNum,
            surahName: b.surahName,
            savedAt: b.savedAt,
          },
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

      mushafStyle: 'flow',
      setMushafStyle: (mushafStyle) => set({ mushafStyle }),
      madaniScale: 1,
      setMadaniScale: (madaniScale) => set({ madaniScale }),

      tabMode: 'reading',
      setTabMode: (tabMode) => set({ tabMode }),

      showTranslation: false,
      setShowTranslation: (showTranslation) => set({ showTranslation }),

      tafsirStyle: 'muyassar',
      setTafsirStyle: (tafsirStyle) => set({ tafsirStyle }),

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
      tajweed: false,
      setTajweed: (tajweed) => set({ tajweed }),
      autoScrollSpeed: 24,
      setAutoScrollSpeed: (n) =>
        set({ autoScrollSpeed: Math.max(6, Math.min(96, Math.round(n))) }),


      repeatAyahCount: 0,
      setRepeatAyahCount: (repeatAyahCount) =>
        set({ repeatAyahCount: Math.max(0, Math.min(99, repeatAyahCount)) }),
      repeatSurahCount: 1,
      setRepeatSurahCount: (n) =>
        set({ repeatSurahCount: Math.max(1, Math.min(99, Math.round(n))) }),

      khatmah: EMPTY_KHATMAH,
      markPageRead: (page) =>
        set((s) => {
          if (!Number.isFinite(page) || page < 1 || page > 604) return s
          if (s.khatmah.pagesRead.includes(page)) return s
          const key = todayKey()
          // Yesterday's list is not today's. The count in `history` is left
          // to its own arithmetic: on the day this first ships the list
          // starts empty while the count carries on, and they agree again
          // from the next day.
          const prev = s.khatmah.today
          const todays = prev && prev.day === key ? prev.pages : []
          const pagesRead = [...s.khatmah.pagesRead, page].sort((a, b) => a - b)
          const startedAt = s.khatmah.startedAt ?? Date.now()
          // The last page of the mushaf read: the khatmah goes into the record.
          const done = pagesRead.length >= 604
            ? [...(s.khatmah.done ?? []), { startedAt, finishedAt: Date.now() }]
            : s.khatmah.done
          return {
            khatmah: {
              ...s.khatmah,
              startedAt,
              pagesRead,
              done,
              history: { ...s.khatmah.history, [key]: (s.khatmah.history[key] ?? 0) + 1 },
              today: { day: key, pages: [...todays, page] },
            },
          }
        }),
      setDailyPages: (n) =>
        set((s) => ({
          khatmah: { ...s.khatmah, dailyPages: Math.max(1, Math.min(60, Math.round(n))) },
        })),

      setWirdUnit: (unit) =>
        set((s) => ({
          khatmah: { ...s.khatmah, wirdUnit: unit, dailyPages: UNIT_PAGES[unit] },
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
          khatmah: { ...EMPTY_KHATMAH, dailyPages: s.khatmah.dailyPages, wirdUnit: s.khatmah.wirdUnit, history: s.khatmah.history, done: s.khatmah.done },
        })),

      reminder: { enabled: false, hour: 20, minute: 0 },
      setReminder: (reminder) => set({ reminder }),

      wirdPlan: null,
      wirdNext: null,
      ensureWirdPlan: () => {
        const st = get()
        const day = todayKey()
        const pages = Math.max(1, st.khatmah.dailyPages)
        const unit = st.khatmah.wirdUnit
        const cur = st.wirdPlan
        if (cur && cur.day === day && cur.pages === pages && cur.unit === unit) return cur
        const from = cur && cur.day === day ? cur.from : (st.wirdNext ?? firstWirdStart(st))
        const plan = { ...(unit ? planByUnit(from, unit, day) : planFrom(from, pages, day)), pages, unit }
        set({ wirdPlan: plan })
        return plan
      },
      noteWirdMark: (pos) => {
        const plan = get().ensureWirdPlan()
        if (!sameOrAfter(pos, plan.from)) return null
        set({ wirdNext: after(pos) })
        return sameOrAfter(pos, plan.to) ? 'done' : 'progress'
      },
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
