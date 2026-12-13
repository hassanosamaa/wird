import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Animated as RNAnimated, I18nManager, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { useEvent } from 'expo'
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video'
import Animated, {
  FadeIn, FadeOut, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, Easing,
} from 'react-native-reanimated'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { NoNetOverlay, useNoNet } from '@/components/NoNet'
import { usePlayer } from '@/contexts/PlayerContext'
import { useChapterScenes, useChapterVideo, type Scene } from '@/seerahVideos'
import { SEERAH, SEERAH_KEY } from '@/seerah'
import { progressOf, useUnlocks } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { DESERT, VINTAGE_FONTS } from '@/theme/vintage'
import {
  cancelSeerahVideo, deleteSeerahVideo, downloadSeerahVideo, localVideo, megabytes, useSeerahVideoFiles,
} from '@/services/seerahVideoFiles'
import { useLandscape } from '@/services/landscape'
import { quizFor, useSeerahGate } from '@/seerahQuiz'

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

/** The floating controls: dark glass over the picture, edged in the desert's gold. */
const GLASS = {
  fill: 'rgba(24,17,10,0.58)',
  edge: 'rgba(232,196,110,0.45)',
  text: DESERT.onGold,
  dim: 'rgba(255,248,232,0.72)',
  shade: 'rgba(12,8,4,0.86)',
} as const

/** The side panel's ground: the settings drawer's dark, in the desert's brown. */
const PANEL = {
  ground: 'rgba(14,9,5,0.97)',
  groundSoft: 'rgba(14,9,5,0.86)',
} as const
/** How far the panel's ground runs out over the picture. */
const FADE = 70

/** How long the menu button stays after a tap while a scene plays. */
const HIDE_AFTER = 3500

/** Marks the chapter done, once, as «خلّصته» does on its text. */
function markDone(index: number) {
  const day = index + 1
  useUnlocks.getState().ensureStarted(SEERAH_KEY)
  if (progressOf(useUnlocks.getState(), SEERAH_KEY, SEERAH.length).marks[day] == null) {
    toggleItem(SEERAH_KEY, SEERAH_KEY, day, SEERAH.length)
  }
}

/**
 * A chapter's video on the whole screen. Split into scenes when it has them:
 * each scene runs on into the next, the video stops after the last, and the
 * reader can jump between them from the side panel. Without scenes it plays
 * whole, with the player's own controls.
 */
export default function SeerahVideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  // Shut until the chapters before it are passed: sent to their questions.
  useSeerahGate(index)
  const video = useChapterVideo(index)
  const scenes = useChapterScenes(index)
  const audio = usePlayer()
  // Sideways, edge to edge, while the video is open.
  useLandscape(!!video)

  // The copy on the phone when there is one. Chosen as the screen opens, so a
  // download that finishes mid-scene does not restart the video.
  const source = useMemo(() => {
    if (!video) return null
    return { uri: localVideo(String(index + 1), video) ?? video }
  }, [video, index])
  const player = useVideoPlayer(source, (p) => {
    p.loop = false
    p.timeUpdateEventInterval = 0.1
    p.play()
  })

  useEffect(() => {
    // The recitation never sounds over the video.
    if (audio.playing) audio.toggle()
    return () => { try { player.pause() } catch { /* already released */ } }
  }, [])

  return scenes && video
    ? <ScenePlayer player={player} source={source} scenes={scenes} index={index} url={video} />
    : <WholePlayer player={player} source={source} url={video} index={index} />
}

/* ── With scenes ─────────────────────────────────────────────────────── */

/**
 * A chapter split into scenes. Nothing sits over the picture while it plays:
 * the scenes follow one another, the last ends on a small capsule to the
 * chapter's questions (or «خلّصت» when it has none),
 * and everything else —
 * the scenes, the buttons, the download — lives in a glass side panel that
 * opens from the right.
 */
