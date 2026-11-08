import { useEffect, useRef, useState } from 'react'
import { getAyatReaders, getAyatTiming, type ApiAyatTiming } from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'

/**
 * Per-ayah start/end times for the surah the player is on, or an empty list
 * when nothing is playing, the track is a different surah, or the reciter has
 * no timing data published.
 */
export function useSurahTimings(surahId: number) {
  const { current } = usePlayer()
  const [timings, setTimings] = useState<ApiAyatTiming[]>([])
  const loadedRef = useRef<{ surahId: number; readId: number } | null>(null)

  const isThisSurah = current?.category === 'quran' && current?.order === surahId

  useEffect(() => {
    if (!isThisSurah) {
      setTimings([])
      return
    }

    /*
     * The player slug carries both: "r{id}-m{moshafId}-s{surahId}".
     *
     * The timings are keyed by recording, not by reciter — every published
     * read id is a moshaf id. A reciter with several recordings has several,
     * and they are not interchangeable: Al-Husary measured and Al-Husary in
     * mujawwad are one voice at very different tempos, so the wrong set puts
     * every verse boundary in the wrong place.
     *
     * The reciter id stays as a fallback, since for most reciters their id
     * and their only moshaf id are the same number.
     */
    const match = current?.slug?.match(/^r(\d+)-m(\d+)-s\d+$/)
    if (!match) return
    const reciterId = Number(match[1])
    const moshafId = Number(match[2])

    ;(async () => {
      try {
        const readers = await getAyatReaders()
        const reader =
          readers.find((r) => Number(r.id) === moshafId)
          ?? readers.find((r) => Number(r.id) === reciterId)
        if (!reader?.id) return

        const readId = Number(reader.id)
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
        // No timing published for this reciter — the reader just won't follow.
      }
    })()
  }, [isThisSurah, current?.slug, surahId])

  return { timings, isThisSurah }
}

