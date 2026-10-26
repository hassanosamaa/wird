import { useEffect, useState, useRef } from 'react'
import { getAyatReaders, getAyatSuwar, getAyatTiming, type ApiAyatTiming } from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'

// ─────────────────────────────────────────────────────────────────────────────
// Returns the current ayah number (in surah) that is being recited,
// based on the player's currentTime and ayat timing data.
// Returns null if no timing data available or player is not playing this surah.
// ─────────────────────────────────────────────────────────────────────────────

export function useAyatTiming(surahId: number): number | null {
  const { current, currentTime, playing } = usePlayer()
  const [timings, setTimings] = useState<ApiAyatTiming[]>([])
  const [activeAyah, setActiveAyah] = useState<number | null>(null)
  const loadedRef = useRef<{ surahId: number; readId: number } | null>(null)

  // Detect if the current playing track is for this surah
  const isThisSurah = current?.category === 'quran' && current?.order === surahId

  // Try to load ayat timing for this surah if a matching reader exists
  useEffect(() => {
    if (!isThisSurah) {
      setTimings([])
      setActiveAyah(null)
      return
    }

    // Extract reciter ID from the player slug: "r{id}-m{moshafId}-s{surahId}"
    const match = current?.slug?.match(/^r(\d+)-m\d+-s\d+$/)
    if (!match) return

    const reciterId = Number(match[1])

    ;(async () => {
      try {
        // Find a timing reader whose ID matches the reciter
        const readers = await getAyatReaders()
        const reader = readers.find((r) => Number(r.id) === reciterId)
        if (!reader || !reader.id) return

        const readId = Number(reader.id)

        // Avoid reloading if we already have timing for this combo
        if (
          loadedRef.current?.surahId === surahId &&
          loadedRef.current?.readId === readId
        ) return

        const data = await getAyatTiming(surahId, readId)
        if (data.length > 0) {
          setTimings(data)
          loadedRef.current = { surahId, readId }
        }
      } catch {
        // Timing data not available for this reciter — silent fail
      }
    })()
  }, [isThisSurah, current?.slug, surahId])

  // Update active ayah based on currentTime
  useEffect(() => {
    if (!isThisSurah || timings.length === 0) {
      setActiveAyah(null)
      return
    }

    const ms = currentTime * 1000 // convert seconds to ms
    let found: number | null = null

    for (const t of timings) {
      const start = Number(t.start_time ?? 0)
      const end = Number(t.end_time ?? 0)
      if (ms >= start && ms < end) {
        found = Number(t.ayah ?? 0)
        break
      }
    }

    setActiveAyah(found)
  }, [currentTime, timings, isThisSurah])

  return activeAyah
}
