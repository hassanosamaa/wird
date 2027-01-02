import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { PrayerDay } from '@/api'
import { minutesOfClock } from '@/prayers'
import { useDaily } from '@/store/daily'
import { SUNAN, sunnahById } from '@/sunan'
import {
  chooseSunnah, isEveryday, parseHijri, seasonsOf, slotState, USUAL_TIMES, type DayTimes, type Hijri,
} from '@/sunnahDay'

export function dayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

interface DayPick {
  day: string
  id: number
  /** Said the day before: tomorrow is the day itself. */
  eve?: boolean
  /** Chosen knowing the hijri date. */
  dated: boolean
}

interface SunanState {
  /** How many days each sunnah was done on: what its plant grows by. */
  counts: Record<number, number>
  /** Which time through the hundred this is, from 1. */
  round: number
  /** `counts` as this round began: a sunnah is done in the round once it is past its own. */
  base: Record<number, number>
  /** How many days each was put forward, so an unanswered one moves on. */
  shown: Record<number, number>
  /** What was done today. */
  today: { day: string; ids: number[] }
  pick: DayPick | null
  /** Put off today because they were out of reach: others take their place until tomorrow. */
  skipped: { day: string; ids: number[] }
  /** The everyday sunnah that stays until it is done, and its count when it was put forward. */
  held: { id: number; count: number } | null
  /** The reminder last asked for, to say it on the card. */
  remind: { id: number; at: number } | null
  /** The word on the eve of Arafah and Ashura. */
  eves: boolean
  /** Does it, or takes it back, for today. */
  toggle: (id: number) => void
  /** All done: through the hundred again. The garden keeps what it grew. */
  restart: () => void
  setRemind: (r: { id: number; at: number } | null) => void
  setEves: (on: boolean) => void
  /** Not within reach now: another is put forward, and this one comes round again later. */
  skip: (id: number, now: Date, times: DayTimes, hijri: Hijri | null) => void
  settle: (now: Date, times: DayTimes, hijri: Hijri | null) => void
}

/** The wird's own row, where the reader has it: ticked while anything is done today. */
function keepWird(any: boolean) {
  const daily = useDaily.getState()
  if (!daily.tasks.some((t) => t.id === 'sunnah')) return
  if (((daily.todayProgress().sunnah ?? 0) > 0) !== any) daily.toggle('sunnah')
}

type Tally = { counts: Record<number, number>; base: Record<number, number> }

const everyday = (id: number) => {
  const s = sunnahById(id)
  return !!s && isEveryday(s.meta)
}

/** The everyday sunnah still waiting to be done, if any. */
function waiting(s: Pick<SunanState, 'held' | 'counts' | 'pick' | 'today'>): SunanState['held'] {
  // Told by the count, so taking the tick back makes it wait again.
  if (s.held) return (s.counts[s.held.id] ?? 0) > s.held.count ? null : s.held
  // Put forward before `held` was kept.
  const p = s.pick
  if (!p || !everyday(p.id) || (s.today.day === p.day && s.today.ids.includes(p.id))) return null
  return { id: p.id, count: s.counts[p.id] ?? 0 }
}

/** How many days a sunnah was done on in this round. */
const inRound = (s: Tally, id: number) => Math.max(0, (s.counts[id] ?? 0) - (s.base[id] ?? 0))

