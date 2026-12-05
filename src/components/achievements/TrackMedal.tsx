import React from 'react'
import { Medal } from '@/components/Medal'
import { CATEGORIES, eliteLevel, metalOf, trackById, type CategoryId } from '@/achievements/tracks'

/**
 * A medal of a track at one of its steps: the track's own picture on its
 * category's ribbon, struck in the step's metal — bronze, silver, gold, then
 * elite with its level on it. Dim when not won yet.
 */
export function TrackMedal({ track, cat, step, won = true, size = 48 }: {
  track: string
  /** The category, for a medal whose track is no longer in the app. */
  cat?: CategoryId
  step: number
  won?: boolean
  size?: number
}) {
  const t = trackById(track)
  const c = CATEGORIES.find((x) => x.id === (t?.cat ?? cat)) ?? CATEGORIES[0]
  return (
    <Medal
      tier={won ? metalOf(step) : 0}
      elite={won ? eliteLevel(step) : 0}
      glyph={t?.glyph ?? c.glyph}
      ribbon={c.ribbon}
      size={size}
    />
  )
}
