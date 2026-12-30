import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioStatus,
} from 'expo-audio'

const PLAYBACK_STATUS_UPDATE = 'playbackStatusUpdate'
import { artUriFor } from '@/soundArt'
import type { AudioItem } from '@/data'
import { useDownloads } from '@/store/downloads'
import { isOnline } from '@/hooks/useOnline'
import { showAlert } from '@/components/AppAlert'
import { useLastListen } from '@/store/lastListen'
import { resetPlayerTime, setPlayerTime } from '@/store/playerTime'
import { appVisible } from '@/appVisible'
import { stopsAtEnd } from '@/store/audioSeries'
import { askDownload } from '@/downloadConsent'
import { canStoreFiles } from '@/services/storage'
import { downloadAudio, deleteAudio, deleteAudioAt, type DownloadHandle } from '@/services/offlineAudio'

// ─────────────────────────────────────────────────────────────────────────────

export type RepeatMode = 'none' | 'one' | 'all'

/** Where the track is — seconds, length, share — is not here: see usePlayerTime. */
export interface PlayerState {
  current: AudioItem | null
  queue: AudioItem[]
  playing: boolean
  rate: number
  shuffle: boolean
  repeat: RepeatMode
  sleepTimerEnd: number | null  // Date.now() ms when timer expires
  /** Slugs whose audio is saved on the device. */
  downloaded: Set<string>
  /** Slug → 0–1 progress (or -1 when the size is unknown) while downloading. */
  downloading: Map<string, number>
  /**
   * `resumeSeconds` seeks there once the track has loaded — how "تابع
   * الاستماع" picks a stopped recitation back up at the position it was
   * left at, rather than from the beginning.
   */
  play: (item: AudioItem, queue?: AudioItem[], resumeSeconds?: number) => void
  /**
   * Replays still owed on the track, counting down to zero.
   *
   * Separate from `repeat`, which is the endless kind — this is "play this
   * surah three times and then carry on", which is how someone drilling a
   * surah actually asks for it.
   */
  trackRepeatsLeft: number
  setTrackRepeats: (times: number) => void

  /** Ends playback and clears the track, which takes the bar away. */
  stop: () => void
  toggle: () => void
  seek: (v: number) => void  // 0–1
  seekTo: (seconds: number) => void
  /** The app's own playback volume, 0–1, under the phone's. */
  volume: number
  setVolume: (v: number) => void
  setRate: (r: number) => void
  next: () => void
  prev: () => void
  setShuffle: (v: boolean) => void
  setRepeat: (mode: RepeatMode) => void
  setSleepTimer: (minutes: number | null) => void
  addToQueue: (items: AudioItem[], afterCurrent?: boolean) => void
  removeFromQueue: (index: number) => void
  /**
   * Save an item's audio for offline playback. The listener is asked first,
   * unless `asked` says they already agreed (a whole series at once).
   * Resolves false on a no or a failure.
   */
  download: (item: AudioItem, opts?: { asked?: boolean }) => Promise<boolean>
  /** Stop a download under way and throw away what had arrived of it. */
  cancelDownload: (slug: string) => void
  removeDownload: (slug: string) => void
  /** Last download error, for surfacing in the UI. */
  downloadError: string | null
  clearDownloadError: () => void
}

const PlayerCtx = createContext<PlayerState>(null as unknown as PlayerState)
export const usePlayer = () => useContext(PlayerCtx)

// ─────────────────────────────────────────────────────────────────────────────


/**
 * A failed download said in words a listener understands. The file system's
 * own message («Call to function 'FileSystem.downloadFileAsync' has been
 * rejected → UnknownHostException…») means nothing to them.
 */
function downloadErrorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e ?? '')
  if (/UnknownHost|resolve host|No address associated|Network request failed|network|ENOTFOUND|ECONN|timed? ?out|SocketTimeout|ConnectException|offline/i.test(msg)) {
    return 'مفيش نت دلوقتي. اتصل بالنت وجرّب تاني.'
  }
  if (/status: ?404|not found/i.test(msg)) return 'الملف ده مش موجود على السيرفر دلوقتي.'
  if (/space|ENOSPC|storage/i.test(msg)) return 'مفيش مساحة كفاية على الموبايل.'
  return 'تعذّر التحميل. جرّب تاني بعد شوية.'
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<AudioItem | null>(null)
  const [queue, setQueue] = useState<AudioItem[]>([])
  const [playing, setPlaying] = useState(false)
  const [rate, setRate] = useState(1)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState<RepeatMode>('none')
  const [trackRepeatsLeft, setTrackRepeatsLeft] = useState(0)
  const [sleepTimerEnd, setSleepTimerEnd] = useState<number | null>(null)
  const [downloading, setDownloading] = useState<Map<string, number>>(new Map())
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const downloadItems = useDownloads((s) => s.items)
  const addDownloadItem = useDownloads((s) => s.addItem)
  const removeDownloadItem = useDownloads((s) => s.removeItem)

  // Derived from the persisted store, so downloads survive a restart.
  const downloaded = useMemo(
    () => new Set(downloadItems.map((d) => d.id)),
    [downloadItems],
  )

  type Player = ReturnType<typeof createAudioPlayer>
  const playerRef = useRef<Player | null>(null)
  const [volume, setVolumeState] = useState(1)
  const volumeRef = useRef(1)
  const statusSubRef = useRef<{ remove: () => void } | null>(null)
  const sleepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  /** Bumped on every play; lets stale listeners detect they are superseded. */
  const playGenerationRef = useRef(0)

  const queueRef = useRef(queue)
  const currentRef = useRef(current)
  const rateRef = useRef(rate)
  const shuffleRef = useRef(shuffle)
  const repeatRef = useRef(repeat)
  // Read inside the status callback, where a rendered value would be stale.
  const trackRepeatsRef = useRef(trackRepeatsLeft)

  useEffect(() => { queueRef.current = queue }, [queue])
  useEffect(() => { currentRef.current = current }, [current])
  useEffect(() => { rateRef.current = rate }, [rate])
  useEffect(() => { shuffleRef.current = shuffle }, [shuffle])
  useEffect(() => { repeatRef.current = repeat }, [repeat])
  useEffect(() => { trackRepeatsRef.current = trackRepeatsLeft }, [trackRepeatsLeft])

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      // Without this, expo-audio defaults to 'mixWithOthers', so our audio
      // layers on top of whatever else is playing. 'doNotMix' takes exclusive
      // audio focus, which pauses other apps when a recitation starts.
      interruptionMode: 'doNotMix',
    }).catch(() => {})

    return () => {
      playGenerationRef.current += 1
      statusSubRef.current?.remove()
      statusSubRef.current = null
      const player = playerRef.current
      playerRef.current = null
      try { player?.pause() } catch { /* already released */ }
      try { player?.remove() } catch { /* already released */ }
      if (sleepTimerRef.current) clearInterval(sleepTimerRef.current)
    }
  }, [])

  // ── Sleep timer tick ──────────────────────────────────────────────────────
  useEffect(() => {
    if (sleepTimerRef.current) clearInterval(sleepTimerRef.current)
    if (!sleepTimerEnd) return

    sleepTimerRef.current = setInterval(() => {
      if (Date.now() >= sleepTimerEnd) {
        playerRef.current?.pause()
        setSleepTimerEnd(null)
        if (sleepTimerRef.current) clearInterval(sleepTimerRef.current)
      }
    }, 10_000)

    return () => {
      if (sleepTimerRef.current) clearInterval(sleepTimerRef.current)
    }
  }, [sleepTimerEnd])

  // ── Pick next item respecting shuffle/repeat ──────────────────────────────
  const pickNext = useCallback((q: AudioItem[], currentItem: AudioItem | null) => {
    if (!currentItem || q.length === 0) return null
    const repeat = repeatRef.current

    if (repeat === 'one') return currentItem

    const idx = q.findIndex((x) => x.slug === currentItem?.slug)

    if (shuffleRef.current) {
      const pool = q.filter((x) => x.slug !== currentItem?.slug)
      if (pool.length === 0) return repeat === 'all' ? currentItem : null
      return pool[Math.floor(Math.random() * pool.length)]
    }

    if (idx >= 0 && idx < q.length - 1) return q[idx + 1]
    return repeat === 'all' && q.length > 0 ? q[0] : null
  }, [])

  // ── Core play function ────────────────────────────────────────────────────
  /** Local file URI for a slug, when it is on disk. */
  const getDownloadedUri = useCallback((slug: string): string | null => {
    const entry = useDownloads.getState().items.find((d) => d.id === slug)
    return entry?.localUri ?? null
  }, [])

  /**
   * Stop and release the active player.
   * `remove()` alone can leave a still-playing native player audible for a
   * moment, so it is always paused first.
   */
  /**
   * Puts the track on the lock screen and in the notification shade.
   *
   * Not only so the controls are there, though they are what someone reaches
   * for with the phone in a pocket. Android stops an app's audio after about
   * three minutes in the background unless it is running as a media session,
   * so without this a long recitation simply went quiet partway through with
   * nothing to say why.
   *
   * The live radio hides the scrubber and the skip buttons: there is nothing
   * to seek through and nowhere to skip to. A surah chosen by name hides them
   * too, for the reason the bar inside the app does — the next thing along is
   * a surah nobody asked for.
   */
  const showOnLockScreen = useCallback((player: Player, item: AudioItem) => {
    const isLive = item.duration === 'مباشر'
    const isRecitation = item.category === 'quran'
    const options = {
      isLiveStream: isLive,
      showSeekForward: !isLive,
      showSeekBackward: !isLive,
      showNextTrack: !isLive,
      showPreviousTrack: !isLive,
      seekForwardIntervalSeconds: 15,
      seekBackwardIntervalSeconds: 15,
    }
    const metadata = {
      title: item.title,
      artist: item.sheikh || undefined,
      albumTitle: isLive ? 'بث مباشر' : undefined,
    }
    try {
      player.setActiveForLockScreen(true, metadata, options)
    } catch {
      // Older runtimes without the controls; playback itself is unaffected.
      return
    }
    // The same picture the listening card shows, so the notification and the
    // lock screen carry it too. Copying it out of the APK takes a moment the
    // first time, so it follows the title rather than holding it up.
    artUriFor(item.slug).then((artworkUrl) => {
      if (!artworkUrl || playerRef.current !== player) return
      try { player.updateLockScreenMetadata({ ...metadata, artworkUrl }) } catch { /* released */ }
    })
  }, [])

  const hideFromLockScreen = useCallback((player: Player | null) => {
    try { player?.clearLockScreenControls() } catch { /* nothing shown */ }
  }, [])

  const teardownPlayer = useCallback(() => {
    statusSubRef.current?.remove()
    statusSubRef.current = null

    const player = playerRef.current
    playerRef.current = null
    if (!player) return

    hideFromLockScreen(player)
    try { player.pause() } catch { /* already released */ }
    try { player.remove() } catch { /* already released */ }
  }, [hideFromLockScreen])

  const playItem = useCallback(async (item: AudioItem, q?: AudioItem[], resumeSeconds?: number) => {
    // Every new track invalidates the one before it, so a status callback
    // that arrives late cannot restart playback or advance the queue.
    const generation = ++playGenerationRef.current

    teardownPlayer()

    // A count belongs to the track it was asked for.
    trackRepeatsRef.current = 0
    setTrackRepeatsLeft(0)

    setCurrent(item)
    setQueue(q ?? [item])
    resetPlayerTime()
    setPlaying(false)

    if (!item.url && item.asset == null) {
      setPlaying(true)
      return
    }

    try {
      // A bundled recording needs no file lookup — it travels with the app.
      // Otherwise play the saved file when there is one, so downloads work
      // offline.
      const local = item.asset == null ? getDownloadedUri(item.slug) : null
      const source = item.asset ?? local ?? item.url

      // From the internet with none to be had: say so and put the player
      // away, rather than leave a play button that does nothing. Asked
      // alongside the loading, so a good connection waits for nothing.
      if (item.asset == null && !local) {
        void isOnline().then((ok) => {
          if (ok || generation !== playGenerationRef.current) return
          playGenerationRef.current++
          teardownPlayer()
          setCurrent(null)
          setQueue([])
          setPlaying(false)
          showAlert(
            'مفيش إنترنت',
            item.duration === 'مباشر'
              ? 'البث المباشر محتاج نت عشان يشتغل. اتأكد إن الواي فاي أو البيانات شغّالة وجرّب تاني.'
              : 'الصوت ده محتاج نت عشان يشتغل. اتأكد إن الواي فاي أو البيانات شغّالة، أو حمّله وانت معاك نت عشان تسمعه بعد كده من غير نت.',
          )
        })
      }

      const player = createAudioPlayer(
        item.asset != null ? source : { uri: source as string },
        { updateInterval: 500 },
      )
      playerRef.current = player
      try { player.volume = volumeRef.current } catch { /* not ready */ }
      showOnLockScreen(player, item)

      let finished = false
      // The resume seek happens once, the first time the track reports a
      // real length to seek within.
      let sought = resumeSeconds == null
      let lastSavedAt = 0

      const sub = player.addListener(PLAYBACK_STATUS_UPDATE, (status: AudioStatus) => {
        // A superseded player may still deliver queued events — ignore them.
        if (generation !== playGenerationRef.current) return
        if (!status.isLoaded) return

        const dur = status.duration ?? 0
        const t = status.currentTime ?? 0
        setPlayerTime({ currentTime: t, duration: dur, ...(dur > 0 ? { progress: t / dur } : null) })
        setPlaying(status.playing)

        if (!sought && dur > 0) {
          sought = true
          if (resumeSeconds! > 2 && resumeSeconds! < dur - 2) {
            player.seekTo(resumeSeconds!).catch(() => {})
          }
        }

        /*
         * Where to pick this up again, saved every few seconds rather than
         * on every status tick — the position does not need to be exact to
         * the half-second, only close enough that "تابع الاستماع" lands
         * back in the right place. Skipped in the last moments of a track:
         * that position is not worth resuming into. Less often in the
         * background, where each save is a redraw left waiting (see appVisible).
         */
        if (dur > 0 && t > 3 && t < dur - 3 && Date.now() - lastSavedAt > (appVisible() ? 8000 : 30_000)) {
          lastSavedAt = Date.now()
          useLastListen.getState().save(item, t, dur)
        }

        // `didJustFinish` can stay true across several status updates; without
        // this latch the queue would advance more than once and stack players.
        if (status.didJustFinish && !finished) {
          finished = true

          // A counted replay comes before the queue: the listener asked
          // for this track again, not for whatever follows it.
          if (trackRepeatsRef.current > 0) {
            trackRepeatsRef.current -= 1
            setTrackRepeatsLeft(trackRepeatsRef.current)
            finished = false
            player.seekTo(0).catch(() => {})
            player.play()
            return
          }

          // Heard to its end: nothing left in it to resume into.
          useLastListen.getState().finish(item)

          // A series with «تشغيل الكل» off stops here, wound back so that
          // play hears it again. Next and previous still work by hand.
          if (stopsAtEnd(item) && repeatRef.current !== 'one') {
            finished = false
            player.pause()
            player.seekTo(0).catch(() => {})
            setPlaying(false)
            setPlayerTime({ currentTime: 0, progress: 0 })
            return
          }

          const currentQ = queueRef.current
          const currentItem = currentRef.current
          const next = pickNext(currentQ, currentItem)
          if (next) {
            playItem(next, currentQ)
          } else {
            // Wound back, as a lone lesson is above: at its end the player
            // does not answer play.
            finished = false
            player.pause()
            player.seekTo(0).catch(() => {})
            setPlaying(false)
            setPlayerTime({ currentTime: 0, progress: 0 })
          }
        }
      })
      statusSubRef.current = sub

      player.setPlaybackRate(rateRef.current)
      player.play()
    } catch {
      setPlaying(true)
    }
  }, [pickNext, getDownloadedUri, teardownPlayer])

  /**
   * Puts the player away.
   *
   * Pausing leaves the bar sitting over every screen with no way to be rid
   * of it. This releases the track as well, which is what actually clears
   * it — and the queue goes with it, since what remains of a queue whose
   * track has been dismissed is not something to resume into.
   */
  /** `times` is how many plays in total; one of them is the one running. */
  const setTrackRepeats = useCallback((times: number) => {
    const left = Math.max(0, Math.round(times) - 1)
    trackRepeatsRef.current = left
    setTrackRepeatsLeft(left)
  }, [])

  const stop = useCallback(() => {
    // Anything still in flight for the old track is from a past generation.
    playGenerationRef.current++
    teardownPlayer()
    setCurrent(null)
    setQueue([])
    setPlaying(false)
    resetPlayerTime()
  }, [teardownPlayer])

  const toggle = useCallback(() => {
    const player = playerRef.current
    if (!player) { setPlaying((p) => !p); return }
    if (player.playing) { player.pause() } else { player.play() }
  }, [])

  const seek = useCallback((v: number) => {
    setPlayerTime({ progress: v })
    const player = playerRef.current
    if (player && player.isLoaded && player.duration > 0) {
      player.seekTo(v * player.duration).catch(() => {})
    }
  }, [])

  const setVolume = useCallback((v: number) => {
    const next = Math.max(0, Math.min(1, v))
    volumeRef.current = next
    setVolumeState(next)
    const player = playerRef.current
    if (player) { try { player.volume = next } catch { /* released */ } }
  }, [])

  const seekTo = useCallback((seconds: number) => {
    const player = playerRef.current
    if (player && player.isLoaded) {
      player.seekTo(seconds).catch(() => {})
    }
  }, [])

  const setRateHandler = useCallback((r: number) => {
    setRate(r)
    playerRef.current?.setPlaybackRate(r)
  }, [])

  const goNext = useCallback(() => {
    const q = queueRef.current
    const c = currentRef.current
    const next = pickNext(q, c)
    if (next) playItem(next, q)
  }, [playItem, pickNext])

  const goPrev = useCallback(() => {
    const q = queueRef.current
    const c = currentRef.current
    const i = q.findIndex((x) => x.slug === c?.slug)
    if (i > 0) playItem(q[i - 1], q)
  }, [playItem])

  const addToQueue = useCallback((items: AudioItem[], afterCurrent = false) => {
    setQueue((q) => {
      if (!afterCurrent) return [...q, ...items]
      const c = currentRef.current
      const idx = q.findIndex((x) => x.slug === c?.slug)
      if (idx < 0) return [...q, ...items]
      return [...q.slice(0, idx + 1), ...items, ...q.slice(idx + 1)]
    })
  }, [])

  const removeFromQueue = useCallback((index: number) => {
    setQueue((q) => q.filter((_, i) => i !== index))
  }, [])

  // ── Offline downloads ─────────────────────────────────────────────────────
  const setProgressFor = useCallback((slug: string, value: number | null) => {
    setDownloading((prev) => {
      const next = new Map(prev)
      if (value === null) next.delete(slug)
      else next.set(slug, value)
      return next
    })
  }, [])

  /** The downloads under way, so one can be stopped from anywhere. */
  const handles = useRef(new Map<string, DownloadHandle>())
  /** Stopped on purpose: their failure is not an error to report. */
  const cancelled = useRef(new Set<string>())

  const cancelDownload = useCallback((slug: string) => {
    const h = handles.current.get(slug)
    if (!h) return
    cancelled.current.add(slug)
    h.cancel()
  }, [])

  const runDownload = useCallback(async (item: AudioItem): Promise<boolean> => {
    setDownloadError(null)
    setProgressFor(item.slug, 0)

    try {
      // A file with no entry in the store is what the app being closed midway
      // left behind: the transfer writes straight to its final name, so half
      // a recording would otherwise be taken for a whole one.
      deleteAudio(item)
      const handle = downloadAudio(item, (fraction) => {
        // A progress tick can land after the stop; it must not bring the
        // ring back.
        if (appVisible() && !cancelled.current.has(item.slug)) setProgressFor(item.slug, fraction)
      })
      handles.current.set(item.slug, handle)
      const { uri, size } = await handle.promise
      if (cancelled.current.has(item.slug)) throw new Error('cancelled')

      addDownloadItem({
        id: item.slug,
        title: item.title,
        reciterName: item.sheikh,
        localUri: uri,
        size,
        downloadedAt: Date.now(),
      })
      return true
    } catch (e) {
      // Half a file left behind would pass for a whole one next time.
      try { deleteAudio(item) } catch { /* best effort */ }
      if (!cancelled.current.has(item.slug)) {
        setDownloadError(downloadErrorText(e))
      }
      return false
    } finally {
      handles.current.delete(item.slug)
      cancelled.current.delete(item.slug)
      setProgressFor(item.slug, null)
    }
  }, [addDownloadItem, setProgressFor])

  /** Asked for again while it is arriving, a download is joined, not refused. */
  const jobs = useRef(new Map<string, Promise<boolean>>())
  const handleDownload = useCallback((item: AudioItem, opts?: { asked?: boolean }): Promise<boolean> => {
    if (useDownloads.getState().items.some((d) => d.id === item.slug)) return Promise.resolve(true)
    const running = jobs.current.get(item.slug)
    if (running) return running
    const ask = !opts?.asked && canStoreFiles() && !!item.url
    const job = (async () => {
      if (ask && !(await askDownload({ what: `«${item.title}»`, url: item.url }))) return false
      return runDownload(item)
    })().finally(() => { jobs.current.delete(item.slug) })
    jobs.current.set(item.slug, job)
    return job
  }, [runDownload])

  const handleRemoveDownload = useCallback((slug: string) => {
    const entry = useDownloads.getState().items.find((d) => d.id === slug)
    deleteAudioAt(entry?.localUri)
    removeDownloadItem(slug)
  }, [removeDownloadItem])

  const setSleepTimerHandler = useCallback((minutes: number | null) => {
    if (minutes === null) {
      setSleepTimerEnd(null)
    } else {
      setSleepTimerEnd(Date.now() + minutes * 60_000)
    }
  }, [])

  /**
   * One object per change, rather than one per render.
   *
   * Every screen that calls usePlayer re-renders whenever this value is a
   * new object. It was a literal, so an unrelated state change anywhere in
   * the provider rebuilt it and re-rendered all of them.
   */
  const clearDownloadError = useCallback(() => setDownloadError(null), [])

  const value = useMemo<PlayerState>(
    () => ({
      current,
      queue,
      playing,
      rate,
      shuffle,
      repeat,
      sleepTimerEnd,
      downloaded,
      downloading,
      trackRepeatsLeft,
      setTrackRepeats,
      play: playItem,
      stop,
      toggle,
      seek,
      seekTo,
      volume,
      setVolume,
      setRate: setRateHandler,
      next: goNext,
      prev: goPrev,
      setShuffle,
      setRepeat,
      setSleepTimer: setSleepTimerHandler,
      addToQueue,
      removeFromQueue,
      download: handleDownload,
      cancelDownload,
      removeDownload: handleRemoveDownload,
      downloadError,
      clearDownloadError,
    }),
    [
      current, queue, playing, rate,
      shuffle, repeat, sleepTimerEnd, downloaded, downloading, playItem,
      trackRepeatsLeft, setTrackRepeats,
      stop, toggle, seek, seekTo, volume, setVolume, setRateHandler, goNext, goPrev, setShuffle,
      setRepeat, setSleepTimerHandler, addToQueue, removeFromQueue,
      handleDownload, cancelDownload, handleRemoveDownload, downloadError,
      clearDownloadError
    ]

  )

  return <PlayerCtx.Provider value={value}>{children}</PlayerCtx.Provider>
}