export const useSunan = create<SunanState>()(
  persist(
    (set, get) => ({
      counts: {},
      round: 1,
      base: {},
      shown: {},
      today: { day: '', ids: [] },
      pick: null,
      skipped: { day: '', ids: [] },
      held: null,
      remind: null,
      eves: true,

      toggle: (id) => {
        const day = dayKey()
        const ids = get().today.day === day ? get().today.ids : []
        const on = !ids.includes(id)
        const next = on ? [...ids, id] : ids.filter((x) => x !== id)
        set((s) => {
          const count = Math.max(0, (s.counts[id] ?? 0) + (on ? 1 : -1))
          return {
            today: { day, ids: next },
            counts: { ...s.counts, [id]: count },
            // Done before the round began and taken back after: done again, it counts.
            base: (s.base[id] ?? 0) > count ? { ...s.base, [id]: count } : s.base,
          }
        })
        keepWird(next.length > 0)
      },

      restart: () => {
        if (doneInRound(get()) < SUNAN.length) return
        // `shown` too: every one gets its turn again, in the first order.
        set((s) => ({ round: s.round + 1, base: { ...s.counts }, shown: {} }))
      },

      setRemind: (remind) => set({ remind }),
      setEves: (eves) => set({ eves }),

      skip: (id, now, times, hijri) => {
        const s = get()
        const day = dayKey(now)
        const held = waiting(s)
        set({
          skipped: { day, ids: [...(s.skipped.day === day ? s.skipped.ids : []), id] },
          // Passing over a season's own leaves the everyday one waiting behind it.
          held: held?.id === id ? null : held,
          pick: null,
        })
        get().settle(now, times, hijri)
      },

      settle: (now, times, hijri) => {
        const s = get()
        const day = dayKey(now)
        const minute = now.getHours() * 60 + now.getMinutes()
        const kept = s.pick?.day === day ? s.pick : null
        const held = waiting(s)
        if (kept) {
          if (s.today.day === day && s.today.ids.includes(kept.id)) return
          const slot = sunnahById(kept.id)?.meta.slot ?? 'any'
          // The one waiting stays even past its hour: it is there again tomorrow.
          const over = !kept.eve && kept.id !== held?.id && slotState(slot, times, minute).state === 'over'
          // The hijri date came late, and today turns out to have a sunnah of its own.
          const late = !kept.dated && hijri != null
          if (late && !over && !seasonsOf(hijri, now.getDay()).length) {
            set({ pick: { ...kept, dated: true }, held })
            return
          }
          if (!late && !over) return
        }
        const skipped = s.skipped.day === day ? s.skipped.ids : []
        const choice = chooseSunnah(SUNAN.filter((x) => !skipped.includes(x.n)), {
          minute, weekday: now.getDay(), times, hijri,
          counts: Object.fromEntries(SUNAN.map((x) => [x.n, inRound(s, x.n)])), shown: s.shown,
          held: held?.id,
        })
        if (!choice) return
        set({
          pick: { day, ...choice, dated: hijri != null },
          held: held ?? (everyday(choice.id) ? { id: choice.id, count: s.counts[choice.id] ?? 0 } : null),
          shown: choice.id === kept?.id ? s.shown : { ...s.shown, [choice.id]: (s.shown[choice.id] ?? 0) + 1 },
        })
      },
    }),
    { name: 'wird-sunan', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

export const useDoneToday = (id: number) =>
  useSunan((s) => s.today.day === dayKey() && s.today.ids.includes(id))

/** Whether it is only tomorrow's, so there is nothing to have done yet. */
export const useIsEve = (id: number) =>
  useSunan((s) => s.pick?.id === id && s.pick.day === dayKey() && !!s.pick.eve)

/** How many of the hundred have been done at least once. */
export const useGrown = () => useSunan((s) => Object.values(s.counts).filter((n) => n > 0).length)

const doneInRound = (s: Tally) => SUNAN.filter((x) => inRound(s, x.n) > 0).length

/** How many of the hundred have been done in this round. */
export const useRoundDone = () => useSunan(doneInRound)
/** Whether one has been done in this round. */
export const useInRound = (id: number) => useSunan((s) => inRound(s, id) > 0)

/** A plant's growth: 0 bare earth, then 1, 2 and 3 as it is done again. */
export const stageOf = (count: number | undefined): 0 | 1 | 2 | 3 =>
  !count ? 0 : count < 3 ? 1 : count < 7 ? 2 : 3

export function timesOf(day: PrayerDay | null): DayTimes {
  const t = day?.timings
  return {
    fajr: minutesOfClock(t?.Fajr) ?? USUAL_TIMES.fajr,
    sunrise: minutesOfClock(t?.Sunrise) ?? USUAL_TIMES.sunrise,
    dhuhr: minutesOfClock(t?.Dhuhr) ?? USUAL_TIMES.dhuhr,
    asr: minutesOfClock(t?.Asr) ?? USUAL_TIMES.asr,
    maghrib: minutesOfClock(t?.Maghrib) ?? USUAL_TIMES.maghrib,
    isha: minutesOfClock(t?.Isha) ?? USUAL_TIMES.isha,
  }
}

/** Today's sunnah, kept right as the hours pass; null for the moment before it is known. */
export function useTodaySunnah(day: PrayerDay | null) {
  const pick = useSunan((s) => s.pick)
  const [now, setNow] = useState(() => new Date())
  const [hydrated, setHydrated] = useState(() => useSunan.persist.hasHydrated())
  // Without a connection the usual times serve, after a moment's wait for the real ones.
  const [waited, setWaited] = useState(false)

  useEffect(() => useSunan.persist.onFinishHydration(() => setHydrated(true)), [])
  useEffect(() => {
    const wait = setTimeout(() => setWaited(true), 3000)
    const tick = setInterval(() => setNow(new Date()), 60_000)
    const app = AppState.addEventListener('change', (st) => { if (st === 'active') setNow(new Date()) })
    return () => { clearTimeout(wait); clearInterval(tick); app.remove() }
  }, [])

  const times = timesOf(day)
  const ready = hydrated && (day != null || waited)
  useEffect(() => {
    if (ready) useSunan.getState().settle(now, timesOf(day), parseHijri(day?.hijri))
  }, [ready, now, day])

  const sunnah = pick && pick.day === dayKey(now) ? sunnahById(pick.id) : undefined
  if (!sunnah) return null
  return {
    sunnah, eve: !!pick?.eve, times, minute: now.getHours() * 60 + now.getMinutes(),
    skip: () => useSunan.getState().skip(sunnah.n, new Date(), times, parseHijri(day?.hijri)),
  }
}
