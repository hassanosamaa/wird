import { useCallback, useEffect, useRef, useState } from 'react'
import { createAudioPlayer, type AudioStatus } from 'expo-audio'
import { usePlayer } from '@/contexts/PlayerContext'
import { allowDownload, downloadAllowed } from '@/downloadConsent'
import { canStoreFiles } from '@/services/storage'
import { ayahsIn, ensureAyah, savedAyah, voiceOf } from '@/services/ayahAudio'
import { useAyahAudio } from '@/store/ayahAudio'
import { SURAH_NAMES } from '@/api'
import { artUriFor } from '@/soundArt'

const PLAYBACK_STATUS_UPDATE = 'playbackStatusUpdate'
export const MAX_TIMES = 99

export interface AyahRef {
  surah: number
  ayah: number
}

/**
 * What is being listened to, as the card shows it.
 *
 * One ayah is a session of its own whose range is that ayah alone; the whole
 * surah is the same thing with a wider range. Either way each ayah is said
 * `ayahTimes` times before the next, and the range `rangeTimes` times over.
 */
export interface VoiceSession {
  mode: 'ayah' | 'surah'
  surah: number
  from: number
  to: number
  /** The ayah being heard now. */
  ayah: number
  ayahTimes: number
  /** Which hearing of this ayah, from 1. */
  rep: number
  rangeTimes: number
  /** Which pass over the range, from 1. */
  round: number
  paused: boolean
  loading: boolean
}

type Player = ReturnType<typeof createAudioPlayer>

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The key the reader's one yes to saving ayat as they are heard is kept under. */
const HEARD = 'ayah-voice'

/**
 * Whether these ayat may be played: all on the phone, or the reader agrees —
 * once — that what they listen to is downloaded and kept.
 */
async function mayHear(surah: number, from: number, to: number): Promise<boolean> {
  if (!canStoreFiles() || (await downloadAllowed(HEARD))) return true
  const voice = useAyahAudio.getState().voice
  let here = true
  for (let a = from; here && a <= to; a++) here = !!savedAyah(voice, surah, a)
  return here || allowDownload(HEARD, {
    what: `الآيات اللي تسمعها بصوت ${voiceOf(voice).name}`,
    note: 'كل آية ملف صغير بينزل مرة واحدة ويتحفظ على الموبايل.',
  })
}

const clamp = (n: number) => Math.max(1, Math.min(MAX_TIMES, Math.round(n)))

/**
 * The chosen reciter, ayah by ayah — one ayah, or a whole surah, each repeated as asked.
 *
 * A player of its own rather than the app's main one: an ayah is not a track
 * in a queue, and it should not leave the player bar behind. Whatever the
 * main player was doing is paused first, so two voices never overlap.
 *
 * One player for the whole session, moved from ayah to ayah with `replace`,
 * and shown on the lock screen and in the notification shade. That is what
 * keeps Android playing it with the app in the background or the phone
 * locked: a fresh unregistered player per ayah was stopped the moment the
 * app left the screen.
 *
 * The session lives in a ref, which is what the playback callbacks read; the
 * state beside it is only a copy for the screen to draw.
 */
