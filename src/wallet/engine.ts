import { usePoints } from '@/store/points'
import { useGames } from '@/store/games'
import { useTasbih } from '@/store/tasbih'
import { useQuranStore } from '@/store/quran'
import { useAchievements } from '@/store/achievements'
import { useWallet, type Reward } from '@/store/wallet'
import { GATES, TIER_SIZE } from '@/games/road'
import { computeWallet, type WalletOutcome } from './rules'

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** What the rules see, read from the stores as they stand. */
export function readWallet(): WalletOutcome {
  const names: Record<string, string> = {}
  for (const a of useTasbih.getState().adhkar) names[a.id] = a.text
  return computeWallet({
    ledger: usePoints.getState().ledger,
    path: useGames.getState().path ?? {},
    gates: GATES,
    tierSize: TIER_SIZE,
    dhikrNames: names,
    dailyPages: useQuranStore.getState().khatmah.dailyPages,
    cursors: useWallet.getState().cursors,
    today: today(),
  })
}

/**
 * Writes what has been earned into the wallet. Safe to call as often as
 * liked: each reward has its own key and is written once.
 *
 * The first time, the medals already won before the wallet existed come in
 * too, one entry each, at their points.
 */
export function evaluateWallet() {
  const w = useWallet.getState()
  const persisted = useWallet as unknown as { persist?: { hasHydrated: () => boolean } }
  if (!(persisted.persist?.hasHydrated() ?? true)) return
  const out = readWallet()
  const extra: Reward[] = []
  if (!w.seeded) {
    for (const a of Object.values(useAchievements.getState().awards)) {
      if (a.donation || a.points <= 0) continue
      extra.push({ key: `medal:${a.id}`, points: a.points, reason: a.name, cat: 'medals' })
    }
  }
  useWallet.getState().earn([...extra, ...out.rewards], out.cursors)
}
