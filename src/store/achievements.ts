import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { MONTHLY_CAP_POUNDS } from '@/achievements/config'
import { fmt, type CategoryId } from '@/achievements/tracks'

/**
 * The medals won, and the ones given up for charity.
 *
 * A donation counts once its proof is sent; one left unsent is undone and
 * its medals come back.
 *
 * A medal is kept under the id of its track and step — «dhikr-istighfar#2» —
 * so the same medal can never be written twice, however often the app opens.
 * What it was worth is written with it when it is won: a later change to the
 * points does not reach back into medals already in the reader's hand.
 */

export interface Award {
  id: string
  track: string
  step: number
  name: string
  cat: CategoryId
  points: number
  /** Its value to charity, in pounds; 0 for the medals that have none. */
  pounds: number
  /** When it was won, epoch ms. */
  at: number
  /** The donation it was given up in, once it is. */
  donation?: string
}

/** One medal as it was when it was given up: kept even if the medal itself is ever renamed. */
export interface DonationItem { id: string; name: string; cat: CategoryId; step: number; track: string; points: number; pounds: number }

export interface Donation {
  /** «W-AB12-261205-7Q3K»: the phone, the day, and a mark of its own. */
  id: string
  at: number
  items: DonationItem[]
  points: number
  pounds: number
  device: string
  /** Once its proof has been sent: how, and when. */
  sent?: { via: 'whatsapp' | 'email' | 'share'; at: number }
}

interface AchievementsState {
  awards: Record<string, Award>
  donations: Donation[]
  /** This phone's own mark, written on every proof. */
  deviceId: string
  /** False until the first count: what was already done then is written quietly, not announced. */
  seeded: boolean
  /** Medals won since they were last shown, newest last. */
  fresh: string[]
  grant: (list: Award[]) => void
  /** Gives the chosen medals up. Null when nothing could be: already given, no value, or past the month's limit. */
  donate: (ids: string[]) => { donation: Donation } | { error: string }
  markSent: (id: string, via: 'whatsapp' | 'email' | 'share') => void
  /** A donation whose proof was never sent is undone: its medals come back. */
  cancelUnsent: (id?: string) => void
  dropFresh: (id: string) => void
}

const rand = (n: number) => Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')

function monthKey(t: number) {
  const d = new Date(t)
  return `${d.getFullYear()}-${d.getMonth()}`
}

/** Pounds already given up this calendar month. */
export function poundsThisMonth(donations: Donation[], now = Date.now()): number {
  const m = monthKey(now)
  return donations.filter((d) => monthKey(d.at) === m).reduce((a, d) => a + d.pounds, 0)
}

export const useAchievements = create<AchievementsState>()(
  persist(
    (set, get) => ({
      awards: {},
      donations: [],
      deviceId: rand(8),
      seeded: false,
      fresh: [],

      grant: (list) => {
        const s = get()
        const awards = { ...s.awards }
        const added: string[] = []
        for (const a of list) {
          if (awards[a.id]) continue
          awards[a.id] = a
          added.push(a.id)
        }
        if (!added.length && s.seeded) return
        set({
          awards,
          seeded: true,
          // The first count writes the past without a fanfare for each of it.
          fresh: s.seeded ? [...s.fresh, ...added].slice(0, 30) : s.fresh,
        })
      },

      donate: (ids) => {
        const s = get()
        const chosen = [...new Set(ids)].map((id) => s.awards[id]).filter((a): a is Award => !!a && !a.donation && a.pounds > 0)
        if (!chosen.length) return { error: 'مفيش أوسمة متاحة في اللي اخترته' }
        const pounds = chosen.reduce((a, x) => a + x.pounds, 0)
        const left = MONTHLY_CAP_POUNDS - poundsThisMonth(s.donations)
        if (pounds > left + 1e-9) {
          return { error: `الحد الشهري ${fmt(MONTHLY_CAP_POUNDS)} جنيه، وباقيلك الشهر ده ${fmt(Math.max(0, left))} جنيه` }
        }
        const now = Date.now()
        const d = new Date(now)
        const day = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
        const donation: Donation = {
          id: `W-${s.deviceId.slice(0, 4)}-${day}-${rand(4)}`,
          at: now,
          items: chosen.map((a) => ({ id: a.id, name: a.name, cat: a.cat, step: a.step, track: a.track, points: a.points, pounds: a.pounds })),
          points: chosen.reduce((a, x) => a + x.points, 0),
          pounds,
          device: s.deviceId,
        }
        const awards = { ...s.awards }
        for (const a of chosen) awards[a.id] = { ...a, donation: donation.id }
        set({ awards, donations: [donation, ...s.donations] })
        return { donation }
      },

      markSent: (id, via) => set((s) => ({
        donations: s.donations.map((d) => (d.id === id && !d.sent ? { ...d, sent: { via, at: Date.now() } } : d)),
      })),

      cancelUnsent: (id) => set((s) => {
        const gone = s.donations.filter((d) => !d.sent && (id == null || d.id === id))
        if (!gone.length) return s
        const ids = new Set(gone.map((d) => d.id))
        const awards = { ...s.awards }
        for (const a of Object.values(awards)) {
          if (a.donation && ids.has(a.donation)) { const { donation: _, ...back } = a; awards[a.id] = back }
        }
        return { awards, donations: s.donations.filter((d) => !ids.has(d.id)) }
      }),

      dropFresh: (id) => set((s) => ({ fresh: s.fresh.filter((x) => x !== id) })),
    }),
    {
      name: 'wird-achievements',
      storage: createJSONStorage(() => AsyncStorage),
      version: 2,
      // The single-level medals of the games are gone, worth less than a pound each: those kept go, those given stay.
      migrate: (old, version) => {
        const s = (old ?? {}) as Partial<AchievementsState>
        if (version < 2 && s.awards) {
          s.awards = Object.fromEntries(Object.entries(s.awards).filter(([, a]) => !a.track.startsWith('level-') || a.donation))
        }
        return s as AchievementsState
      },
      partialize: (s) => ({ awards: s.awards, donations: s.donations, deviceId: s.deviceId, seeded: s.seeded, fresh: s.fresh }),
    },
  ),
)

// ── what the pages count ─────────────────────────────────────────────────

export interface Totals {
  medals: number
  bronze: number
  silver: number
  gold: number
  elite: number
  /** Every point ever won. */
  lifetime: number
  /** The points of the medals still kept. */
  balance: number
  /** What the medals still kept could give, in pounds. */
  available: number
  donatedMedals: number
  /** Given up, and the proof sent. */
  sentPounds: number
  /** Given up, the proof not sent yet. */
  pendingPounds: number
}

export function totalsOf(awards: Record<string, Award>, donations: Donation[]): Totals {
  const t: Totals = { medals: 0, bronze: 0, silver: 0, gold: 0, elite: 0, lifetime: 0, balance: 0, available: 0, donatedMedals: 0, sentPounds: 0, pendingPounds: 0 }
  for (const a of Object.values(awards)) {
    t.medals++
    const metal = Math.min(3, a.step)
    if (metal === 0) t.bronze++
    else if (metal === 1) t.silver++
    else if (metal === 2) t.gold++
    else t.elite++
    t.lifetime += a.points
    if (a.donation) t.donatedMedals++
    else { t.balance += a.points; t.available += a.pounds }
  }
  for (const d of donations) {
    if (d.sent) t.sentPounds += d.pounds
    else t.pendingPounds += d.pounds
  }
  return t
}