export function useAyahVoice(onFail?: () => void) {
  const main = usePlayer()
  const playerRef = useRef<Player | null>(null)
  const subRef = useRef<{ remove: () => void } | null>(null)
  const sessionRef = useRef<VoiceSession | null>(null)
  /** Bumped on every new ayah or stop, so a late callback knows it is stale. */
  const runRef = useRef(0)
  const failRef = useRef(onFail)
  failRef.current = onFail
  const [session, setSession] = useState<VoiceSession | null>(null)
  /** Read by the player's listener, so it always reaches the latest step. */
  const advanceRef = useRef<(run: number) => void>(() => {})

  const publish = useCallback(() => {
    const cur = sessionRef.current
    setSession(cur ? { ...cur } : null)
  }, [])

  /** The run the player's current ayah belongs to — read by its one listener. */
  const playingRunRef = useRef(0)
  /** `didJustFinish` stays true over several updates; one end per hearing. */
  const armedRef = useRef(true)

  const release = useCallback(() => {
    subRef.current?.remove()
    subRef.current = null
    const player = playerRef.current
    playerRef.current = null
    if (player) {
      try { player.clearLockScreenControls() } catch { /* nothing shown */ }
      try { player.pause() } catch { /* already released */ }
      try { player.remove() } catch { /* already released */ }
    }
  }, [])

  /** What the lock screen and the shade say: the surah, the ayah, the reciter. */
  const metadataFor = (cur: VoiceSession) => ({
    title: `سورة ${SURAH_NAMES[cur.surah] ?? ''} · الآية ${toArabicNum(cur.ayah)}`,
    artist: voiceOf(useAyahAudio.getState().voice).name,
    albumTitle: 'القرآن الكريم',
  })

  /** The session's one player, made on first use and registered for the background. */
  const ensurePlayer = useCallback((uri: string, cur: VoiceSession): Player => {
    const existing = playerRef.current
    if (existing) {
      existing.replace({ uri })
      artUriFor(`ayah-s${cur.surah}`).then((artworkUrl) => {
        if (playerRef.current !== existing) return
        try { existing.updateLockScreenMetadata({ ...metadataFor(cur), artworkUrl }) } catch { /* older runtime */ }
      })
      return existing
    }
    const player = createAudioPlayer({ uri })
    playerRef.current = player
    subRef.current = player.addListener(PLAYBACK_STATUS_UPDATE, (status: AudioStatus) => {
      if (playingRunRef.current !== runRef.current) return
      if (status.playing) armedRef.current = true
      if (!status.didJustFinish || !armedRef.current) return
      armedRef.current = false
      advanceRef.current(runRef.current)
    })
    try {
      player.setActiveForLockScreen(true, metadataFor(cur), {
        showSeekForward: false,
        showSeekBackward: false,
        showNextTrack: false,
        showPreviousTrack: false,
      })
    } catch { /* older runtime without the controls; playback is unaffected */ }
    // One of the listening card's pictures behind it, as the player bar has.
    artUriFor(`ayah-s${cur.surah}`).then((artworkUrl) => {
      if (!artworkUrl || playerRef.current !== player) return
      try { player.updateLockScreenMetadata({ ...metadataFor(cur), artworkUrl }) } catch { /* released */ }
    })
    return player
  }, [])

  const stop = useCallback(() => {
    runRef.current++
    release()
    sessionRef.current = null
    publish()
  }, [release, publish])

  useEffect(() => stop, [stop])

  /** Loads `ayah` into a fresh player and starts it, unless paused meanwhile. */
  const startAyah = useCallback(async (ayah: number): Promise<boolean> => {
    const cur = sessionRef.current
    if (!cur) return false
    runRef.current++
    const run = runRef.current
    // Quiet the ayah that was playing, but keep the player: it is what holds
    // the background session open between ayahs.
    try { playerRef.current?.pause() } catch { /* released */ }
    cur.ayah = ayah
    cur.rep = 1
    cur.loading = true
    publish()

    // The whole range on its first ayah, so the question never comes up midway.
    const agreed = await mayHear(cur.surah, ayah, ayah === cur.from ? cur.to : ayah)
    if (run !== runRef.current || sessionRef.current !== cur) return true
    if (!agreed) {
      stop()
      return false
    }

    let uri: string
    try {
      // Whichever reciter is chosen now — switching mid-surah carries on in the new voice.
      uri = await ensureAyah(useAyahAudio.getState().voice, cur.surah, ayah)
    } catch {
      if (run === runRef.current) {
        stop()
        failRef.current?.()
      }
      return false
    }
    // Something else was asked for while this one was fetching.
    if (run !== runRef.current || sessionRef.current !== cur) return true

    try {
      const player = ensurePlayer(uri, cur)
      playingRunRef.current = run
      // Armed only once this ayah is actually heard, so a leftover "finished"
      // from the one replaced cannot skip ahead.
      armedRef.current = false
      cur.loading = false
      if (!cur.paused) player.play()
      publish()

      // The next one fetched while this one is heard, so there is no gap.
      const next = ayah < cur.to ? ayah + 1 : cur.from
      if (next !== ayah) {
        void downloadAllowed(HEARD)
          .then((ok) => (ok ? ensureAyah(useAyahAudio.getState().voice, cur.surah, next) : null))
          .catch(() => {})
      }
      return true
    } catch {
      stop()
      failRef.current?.()
      return false
    }
  }, [publish, stop, ensurePlayer])

  /** Called when a hearing ends: again, the next ayah, the range again, or done. */
  const advance = useCallback(async (run: number) => {
    const cur = sessionRef.current
    if (!cur || run !== runRef.current) return
    const player = playerRef.current
    if (cur.rep < cur.ayahTimes && player) {
      cur.rep += 1
      publish()
      try {
        await player.seekTo(0)
        if (run === runRef.current && !cur.paused) player.play()
      } catch {
        stop()
      }
      return
    }
    if (cur.ayah < cur.to) {
      await startAyah(cur.ayah + 1)
      return
    }
    if (cur.round < cur.rangeTimes) {
      cur.round += 1
      await startAyah(cur.from)
      return
    }
    // Done. The card stays, rewound and paused, so one tap hears it again.
    cur.paused = true
    cur.round = 1
    await startAyah(cur.from)
  }, [publish, startAyah, stop])
  advanceRef.current = (run) => { void advance(run) }

  const begin = useCallback(async (next: VoiceSession): Promise<boolean> => {
    stop()
    if (main.playing) main.toggle()
    sessionRef.current = next
    return startAyah(next.from)
  }, [main, stop, startAyah])

  /** One ayah, `times` times over. */
  const play = useCallback((surah: number, ayah: number, times = 1) =>
    begin({
      mode: 'ayah', surah, from: ayah, to: ayah, ayah,
      ayahTimes: clamp(times), rep: 1, rangeTimes: 1, round: 1,
      paused: false, loading: true,
    }), [begin])

  /** The surah from `from` to `to` (its end by default), each ayah and the whole as many times as asked. */
  const playSurah = useCallback((
    surah: number,
    opts: { from?: number; to?: number; ayahTimes?: number; surahTimes?: number } = {},
  ) => {
    const last = Math.max(1, ayahsIn(surah))
    const from = Math.max(1, Math.min(last, opts.from ?? 1))
    const to = Math.max(from, Math.min(last, opts.to ?? last))
    return begin({
      mode: 'surah', surah, from, to, ayah: from,
      ayahTimes: clamp(opts.ayahTimes ?? 1), rep: 1,
      rangeTimes: clamp(opts.surahTimes ?? 1), round: 1,
      paused: false, loading: true,
    })
  }, [begin])

  const pause = useCallback(() => {
    const cur = sessionRef.current
    if (!cur) return
    cur.paused = true
    try { playerRef.current?.pause() } catch { /* released */ }
    publish()
  }, [publish])

  const resume = useCallback(() => {
    const cur = sessionRef.current
    if (!cur) return
    if (main.playing) main.toggle()
    cur.paused = false
    try { playerRef.current?.play() } catch { /* released */ }
    publish()
  }, [main, publish])

  /** Moves to the next or previous ayah of the surah. */
  const skip = useCallback((by: 1 | -1) => {
    const cur = sessionRef.current
    if (!cur) return
    const last = ayahsIn(cur.surah)
    const target = cur.ayah + by
    if (target < 1 || target > last) return
    if (cur.mode === 'ayah') {
      cur.from = target
      cur.to = target
      cur.round = 1
    } else {
      if (target < cur.from) cur.from = target
      if (target > cur.to) cur.to = target
    }
    void startAyah(target)
  }, [startAyah])

  const setAyahTimes = useCallback((n: number) => {
    const cur = sessionRef.current
    if (!cur) return
    cur.ayahTimes = clamp(n)
    publish()
  }, [publish])

  const setRangeTimes = useCallback((n: number) => {
    const cur = sessionRef.current
    if (!cur) return
    cur.rangeTimes = clamp(n)
    publish()
  }, [publish])

  const playing: AyahRef | null = session ? { surah: session.surah, ayah: session.ayah } : null

  return {
    session,
    playing,
    loading: session?.loading ?? false,
    play,
    playSurah,
    pause,
    resume,
    skip,
    setAyahTimes,
    setRangeTimes,
    stop,
  }
}
