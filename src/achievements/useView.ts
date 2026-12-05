import { useMemo } from 'react'
import { usePoints } from '@/store/points'
import { useGames } from '@/store/games'
import { useAchievements, totalsOf, type Award } from '@/store/achievements'
import { buildCtx, standing } from './engine'
import { TRACKS, type Track } from './tracks'

/** Everything the medal pages read, kept in step with the stores. */
export function useAchievementsView() {
  const ledger = usePoints((s) => s.ledger)
  const bests = usePoints((s) => s.bests)
  const path = useGames((s) => s.path)
  const worlds = useGames((s) => s.medals)
  const awards = useAchievements((s) => s.awards)
  const donations = useAchievements((s) => s.donations)

  return useMemo(() => {
    const totals = totalsOf(awards, donations)
    let lifetime = 0
    for (const a of Object.values(awards)) if (a.cat !== 'points') lifetime += a.points
    const ctx = buildCtx(ledger, bests, lifetime)
    const byTrack: Record<string, Award[]> = {}
    for (const a of Object.values(awards)) (byTrack[a.track] ??= []).push(a)
    for (const list of Object.values(byTrack)) list.sort((a, b) => a.step - b.step)
    const stand = (t: Track) => standing(t, ctx)
    return { awards, donations, totals, ctx, byTrack, stand, tracks: TRACKS }
  }, [ledger, bests, path, worlds, awards, donations])
}