function ScenePlayer({ player, source, scenes, index, url }: {
  player: VideoPlayer
  source: { uri: string } | null
  scenes: Scene[]
  index: number
  url: string
}) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const net = useNoNet(player, source)
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing })
  const reduced = useReducedMotion()

  const [at, setAt] = useState(0)
  const [ended, setEnded] = useState(false)
  const [progress, setProgress] = useState(0)
  /** Where the video is, in seconds: for the bar along the bottom. */
  const [time, setTime] = useState(scenes[0].start)
  /** Fit: the whole picture with bars; fill: the screen covered, the sides cut. */
  const [fill, setFill] = useState(false)
  const scene = scenes[at]
  const last = at === scenes.length - 1
  // The chapter's questions, offered once its last scene ends.
  const quiz = !!quizFor(index)
  const loading = status === 'loading' && !net.offline

  // Read inside the time listener, which is set up once.
  const live = useRef({ at, armed: false })
  live.current.at = at

  /* The menu button: hidden while a scene plays; a tap on the picture brings it for a moment. */
  const [peek, setPeek] = useState(false)
  const [touch, setTouch] = useState(0)
  const bump = useCallback(() => { setPeek(true); setTouch((n) => n + 1) }, [])
  const paused = !isPlaying && !ended && !loading && !net.offline
  useEffect(() => {
    if (paused || !peek) return
    const t = setTimeout(() => setPeek(false), HIDE_AFTER)
    return () => clearTimeout(t)
  }, [paused, peek, touch])
  const showMenuBtn = peek || paused || ended

  /* The side panel. It pauses the scene while open and lets it go on when closed. */
  const [menu, setMenu] = useState(false)
  const resume = useRef(false)
  const panelW = Math.min(340, Math.round(width * 0.42))
  const open = useSharedValue(0)
  useEffect(() => { open.value = withTiming(menu ? 1 : 0, { duration: reduced ? 0 : 280, easing: Easing.out(Easing.cubic) }) }, [menu, reduced])
  // Transforms are not mirrored by RTL: a positive x pushes the panel off the right edge.
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - open.value) * (panelW + FADE) }] }))
  const scrimStyle = useAnimatedStyle(() => ({ opacity: open.value * 0.5 }))
  const openMenu = () => {
    resume.current = isPlaying
    if (isPlaying) player.pause()
    setMenu(true)
  }
  const closeMenu = () => {
    setMenu(false)
    if (resume.current) player.play()
    resume.current = false
  }

  /** Pushing the panel back out, as the settings drawer is pushed. */
  const pushOut = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onUpdate((e) => {
      const moved = Math.min(Math.max(e.translationX, 0), panelW)
      open.value = 1 - moved / panelW
    })
    .onEnd((e) => {
      const moved = Math.min(Math.max(e.translationX, 0), panelW)
      const shut = moved / panelW > 0.4 || e.velocityX > 600
      open.value = withTiming(shut ? 0 : 1, { duration: 220 })
      if (shut) runOnJS(closeMenu)()
    })

  /** Plays one scene from its start. */
  const playScene = useCallback((k: number) => {
    const sc = scenes[k]
    live.current = { at: k, armed: false }
    resume.current = false
    setAt(k)
    setEnded(false)
    setProgress(0)
    setTime(sc.start)
    setMenu(false)
    setPeek(false)
    player.currentTime = sc.start
    player.play()
  }, [player, scenes])

  useEffect(() => {
    const sub = player.addListener('timeUpdate', ({ currentTime: t }) => {
      const sc = scenes[live.current.at]
      // After a seek, times from before it still arrive: wait for one inside the scene.
      if (!live.current.armed) {
        if (t >= sc.start - 0.3 && t < sc.end - 0.3) live.current.armed = true
        else return
      }
      setTime(t)
      setProgress(Math.min(1, Math.max(0, (t - sc.start) / (sc.end - sc.start))))
      if (t >= sc.end - 0.08) {
        const k = live.current.at
        // One scene runs on into the next; only the last one stops.
        if (k < scenes.length - 1) {
          const next = scenes[k + 1]
          live.current = { at: k + 1, armed: false }
          setAt(k + 1)
          setProgress(0)
          // Scenes that do not meet end to end: jump the gap.
          if (Math.abs(next.start - sc.end) > 0.3) player.currentTime = next.start
          return
        }
        live.current.armed = false
        player.pause()
        setProgress(1)
        setEnded(true)
        if (live.current.at === scenes.length - 1) markDone(index)
      }
    })
    return () => sub.remove()
  }, [player, scenes, index])

  /**
   * Moves the video to a moment picked on the bar: into the scene that holds
   * it, kept short of the scene's end so it is not taken for over at once.
   * Paused by hand it stays paused; once the video had ended, it plays on.
   */
  const seekTo = useCallback((target: number) => {
    let k = scenes.findIndex((sc) => target < sc.end)
    if (k < 0) k = scenes.length - 1
    const sc = scenes[k]
    const t = Math.max(sc.start, Math.min(target, sc.end - 0.5))
    live.current = { at: k, armed: false }
    setAt(k)
    setTime(t)
    setProgress(Math.min(1, Math.max(0, (t - sc.start) / (sc.end - sc.start))))
    player.currentTime = t
    if (ended) { setEnded(false); player.play() }
    bump()
  }, [player, scenes, ended, bump])

  /** A tap on the picture pauses at once — the play in the middle of the screen — or plays on. */
  const onVideoPress = () => {
    if (ended) { bump(); return }
    if (isPlaying) { player.pause(); resume.current = false }
    else player.play()
    bump()
  }
  const togglePlay = () => {
    if (ended) playScene(at)
    else if (isPlaying) { player.pause(); resume.current = false }
    else { closeMenu(); player.play() }
  }

  const edge = { start: Math.max(16, insets.right) + 4, end: Math.max(16, insets.left) + 4 }

  return (
    <View style={f.screen}>
      <Stack.Screen options={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#000000' } }} />
      <StatusBar hidden style="light" />

      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit={fill ? 'cover' : 'contain'} nativeControls={false} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onVideoPress} accessibilityLabel={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'} />

      {loading ? (
        <View style={f.center} pointerEvents="none"><ActivityIndicator color={GLASS.text} size="large" /></View>
      ) : null}

      {/* Paused by hand: one play in the middle. */}
      {paused && !menu ? (
        // Held in the middle of the screen by a plain frame; only the fade is animated.
        <View style={f.center} pointerEvents="box-none">
          <Animated.View entering={reduced ? undefined : FadeIn.duration(200)}>
            <PressableScale onPress={togglePlay} haptic="Light" scaleTo={0.92} accessibilityLabel="تشغيل">
              <View style={f.bigPlay}><Icon name="play" size={34} color={GLASS.text} /></View>
            </PressableScale>
          </Animated.View>
        </View>
      ) : null}

      {/* Brought by a tap: the menu at the top right, the way out at the top
          left, and along the bottom the whole video's bar. */}
      {showMenuBtn && !menu ? (
        <>
          <Animated.View entering={reduced ? undefined : FadeIn.duration(200)} exiting={reduced ? undefined : FadeOut.duration(200)} style={[f.menuBtn, { top: 14, start: edge.start }]}>
            <Round icon="menu" label="القائمة والمشاهد" onPress={openMenu} />
          </Animated.View>
          <Animated.View entering={reduced ? undefined : FadeIn.duration(200)} exiting={reduced ? undefined : FadeOut.duration(200)} style={[f.menuBtn, { top: 14, end: edge.end }]}>
            <Round icon="x" label="اقفل الفيديو" onPress={() => router.back()} />
          </Animated.View>
          <Animated.View
            entering={reduced ? undefined : FadeIn.duration(200)}
            exiting={reduced ? undefined : FadeOut.duration(200)}
            style={f.barWrap}
            pointerEvents="box-none"
          >
            <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.6)']} style={StyleSheet.absoluteFill} />
            <View style={{ paddingStart: edge.start, paddingEnd: edge.end, paddingBottom: Math.max(10, insets.bottom), paddingTop: 22 }}>
              <SeekBar scenes={scenes} at={at} time={time} onSeek={seekTo} onTouch={bump} />
            </View>
          </Animated.View>
        </>
      ) : null}

      {/* The scene is over: a small capsule to the next one, above the bar. */}
      {ended && !menu ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(260)} style={[f.nextWrap, { bottom: Math.max(10, insets.bottom) + BAR_H + 10, end: edge.end }]}>
          <PressableScale
            onPress={!last ? () => playScene(at + 1) : quiz ? () => router.replace(`/seerah/quiz?id=${index}` as never) : () => router.back()}
            haptic="Medium"
            scaleTo={0.94}
            accessibilityLabel={!last ? `المشهد التالي: ${scenes[at + 1].title}` : quiz ? 'الأسئلة على الباب' : 'خلّصت الباب'}
          >
            <View style={f.next}>
              {last && !quiz ? <Icon name="check" size={16} color={GLASS.text} /> : null}
              <Text style={f.nextTxt} numberOfLines={1}>{!last ? scenes[at + 1].title : quiz ? 'الأسئلة' : 'خلّصت'}</Text>
              {!last || quiz ? <Text style={f.nextMark}>‹</Text> : null}
            </View>
          </PressableScale>
        </Animated.View>
      ) : null}

      {/* The side panel and the shade behind it, made as the app's settings drawer is. */}
      <Animated.View style={[StyleSheet.absoluteFill, f.scrim, scrimStyle]} pointerEvents={menu ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} accessibilityLabel="اقفل القائمة" />
      </Animated.View>
      <GestureDetector gesture={pushOut}>
        <Animated.View
          style={[f.panel, { width: panelW, paddingStart: Math.max(16, insets.right), paddingTop: 14, paddingBottom: Math.max(12, insets.bottom) }, panelStyle]}
          pointerEvents={menu ? 'auto' : 'none'}
          accessibilityViewIsModal={menu}
        >
          {/* No edge between the panel and the picture: a dark ground that
              thins out past its open side, so the two run into each other. */}
          <LinearGradient
            pointerEvents="none"
            colors={[PANEL.groundSoft, PANEL.ground]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(14,9,5,0)', 'rgba(14,9,5,0.5)', PANEL.groundSoft]}
            locations={[0, 0.55, 1]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[f.fadeOut, { width: FADE }]}
          />

          <View style={f.head}>
            <View style={f.grip} />
            <View style={f.flex}>
              <Text style={f.headTitle} numberOfLines={1}>{SEERAH[index]?.title}</Text>
              <Text style={f.headSub}>المشهد {ar(at + 1)} من {ar(scenes.length)}</Text>
            </View>
            <PressableScale onPress={closeMenu} haptic="Light" scaleTo={0.9} accessibilityLabel="اقفل القائمة">
              <View style={f.closeBtn}><Icon name="x" size={16} color={GLASS.dim} /></View>
            </PressableScale>
          </View>

          <SceneWheel scenes={scenes} current={at} ended={ended} open={menu} onPick={playScene} />

          {/* The scene in hand: how far it has gone, and the buttons to move through it. */}
          <View style={f.foot}>
            <View style={f.track}><View style={[f.fill, { width: `${progress * 100}%` }]} /></View>
            <View style={f.transport}>
              <Mini icon="arrowRight" label="السابق" disabled={at === 0} onPress={() => playScene(at - 1)} />
              <PressableScale onPress={togglePlay} haptic="Medium" scaleTo={0.92} accessibilityLabel={ended ? 'أعد المشهد' : isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}>
                <View style={f.playRing}><Icon name={ended ? 'repeat' : isPlaying ? 'pause' : 'play'} size={22} color={DESERT.gold} /></View>
              </PressableScale>
              <Mini icon="arrowLeft" label="التالي" disabled={last} onPress={() => playScene(at + 1)} />
              {scene.verse ? <Mini icon="headphones" label="اسمع الآية مرة أخرى" onPress={() => playScene(at)} /> : null}
            </View>
            <View style={f.tools}>
              <DownloadPill chapter={String(index + 1)} url={url} />
              <View style={f.flex} />
              <Mini icon="expand" label={fill ? 'الصورة كاملة' : 'ملء الشاشة'} active={fill} onPress={() => setFill((v) => !v)} />
              {quiz ? <Mini icon="bulb" label="الأسئلة على الباب" onPress={() => router.replace(`/seerah/quiz?id=${index}` as never)} /> : null}
              <Mini icon="home" label="خروج من الفيديو" onPress={() => router.back()} />
            </View>
          </View>
        </Animated.View>
      </GestureDetector>

      {net.offline ? <NoNetOverlay onRetry={net.retry} /> : null}
    </View>
  )
}