/** Which ayah is being recited right now, or null. */
export function useAyatTiming(surahId: number): number | null {
  const { currentTime } = usePlayer()
  const { timings, isThisSurah } = useSurahTimings(surahId)
  const [activeAyah, setActiveAyah] = useState<number | null>(null)

  useEffect(() => {
    if (!isThisSurah || timings.length === 0) {
      setActiveAyah(null)
      return
    }

    const ms = currentTime * 1000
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

/**
 * A verse being drilled, and how far through the drill it is.
 *
 * `scope` is what separates the three ways this gets used.
 *
 * `one` is a verse picked out of the page: it plays the requested number of
 * times and then stops, because the reader asked for that verse and nothing
 * after it.
 *
 * `every` is the whole surah with each verse repeated as it goes; the count
 * carries on to the next verse instead of ending with this one.
 *
 * `teach` plays a verse, then leaves a silence as long as the verse was
 * before going on to the next, which is the room the reader says it back
 * in. Nothing is repeated and nothing is counted — the silence is the
 * whole of it.
 */
export interface AyahLoop {
  scope: 'one' | 'every' | 'teach'
  /** How many times each verse is played in full. */
  times: number
  /** The verse being repeated right now. */
  ayahNum: number
  /** Repeats still owed on that verse, counting down to zero. */
  remaining: number
}

/**
 * Carries out a repeat: on reaching the end of a verse it seeks back to the
 * start until the count is spent, then either stops or moves on.
 *
 * Needs timing data, so it is inert for reciters that publish none.
 */
export function useAyahLoop(
  surahId: number,
  loop: AyahLoop | null,
  /** Replaces the loop as the drill advances; null ends it. */
  onChange: (next: AyahLoop | null) => void,
  /** Called when a `one` drill has played its last run. */
  onFinish?: () => void
) {
  const { currentTime, seekTo, playing, toggle, rate } = usePlayer()
  const { timings, isThisSurah } = useSurahTimings(surahId)
  // Seeking does not take effect instantly, so without this the same crossing
  // would be detected again on the next tick and burn every repeat at once.
  const seekingRef = useRef(false)
  // The player keeps reporting a time after the ayah ends, so without this the
  // stop below would fire on every tick instead of once.
  const finishedRef = useRef(false)
  useEffect(() => { finishedRef.current = false }, [loop?.ayahNum, loop?.remaining])

  // The verse already waited on, so hovering at the boundary cannot pause
  // twice on the same one.
  const waitedAtRef = useRef<number | null>(null)
  // The silence in progress, so it can be called off if the mode ends.
  const gapRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Read inside the timer, where the rendered value would be stale.
  const playingRef = useRef(playing)
  useEffect(() => { playingRef.current = playing }, [playing])

  // A silence outlives the render that started it, so ending the mode or
  // leaving the screen has to call it off by hand.
  useEffect(() => () => {
    if (gapRef.current) clearTimeout(gapRef.current)
    gapRef.current = null
  }, [])

  useEffect(() => {
    if (loop?.scope === 'teach') return
    if (gapRef.current) clearTimeout(gapRef.current)
    gapRef.current = null
    waitedAtRef.current = null
  }, [loop?.scope])

  /**
   * Reading along: each verse is played, then left hanging.
   *
   * The verse to stop after is held in `loop.ayahNum` rather than read off
   * the playhead each time. Derived from the playhead it was a race: the
   * position report that lands on the boundary says "we are on the next
   * verse now", which cancels the pause being waited for and arms one for
   * the verse after — so the stop is simply missed. Named outright, a
   * report arriving late finds the end already passed and stops there and
   * then.
   */
  useEffect(() => {
    if (loop?.scope !== 'teach' || !isThisSurah || timings.length === 0) return

    const cur = timings.find((x) => Number(x.ayah ?? 0) === loop.ayahNum)
    if (!cur) return

    const start = Number(cur.start_time ?? 0) / 1000
    const end = Number(cur.end_time ?? 0) / 1000
    if (!(end > start)) return
    if (!playing) return

    // Playing again after the wait: take up whichever verse it has reached.
    if (waitedAtRef.current === loop.ayahNum) {
      const ms = currentTime * 1000
      const under = timings.find((x) => {
        const a = Number(x.start_time ?? 0)
        const b = Number(x.end_time ?? 0)
        return b > a && ms >= a && ms < b
      })
      const num = under ? Number(under.ayah ?? 0) : null
      if (num != null && num !== loop.ayahNum) {
        waitedAtRef.current = null
        onChange({ ...loop, ayahNum: num })
      }
      return
    }

    /**
     * Stops at the end of the verse and starts again a verse-length later.
     *
     * The silence is measured from the verse just read rather than being a
     * fixed number, so a long verse is given long enough to say back and a
     * short one is not left hanging.
     */
    const wait = () => {
      waitedAtRef.current = loop.ayahNum
      toggle()

      const gap = ((end - start) * 1000) / (rate || 1)
      if (gapRef.current) clearTimeout(gapRef.current)
      gapRef.current = setTimeout(() => {
        gapRef.current = null
        // Someone may have pressed play during the silence; toggling then
        // would stop the recitation instead of carrying it on.
        if (!playingRef.current) toggle()
      }, gap)
    }

    const msLeft = ((end - currentTime) * 1000) / (rate || 1)
    if (msLeft <= 0) {
      wait()
      return
    }

    const timer = setTimeout(wait, msLeft)
    return () => clearTimeout(timer)
  }, [loop, currentTime, timings, isThisSurah, playing, toggle, rate, onChange])

  useEffect(() => {
    if (!loop || !isThisSurah || timings.length === 0) return
    if (loop.scope === 'teach') return

    const cur = timings.find((x) => Number(x.ayah ?? 0) === loop.ayahNum)
    if (!cur) return

    const start = Number(cur.start_time ?? 0) / 1000
    const end = Number(cur.end_time ?? 0) / 1000
    if (!(end > start)) return

    if (seekingRef.current) {
      // Cleared once playback is back inside the verse being drilled.
      if (currentTime >= start && currentTime < end) seekingRef.current = false
      return
    }

    if (!playing) return

    /** Hands the count to whichever verse the reciter has moved on to. */
    const advance = () => {
      const ms = currentTime * 1000
      const under = timings.find((x) => {
        const a = Number(x.start_time ?? 0)
        const b = Number(x.end_time ?? 0)
        return b > a && ms >= a && ms < b
      })
      const num = under ? Number(under.ayah ?? 0) : null
      if (num != null && num !== loop.ayahNum) {
        onChange({ ...loop, ayahNum: num, remaining: Math.max(0, loop.times - 1) })
      }
    }

    /**
     * Reaching the end of a verse is settled before moving off it.
     *
     * The other way round, the tick that lands on the boundary reads as
     * "we are on the next verse now" and hands the count over before the
     * repeat is taken — which left `every` playing each verse exactly once,
     * whatever count was asked for.
     */
    const reachedEnd = () => {
      if (loop.remaining > 0) {
        seekingRef.current = true
        seekTo(start)
        onChange({ ...loop, remaining: loop.remaining - 1 })
        return
      }

      if (loop.scope === 'one') {
        if (finishedRef.current) return
        finishedRef.current = true
        toggle()
        // Left on the verse that was asked for rather than a moment into
        // the next one, so pressing play again repeats it.
        seekTo(start)
        onFinish?.()
        return
      }

      // `every`: the recitation runs on, and the next verse takes the count.
      advance()
    }

    if (currentTime >= end) {
      reachedEnd()
      return
    }

    /**
     * The end is scheduled, not waited for.
     *
     * Watching the clock can only notice it on the next report, half a second
     * away — long enough to hear the start of the verse after. The player
     * says where it is and how fast it is going, which is enough to act at
     * the right moment. Every report reschedules, so a seek or a rate change
     * is taken into account rather than drifted through.
     */
    const msLeft = ((end - currentTime) * 1000) / (rate || 1)
    const timer = setTimeout(reachedEnd, msLeft)
    return () => clearTimeout(timer)
  }, [
    currentTime, timings, isThisSurah, loop,
    seekTo, onChange, onFinish, playing, toggle, rate,
  ])
}