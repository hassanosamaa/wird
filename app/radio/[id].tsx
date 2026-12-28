import React, { useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import { useFavorites } from '@/store/favorites'
import { Screen, ScreenHeader } from '@/components/ui'
import { RADIO_H, RADIO_W, RadioSet } from '@/components/radio/RadioSet'
import { getStations, radioIdOf, radioItem } from '@/radio'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The hand has rested on a station: only then is it connected to. */
const SETTLE_MS = 600
/** A station that has not answered by now is not going to be waited on. */
const CONNECT_MS = 12_000
const TIMER_STEPS = [15, 30, 60]

/** One station, on the old radio. */
export default function RadioSetScreen() {
  const { id, on: opened } = useLocalSearchParams<{ id: string; on?: string }>()
  const player = usePlayer()
  const insets = useSafeAreaInsets()
  const { data, error } = useApi(getStations)
  const stations = data ?? []
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [lit, setLit] = useState(true)

  // ── Which station ─────────────────────────────────────────────────────────
  const [tuned, setTuned] = useState<number | null>(null)
  const index = tuned ?? Math.max(0, stations.findIndex((st) => String(st.id) === id))
  const station = stations[index]

  const currentId = radioIdOf(player.current?.slug)
  const isCurrent = station != null && currentId === String(station.id)
  const live = currentId != null && player.playing

  // Asked for and not sounding yet.
  const [starting, setStarting] = useState(() => opened === '1' && currentId === id && !player.playing)
  useEffect(() => {
    // Sounding, or put away by the player itself (no connection).
    if (live || currentId == null) setStarting(false)
  }, [live, currentId])
  useEffect(() => {
    if (!starting) return
    const t = setTimeout(() => setStarting(false), CONNECT_MS)
    return () => clearTimeout(t)
  }, [starting, currentId])

  const settle = useRef<ReturnType<typeof setTimeout> | null>(null)
  const unsettle = () => { if (settle.current) clearTimeout(settle.current); settle.current = null }
  useEffect(() => unsettle, [])

  const start = (i: number) => {
    const st = stations[i]
    if (!st) return
    setStarting(true)
    player.play(radioItem(st))
  }
  // Read when the hand rests, by which time the render that set it is old.
  const latest = useRef({ sounding: false, currentId, start })
  latest.current = { sounding: live || starting, currentId, start }

  const tune = useCallback((i: number) => {
    setTuned(i)
    Haptics.selectionAsync().catch(() => {})
    unsettle()
    settle.current = setTimeout(() => {
      settle.current = null
      const now = latest.current
      // A radio that is off is only being looked through; it stays off.
      if (now.sounding && now.currentId !== String(stations[i]?.id)) now.start(i)
    }, SETTLE_MS)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const press = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
    unsettle()
    if (live) player.toggle()
    else if (starting) { setStarting(false); player.stop() }
    else if (isCurrent) player.toggle()
    else start(index)
  }

  // ── Sleep timer ───────────────────────────────────────────────────────────
  const end = player.sleepTimerEnd
  const [, tick] = useState(0)
  useEffect(() => {
    if (!end) return
    const t = setInterval(() => tick((n) => n + 1), 15_000)
    return () => clearInterval(t)
  }, [end])
  const left = end ? Math.max(1, Math.ceil((end - Date.now()) / 60_000)) : null
  const cycleTimer = () => {
    Haptics.selectionAsync().catch(() => {})
    // Off, a quarter of an hour, a half, an hour, and off again.
    player.setSleepTimer(left == null ? TIMER_STEPS[0] : TIMER_STEPS.find((m) => m > left) ?? null)
  }

  // ── Favourite ─────────────────────────────────────────────────────────────
  const favorite = useFavorites((st) => station != null && st.radios.some((r) => String(r.id) === String(station.id)))
  const flipFavorite = () => {
    if (station?.id == null) return
    Haptics.selectionAsync().catch(() => {})
    const store = useFavorites.getState()
    if (favorite) store.removeRadio(station.id)
    else store.addRadio({ id: station.id, name: station.name ?? 'إذاعة', url: station.url ?? '' })
  }

  const state = !station ? '' : isCurrent && live ? 'بث مباشر' : starting ? 'بيتّصل…' : live ? 'بيدوّر على المحطة…' : 'متوقّف'
  const status = [state, left != null ? `هيقفل بعد ${toArabicNum(left)} د` : null].filter(Boolean).join(' · ')
  const title = station?.name
    ?? (error ? 'المحطات ما حمّلتش' : currentId === id ? player.current?.title : null)
    ?? 'بيحمّل المحطات…'

  const width = Math.min(box.w - 24, ((box.h - 12) * RADIO_W) / RADIO_H, 520)

  return (
    <Screen pattern={false}>
      <ScreenHeader title="" />
      <View
        style={[s.stage, { paddingBottom: insets.bottom }]}
        onLayout={(e) => {
          const { width: w, height: h } = e.nativeEvent.layout
          setBox({ w, h: h - insets.bottom })
        }}
      >
        {width > 0 ? (
          <RadioSet
            width={width}
            title={title}
            status={!station && error ? 'اتأكد من النت وافتح الصفحة تاني' : status}
            live={isCurrent && live}
            on={live || starting}
            index={index}
            count={stations.length}
            volume={player.volume}
            lit={lit}
            favorite={favorite}
            timerOn={left != null}
            onTune={tune}
            onVolume={player.setVolume}
            onPlay={press}
            onLight={() => { Haptics.selectionAsync().catch(() => {}); setLit((v) => !v) }}
            onTimer={cycleTimer}
            onFavorite={flipFavorite}
          />
        ) : null}
      </View>
    </Screen>
  )
}

const s = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
})