/** The bar's height, from the top of its line of text to the bottom of the track. */
const BAR_H = 44

/** Minutes and seconds in Arabic-Indic numerals: ٣:٠٥. */
const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s))
  return `${ar(Math.floor(t / 60))}:${ar(t % 60).padStart(2, '٠')}`
}

/**
 * The whole video as one bar, its scenes marked along it, the scene playing
 * named above it beside the time. Touched or dragged, it moves the video to
 * that point once the finger lifts; while dragging it shows where it will go.
 * It runs from the right, as the reader reads.
 */
function SeekBar({ scenes, at, time, onSeek, onTouch }: {
  scenes: Scene[]
  at: number
  time: number
  onSeek: (t: number) => void
  onTouch: () => void
}) {
  const from = scenes[0].start
  const to = scenes[scenes.length - 1].end
  const span = Math.max(1, to - from)
  const [w, setW] = useState(0)
  const [drag, setDrag] = useState<number | null>(null)
  const dragRef = useRef<number | null>(null)

  const fracAt = (x: number) => {
    const r = w > 0 ? Math.min(1, Math.max(0, x / w)) : 0
    return I18nManager.isRTL ? 1 - r : r
  }
  const move = (x: number) => {
    const fr = fracAt(x)
    dragRef.current = fr
    setDrag(fr)
    onTouch()
  }
  const lift = () => {
    if (dragRef.current != null) onSeek(from + dragRef.current * span)
    dragRef.current = null
    setDrag(null)
  }
  const touch = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0)
    .onBegin((e) => move(e.x))
    .onUpdate((e) => move(e.x))
    .onFinalize(lift)

  const frac = drag ?? Math.min(1, Math.max(0, (time - from) / span))
  const shown = from + frac * span
  const found = scenes.findIndex((sc) => shown < sc.end)
  const sceneHere = drag == null ? at : found < 0 ? scenes.length - 1 : found

  return (
    <View style={{ height: BAR_H }}>
      <View style={f.barText}>
        <Text style={f.barScene} numberOfLines={1}>{scenes[sceneHere]?.title}</Text>
        <Text style={f.barTime}>{clock(shown - from)} / {clock(span)}</Text>
      </View>
      <GestureDetector gesture={touch}>
        <View
          style={f.barHit}
          onLayout={(e) => setW(e.nativeEvent.layout.width)}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="مكان الفيديو"
          accessibilityValue={{ text: `${clock(shown - from)} من ${clock(span)}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => onSeek(Math.min(to, Math.max(from, time + (e.nativeEvent.actionName === 'increment' ? 10 : -10))))}
        >
          <View style={f.barTrack}>
            <View style={[f.barFill, { width: `${frac * 100}%` }]} />
            {scenes.slice(1).map((sc, k) => (
              <View key={k} style={[f.barTick, { start: `${((sc.start - from) / span) * 100}%` }]} />
            ))}
          </View>
          <View style={[f.barThumb, drag != null && f.barThumbOn, { start: `${frac * 100}%` }]} />
        </View>
      </GestureDetector>
    </View>
  )
}

/** A small round glass button. */
function Round({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      <View style={[f.round, active && f.roundOn]}>
        <Icon name={icon} size={18} color={active ? DESERT.ink : GLASS.text} />
      </View>
    </PressableScale>
  )
}

/** A small round button for the panel's footer. */
function Mini({ icon, label, onPress, disabled, active }: {
  icon: IconName
  label: string
  onPress: () => void
  disabled?: boolean
  active?: boolean
}) {
  return (
    <PressableScale onPress={disabled ? () => {} : onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      <View
        style={[f.mini, active && f.miniOn, disabled && f.off]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled, selected: !!active }}
      >
        <Icon name={icon} size={18} color={active ? DESERT.gold : GLASS.text} />
      </View>
    </PressableScale>
  )
}

/** One stop on the wheel. */
const ITEM_H = 60
/** The wheel's curve: a circle this wide, whose nearest point is the middle row. */
const ARC_R = 420
/** Where the curve's nearest point sits, in from the panel's far edge. */
const ARC_X = 22

/** How far a row a given distance from the middle falls back along the curve. */
function recess(dy: number) {
  const d = Math.min(Math.abs(dy), ARC_R)
  return ARC_R - Math.sqrt(ARC_R * ARC_R - d * d)
}

/**
 * The scenes as a wheel turning past a curve, the settings drawer's wheel
 * with scenes for links. The one at the middle is chosen: its number is ringed
 * in gold, its name bold, its line of hint shown; the rest step back along the
 * curve, smaller and fainter. A tap on a row turns it to the middle; a tap on
 * the middle one plays it. It opens turned to the scene now playing.
 */
function SceneWheel({ scenes, current, ended, open, onPick }: {
  scenes: Scene[]
  current: number
  ended: boolean
  open: boolean
  onPick: (k: number) => void
}) {
  const [viewH, setViewH] = useState(0)
  const [centre, setCentre] = useState(current)
  const scrollY = useRef(new RNAnimated.Value(current * ITEM_H)).current
  const listRef = useRef<{ scrollTo: (o: { y: number; animated: boolean }) => void } | null>(null)
  const pad = Math.max(0, (viewH - ITEM_H) / 2)

  const turnTo = (k: number, animated = true) => listRef.current?.scrollTo({ y: k * ITEM_H, animated })
  // Each time the panel opens, it turns to where the video is.
  useEffect(() => {
    if (!open) return
    setCentre(current)
    turnTo(current, false)
  }, [open, current, viewH])

  const hint = (k: number) => {
    if (k === current) return ended ? 'خلص · اضغط تعيده' : 'شغّال دلوقتي'
    return 'اضغط عشان يشتغل'
  }

  return (
    <View style={f.flex} onLayout={(e) => setViewH(e.nativeEvent.layout.height)}>
      {viewH > 0 ? (
        <>
          {/* The curve, and the mark on it where the chosen row sits. */}
          <View
            pointerEvents="none"
            style={[f.arc, { width: ARC_R * 2, height: ARC_R * 2, borderRadius: ARC_R, left: ARC_X - ARC_R * 2, top: viewH / 2 - ARC_R }]}
          />
          <View pointerEvents="none" style={[f.arcMark, { left: ARC_X - 7, top: viewH / 2 - 4 }]} />

          <RNAnimated.ScrollView
            ref={listRef as never}
            showsVerticalScrollIndicator={false}
            snapToInterval={ITEM_H}
            contentOffset={{ x: 0, y: current * ITEM_H }}
            decelerationRate="fast"
            contentContainerStyle={{ paddingVertical: pad }}
            scrollEventThrottle={16}
            onScroll={RNAnimated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              {
                useNativeDriver: true,
                listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
                  const k = Math.max(0, Math.min(scenes.length - 1, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)))
                  setCentre((c) => (c === k ? c : k))
                },
              },
            )}
          >
            {scenes.map((sc, k) => {
              const stops = [-3, -2, -1, 0, 1, 2, 3]
              const input = stops.map((d) => (k + d) * ITEM_H)
              const shift = scrollY.interpolate({ inputRange: input, outputRange: stops.map((d) => recess(d * ITEM_H)), extrapolate: 'clamp' })
              const fade = scrollY.interpolate({ inputRange: input, outputRange: [0.15, 0.35, 0.65, 1, 0.65, 0.35, 0.15], extrapolate: 'clamp' })
              const size = scrollY.interpolate({ inputRange: input, outputRange: [0.82, 0.88, 0.94, 1, 0.94, 0.88, 0.82], extrapolate: 'clamp' })
              const on = k === centre
              const playing = k === current
              return (
                <PressableScale
                  key={k}
                  onPress={() => (on ? onPick(k) : turnTo(k))}
                  haptic="Light"
                  scaleTo={0.97}
                  accessibilityLabel={`المشهد ${k + 1}: ${sc.title}${playing ? '، شغّال دلوقتي' : ''}`}
                >
                  <RNAnimated.View style={[f.stop, { paddingLeft: ARC_X + 14, opacity: fade, transform: [{ translateX: shift }, { scale: size }] }]}>
                    <View style={[f.stopNum, on && f.stopNumOn]}>
                      <Text style={[f.stopNumTxt, on && { color: DESERT.gold }]}>{ar(k + 1)}</Text>
                    </View>
                    <View style={f.stopText}>
                      <Text style={[f.stopLabel, on && f.stopLabelOn]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                        {sc.title}
                      </Text>
                      {on ? <Text style={f.stopHint} numberOfLines={1}>{sc.verse ?? hint(k)}</Text> : null}
                    </View>
                    {playing ? <View style={f.nowDot} /> : null}
                  </RNAnimated.View>
                </PressableScale>
              )
            })}
          </RNAnimated.ScrollView>
        </>
      ) : null}
    </View>
  )
}

/**
 * Keeps the chapter's video on the phone, to watch with no network: a pill
 * in the top bar that downloads, shows how far, and once done offers to
 * delete it and free the space (asked twice, so it is not lost by a slip).
 */
function DownloadPill({ chapter, url }: { chapter: string; url: string }) {
  const saved = useSeerahVideoFiles((s) => s.saved[chapter])
  const progress = useSeerahVideoFiles((s) => s.progress[chapter])
  const error = useSeerahVideoFiles((s) => s.error[chapter])
  const [confirm, setConfirm] = useState(false)
  const have = !!saved && saved.url === url && !!localVideo(chapter, url)

  useEffect(() => {
    if (!confirm) return
    const t = setTimeout(() => setConfirm(false), 4000)
    return () => clearTimeout(t)
  }, [confirm])

  let icon: IconName | null = 'download'
  let label = error ? 'جرّب تاني' : 'تحميل'
  let onPress: () => void = () => { void downloadSeerahVideo(chapter, url) }
  let a11y = 'حمّل الفيديو عشان يشتغل من غير نت'
  let busy = false
  if (progress != null) {
    busy = true
    icon = null
    label = progress >= 0 ? `${ar(Math.round(progress * 100))}٪` : '…'
    onPress = () => cancelSeerahVideo(chapter)
    a11y = 'جاري التحميل، اضغط للإلغاء'
  } else if (have) {
    icon = confirm ? 'trash' : 'check'
    label = confirm ? `امسح ${megabytes(saved!.size)}؟` : 'متحمّل'
    onPress = confirm ? () => { deleteSeerahVideo(chapter); setConfirm(false) } : () => setConfirm(true)
    a11y = confirm ? 'أكّد مسح الفيديو من الموبايل' : 'الفيديو متحمّل على موبايلك، اضغط لمسحه'
  }

  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.94} accessibilityLabel={a11y}>
      <View style={[f.pill, have && !confirm && f.pillDone, confirm && f.pillWarn]}>
        {busy ? <ActivityIndicator size="small" color={GLASS.text} /> : icon ? <Icon name={icon} size={16} color={have && !confirm ? DESERT.ink : GLASS.text} /> : null}
        <Text style={[f.pillTxt, have && !confirm && { color: DESERT.ink }]} numberOfLines={1}>{label}</Text>
      </View>
    </PressableScale>
  )
}

/* ── Without scenes ──────────────────────────────────────────────────── */

function WholePlayer({ player, source, url, index }: {
  player: VideoPlayer
  source: { uri: string } | null
  url: string | undefined
  index: number
}) {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const net = useNoNet(player, source)

  const quiz = !!quizFor(index)
  // Watched to the end: the chapter is marked done, and its questions come next.
  useEffect(() => {
    const sub = player.addListener('playToEnd', () => {
      markDone(index)
      if (quiz) router.replace(`/seerah/quiz?id=${index}` as never)
    })
    return () => sub.remove()
  }, [player, index, quiz, router])

  return (
    <View style={f.screen}>
      <Stack.Screen options={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: '#000000' } }} />
      <StatusBar hidden style="light" />
      {url ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls
          fullscreenOptions={{ enable: false }}
          buttonOptions={{ showSettings: false, showSubtitles: false, showNext: false, showPrevious: false }}
        />
      ) : (
        <Text style={f.empty}>مفيش فيديو للباب ده لسه</Text>
      )}
      {net.offline ? <NoNetOverlay onRetry={net.retry} /> : null}
      <View style={[f.wholeTop, { top: insets.top + 10 }]} pointerEvents="box-none">
        <Round icon="x" label="خروج" onPress={() => router.back()} />
        <View style={f.flex} />
        {url ? <DownloadPill chapter={String(index + 1)} url={url} /> : null}
        {quiz ? <Round icon="bulb" label="الأسئلة على الباب" onPress={() => router.replace(`/seerah/quiz?id=${index}` as never)} /> : null}
      </View>
    </View>
  )
}

const f = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  empty: { color: '#FFFFFF', fontSize: 16, textAlign: 'center' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  full: { alignSelf: 'stretch' },
  off: { opacity: 0.4 },

  wholeTop: { position: 'absolute', start: 14, end: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  chapter: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15 },
  count: { color: GLASS.dim, fontFamily: VINTAGE_FONTS.ui, fontSize: 13 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: GLASS.fill, borderWidth: 1, borderColor: GLASS.edge, alignItems: 'center', justifyContent: 'center' },
  roundOn: { backgroundColor: DESERT.gold, borderColor: DESERT.gold },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 42, paddingHorizontal: 14, borderRadius: 21, backgroundColor: GLASS.fill, borderWidth: 1, borderColor: GLASS.edge },
  pillDone: { backgroundColor: DESERT.gold, borderColor: DESERT.gold },
  pillWarn: { backgroundColor: 'rgba(150,38,26,0.85)', borderColor: 'rgba(255,200,190,0.6)' },
  pillTxt: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 14 },

  bigPlay: { width: 76, height: 76, borderRadius: 38, backgroundColor: GLASS.fill, borderWidth: 1.5, borderColor: GLASS.edge, alignItems: 'center', justifyContent: 'center' },
  menuBtn: { position: 'absolute' },

  barWrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  barText: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  barScene: { flex: 1, color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 14, textAlign: 'left' },
  barTime: { color: GLASS.dim, fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 13 },
  // Taller than the line it holds, so a finger finds it.
  barHit: { height: 20, justifyContent: 'center' },
  barTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,248,232,0.22)' },
  barFill: { position: 'absolute', top: 0, bottom: 0, start: 0, borderRadius: 2, backgroundColor: DESERT.gold },
  barTick: { position: 'absolute', top: -1, width: 2, height: 6, marginStart: -1, borderRadius: 1, backgroundColor: 'rgba(12,8,4,0.75)' },
  barThumb: { position: 'absolute', top: 3, width: 14, height: 14, marginStart: -7, borderRadius: 7, backgroundColor: DESERT.gold, borderWidth: 2, borderColor: GLASS.text },
  barThumbOn: { top: 0, width: 20, height: 20, marginStart: -10, borderRadius: 10 },

  nextWrap: { position: 'absolute', maxWidth: '60%' },
  next: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: 'rgba(255,248,232,0.16)', borderWidth: 1, borderColor: 'rgba(255,248,232,0.35)' },
  nextTxt: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15, flexShrink: 1 },
  nextMark: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 20, lineHeight: 22 },

  scrim: { backgroundColor: '#000000' },
  panel: { position: 'absolute', top: 0, bottom: 0, start: 0, paddingEnd: 14 },
  // Hangs off the panel's open side, over the picture.
  fadeOut: { position: 'absolute', top: 0, bottom: 0, end: -FADE },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  grip: { width: 4, height: 22, borderRadius: 2, backgroundColor: DESERT.gold },
  headTitle: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 20, textAlign: 'left' },
  headSub: { color: GLASS.dim, fontFamily: VINTAGE_FONTS.ui, fontSize: 12, marginTop: 1, textAlign: 'left' },
  closeBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' },

  arc: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(197,154,62,0.5)' },
  arcMark: { position: 'absolute', width: 14, height: 8, borderRadius: 4, backgroundColor: DESERT.gold },
  stop: { height: ITEM_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 12 },
  stopNum: { width: 40, height: 40, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)' },
  stopNumOn: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(197,154,62,0.55)' },
  stopNumTxt: { color: 'rgba(255,248,232,0.7)', fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15 },
  stopText: { flex: 1, alignItems: 'flex-start' },
  stopLabel: { color: 'rgba(255,248,232,0.7)', fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 15, textAlign: 'left' },
  stopLabelOn: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold },
  stopHint: { color: 'rgba(255,248,232,0.6)', fontFamily: VINTAGE_FONTS.ui, fontSize: 11, marginTop: 1, textAlign: 'left' },
  nowDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: DESERT.gold },

  foot: { gap: 10, paddingTop: 8 },
  track: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,248,232,0.16)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: DESERT.gold },
  transport: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  playRing: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: DESERT.gold, backgroundColor: 'rgba(197,154,62,0.12)' },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mini: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.14)' },
  miniOn: { borderColor: DESERT.gold, borderWidth: 1 },
})
