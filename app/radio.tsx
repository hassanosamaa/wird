import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import { useFavorites } from '@/store/favorites'
import { HeaderAction, Screen, ScreenHeader } from '@/components/ui'
import { CoverBackdrop, READING_COVER } from '@/components/CoverPage'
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
/** Pulled this far, or flicked this fast, the radio turns to the next station. */
const FLIP_PX = 60
const FLIP_SPEED = 500
const FLIP_MS = 150

/**
 * «الإذاعات»: the old radio itself, on whatever station is playing — or the
 * first. Swiped sideways it turns to the next one; every station by name is a
 * page behind the search button.
 */
export default function RadioScreen() {
  const { id: picked, on: opened, at } = useLocalSearchParams<{ id?: string; on?: string; at?: string }>()
  const router = useRouter()
  const player = usePlayer()
  const [first] = useState(() => radioIdOf(player.current?.slug))
  const id = picked ?? first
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

  // Picked by name on the stations page, over wherever the dial was.
  useEffect(() => {
    if (!at) return
    unsettle()
    setTuned(null)
    setStarting(opened === '1')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])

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

  // ── Swiping ───────────────────────────────────────────────────────────────
  // The whole radio follows the finger, goes off the side it is pulled to and
  // comes back from the other on the next station. To the right is onwards,
  // the way the needle moves along the scale; past either end it goes round.
  const still = useReducedMotion()
  const slide = useSharedValue(0)
  const flip = useRef((_dir: number) => {})
  flip.current = (dir) => {
    const n = stations.length
    if (n > 1) tune((index + dir + n) % n)
  }
  const swipe = useMemo(() => {
    const turn = (dir: number) => flip.current(dir)
    const count = stations.length
    const out = box.w
    return Gesture.Pan()
      // Sideways only, and slower to start than the knobs and the scale, so a
      // finger on one of those is turning it and not the radio.
      .activeOffsetX([-20, 20])
      .failOffsetY([-24, 24])
      .onUpdate((e) => { slide.value = still ? 0 : e.translationX * (count > 1 ? 1 : 0.2) })
      .onEnd((e) => {
        const dir = e.translationX > 0 ? 1 : -1
        const enough = Math.abs(e.translationX) > FLIP_PX
          || (Math.abs(e.velocityX) > FLIP_SPEED && e.velocityX * dir > 0)
        if (!enough || count < 2) { slide.value = withSpring(0, { damping: 20, stiffness: 220 }); return }
        if (still) { runOnJS(turn)(dir); return }
        slide.value = withTiming(dir * out, { duration: FLIP_MS }, (done) => {
          if (!done) { slide.value = 0; return }
          runOnJS(turn)(dir)
          slide.value = -dir * out
          slide.value = withTiming(0, { duration: FLIP_MS * 1.6 })
        })
      })
      .onFinalize((_e, ok) => { if (!ok) slide.value = withTiming(0, { duration: FLIP_MS }) })
  }, [stations.length, box.w, still, slide])
  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value }] }))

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
    <Screen pattern={false} backdrop={<CoverBackdrop cover={READING_COVER} />}>
      <ScreenHeader
        title="الإذاعات"
        subtitle="اسحب الراديو يمين أو شمال وغيّر المحطة"
        right={<HeaderAction icon="search" label="كل المحطات" onPress={() => router.push('/radio/stations')} />}
      />
      <GestureDetector gesture={swipe}>
        <View
          collapsable={false}
          style={[s.stage, { paddingBottom: insets.bottom }]}
          onLayout={(e) => {
            const { width: w, height: h } = e.nativeEvent.layout
            setBox({ w, h: h - insets.bottom })
          }}
        >
          {width > 0 ? (
            <Animated.View style={slideStyle}>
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
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>
    </Screen>
  )
}

const s = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
