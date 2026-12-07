import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { POINTS_PER_POUND, type WalletCat } from '@/wallet/config'

/**
 * The wallet: points earned inside Wird and spent inside Wird.
 *
 * A log of entries, each with a key of its own. A reward is written once,
 * under the key of what earned it, and a second write of the same key is
 * ignored, so counting again is always safe. The balance is never stored:
 * it is the log added up.
 */

export interface WalletTx {
  /** What earned or bought it, unique: «dhikr:subhan:3», «fajr:2026-12-07», «buy:book-x». */
  key: string
  kind: 'earn' | 'spend'
  points: number
  /** Said to the reader in the log and the celebration. */
  reason: string
  cat: WalletCat | 'shop'
  at: number
}

export interface Reward { key: string; points: number; reason: string; cat: WalletCat }

interface WalletState {
  /** Newest first. */
  log: WalletTx[]
  /**
   * Per streak, the last day already spent on a reward. A run toward the
   * next one starts after it, so no day is counted in two rewards.
   */
  cursors: Record<string, string>
  /** Item id to when it was bought. Kept for good. */
  owned: Record<string, number>
  /** False until the first count: what was already earned then is written quietly. */
  seeded: boolean
  /** Rewards earned since last shown, oldest first, for the celebration. */
  fresh: string[]
  earn: (list: Reward[], cursors?: Record<string, string>) => void
  buy: (item: { id: string; title: string; price: number }) => { ok: true } | { error: string }
  dropFresh: (key: string) => void
}

export const useWallet = create<WalletState>()(
  persist(
    (set, get) => ({
      log: [],
      cursors: {},
      owned: {},
      seeded: false,
      fresh: [],

      earn: (list, cursors) => {
        const s = get()
        const have = new Set(s.log.map((t) => t.key))
        const now = Date.now()
        const added: WalletTx[] = []
        for (const r of list) {
          if (have.has(r.key) || r.points <= 0) continue
          have.add(r.key)
          added.push({ key: r.key, kind: 'earn', points: r.points, reason: r.reason, cat: r.cat, at: now })
        }
        const moved = cursors && Object.entries(cursors).some(([k, v]) => s.cursors[k] !== v)
        if (!added.length && !moved && s.seeded) return
        set({
          log: [...added.reverse(), ...s.log],
          cursors: moved ? { ...s.cursors, ...cursors } : s.cursors,
          seeded: true,
          // The first count writes the past without a fanfare for each of it.
          fresh: s.seeded ? [...s.fresh, ...added.map((t) => t.key).reverse()].slice(-10) : s.fresh,
        })
      },

      buy: (item) => {
        const s = get()
        if (s.owned[item.id]) return { ok: true }
        const cost = Math.round(item.price * POINTS_PER_POUND)
        if (balanceOf(s.log) < cost) return { error: 'رصيدك مش كفاية للشراء ده' }
        const now = Date.now()
        set({
          log: [{ key: `buy:${item.id}`, kind: 'spend', points: cost, reason: item.title, cat: 'shop', at: now }, ...s.log],
          owned: { ...s.owned, [item.id]: now },
        })
        return { ok: true }
      },

      dropFresh: (key) => set((s) => ({ fresh: s.fresh.filter((k) => k !== key) })),
    }),
    {
      name: 'wird-wallet',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: (s) => ({ log: s.log, cursors: s.cursors, owned: s.owned, seeded: s.seeded, fresh: s.fresh }),
    },
  ),
)

/** Points in hand: everything earned, less everything spent. */
export function balanceOf(log: WalletTx[]): number {
  let n = 0
  for (const t of log) n += t.kind === 'earn' ? t.points : -t.points
  return n
}

export const toPounds = (points: number) => points / POINTS_PER_POUND

export interface WalletTotals {
  balance: number
  earned: number
  spent: number
  byCat: Record<WalletCat, number>
}

export function totalsOfWallet(log: WalletTx[]): WalletTotals {
  const byCat: Record<WalletCat, number> = { adhkar: 0, prayer: 0, quran: 0, fasting: 0, games: 0, medals: 0 }
  let earned = 0
  let spent = 0
  for (const t of log) {
    if (t.kind === 'spend') { spent += t.points; continue }
    earned += t.points
    if (t.cat !== 'shop') byCat[t.cat] += t.points
  }
  return { balance: earned - spent, earned, spent, byCat }
}

/** Whether an item is the reader's: free, or bought. */
export function useOwns(id: string): boolean {
  return useWallet((s) => !!s.owned[id])
}
