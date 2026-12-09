import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BlurView } from 'expo-blur'
import { useEvent } from 'expo'
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video'
import Animated, {
  FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, Easing,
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

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

/** The floating controls: dark glass over the picture, edged in the desert's gold. */
const GLASS = {
  fill: 'rgba(24,17,10,0.58)',
  edge: 'rgba(232,196,110,0.45)',
  text: DESERT.onGold,
  dim: 'rgba(255,248,232,0.72)',
  shade: 'rgba(12,8,4,0.86)',
} as const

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
 * one scene plays and stops at its end, and the reader moves on with the
 * buttons floating over the picture. Without scenes it plays whole, with the
 * player's own controls.
 */
export default function SeerahVideoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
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
 * when a scene ends a small capsule offers the next one, and everything else —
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
  /** Fit: the whole picture with bars; fill: the screen covered, the sides cut. */
  const [fill, setFill] = useState(false)
  const scene = scenes[at]
  const last = at === scenes.length - 1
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
  const panelW = Math.min(360, Math.round(width * 0.46))
  const open = useSharedValue(0)
  useEffect(() => { open.value = withTiming(menu ? 1 : 0, { duration: reduced ? 0 : 280, easing: Easing.out(Easing.cubic) }) }, [menu, reduced])
  // Transforms are not mirrored by RTL: a positive x pushes the panel off the right edge.
  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - open.value) * (panelW + 24) }] }))
  const scrimStyle = useAnimatedStyle(() => ({ opacity: open.value }))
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

  /** Plays one scene from its start. */
  const playScene = useCallback((k: number) => {
    const sc = scenes[k]
    live.current = { at: k, armed: false }
    resume.current = false
    setAt(k)
    setEnded(false)
    setProgress(0)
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
      setProgress(Math.min(1, Math.max(0, (t - sc.start) / (sc.end - sc.start))))
      if (t >= sc.end - 0.08) {
        live.current.armed = false
        player.pause()
        setProgress(1)
        setEnded(true)
        if (live.current.at === scenes.length - 1) markDone(index)
      }
    })
    return () => sub.remove()
  }, [player, scenes, index])

  /** A tap on the picture: show the menu button first, then play or pause. */
  const onVideoPress = () => {
    if (ended) { bump(); return }
    if (!showMenuBtn) { bump(); return }
    if (isPlaying) player.pause()
    else { player.play(); bump() }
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
        <Animated.View entering={reduced ? undefined : FadeIn.duration(200)} style={f.center} pointerEvents="box-none">
          <PressableScale onPress={togglePlay} haptic="Light" scaleTo={0.92} accessibilityLabel="تشغيل">
            <View style={f.bigPlay}><Icon name="play" size={34} color={GLASS.text} /></View>
          </PressableScale>
        </Animated.View>
      ) : null}

      {/* The menu button, top right. */}
      {showMenuBtn && !menu ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(200)} exiting={reduced ? undefined : FadeOut.duration(200)} style={[f.menuBtn, { top: 14, start: edge.start }]}>
          <Round icon="menu" label="القائمة والمشاهد" onPress={openMenu} />
        </Animated.View>
      ) : null}

      {/* The scene is over: a small capsule to the next one. */}
      {ended && !menu ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(260)} style={[f.nextWrap, { bottom: Math.max(16, insets.bottom) + 4, end: edge.end }]}>
          <PressableScale
            onPress={last ? () => router.back() : () => playScene(at + 1)}
            haptic="Medium"
            scaleTo={0.94}
            accessibilityLabel={last ? 'خلّصت الباب' : `المشهد التالي: ${scenes[at + 1].title}`}
          >
            <View style={f.next}>
              {last ? <Icon name="check" size={16} color={GLASS.text} /> : null}
              <Text style={f.nextTxt} numberOfLines={1}>{last ? 'خلّصت' : scenes[at + 1].title}</Text>
              {!last ? <Text style={f.nextMark}>‹</Text> : null}
            </View>
          </PressableScale>
        </Animated.View>
      ) : null}

      {/* The side panel and the shade behind it. */}
      <Animated.View style={[StyleSheet.absoluteFill, f.scrim, scrimStyle]} pointerEvents={menu ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} accessibilityLabel="اقفل القائمة" />
      </Animated.View>
      <Animated.View style={[f.panel, { width: panelW }, panelStyle]} pointerEvents={menu ? 'auto' : 'none'} accessibilityViewIsModal={menu}>
        <BlurView intensity={55} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, f.panelTint]} />
        <View style={[f.panelHead, { paddingStart: Math.max(16, insets.right) }]}>
          <View style={f.flex}>
            <Text style={f.chapter} numberOfLines={1}>{SEERAH[index]?.title}</Text>
            <Text style={f.count}>المشهد {ar(at + 1)} من {ar(scenes.length)}</Text>
          </View>
          <Round icon="x" label="اقفل القائمة" onPress={closeMenu} />
        </View>

        <ScrollView contentContainerStyle={[f.panelBody, { paddingStart: Math.max(16, insets.right), paddingBottom: Math.max(16, insets.bottom) }]} showsVerticalScrollIndicator={false}>
          <View style={f.nowRow}>
            <Text style={f.nowTitle} numberOfLines={1}>{scene.title}</Text>
            {scene.verse ? <Text style={f.verseFrom}>{scene.verse}</Text> : null}
          </View>
          <View style={f.track}><View style={[f.fill, { width: `${progress * 100}%` }]} /></View>

          <View style={f.row}>
            <SideButton icon="arrowRight" label="السابق" disabled={at === 0} onPress={() => playScene(at - 1)} />
            <SideButton icon={ended ? 'repeat' : isPlaying ? 'pause' : 'play'} label={ended ? 'أعد' : isPlaying ? 'إيقاف' : 'تشغيل'} onPress={togglePlay} />
            <SideButton icon="arrowLeft" label="التالي" disabled={last} onPress={() => playScene(at + 1)} />
          </View>
          {scene.verse ? (
            <SideButton row icon="headphones" label="اسمع الآية مرة أخرى" onPress={() => playScene(at)} />
          ) : null}

          <Text style={f.section}>المشاهد</Text>
          {scenes.map((sc, k) => {
            const on = k === at
            return (
              <Pressable
                key={k}
                onPress={() => playScene(k)}
                style={[f.chip, on && f.chipOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`المشهد ${k + 1}: ${sc.title}`}
              >
                <Text style={[f.chipNum, on && f.chipNumOn]}>{ar(k + 1)}</Text>
                <Text style={[f.chipTxt, on && f.chipTxtOn]} numberOfLines={1}>{sc.title}</Text>
              </Pressable>
            )
          })}

          <View style={[f.row, f.tools]}>
            <DownloadPill chapter={String(index + 1)} url={url} />
            <Round icon="expand" label={fill ? 'الصورة كاملة' : 'ملء الشاشة'} active={fill} onPress={() => setFill((v) => !v)} />
          </View>
          <SideButton row icon="home" label="خروج من الفيديو" onPress={() => router.back()} />
        </ScrollView>
      </Animated.View>

      {net.offline ? <NoNetOverlay onRetry={net.retry} /> : null}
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

/** A glass button in the side panel: icon over words, or `row` for icon beside them. */
function SideButton({ icon, label, onPress, disabled, row }: {
  icon: IconName
  label: string
  onPress: () => void
  disabled?: boolean
  row?: boolean
}) {
  return (
    <View style={[row ? f.full : f.flex, disabled && f.off]}>
      <PressableScale onPress={disabled ? () => {} : onPress} haptic="Light" scaleTo={0.96}>
        <View
          style={[f.btn, row && f.btnRow]}
          accessibilityRole="button"
          accessibilityState={{ disabled: !!disabled }}
          accessibilityLabel={label}
        >
          <Icon name={icon} size={20} color={GLASS.text} />
          <Text style={f.btnTxt} numberOfLines={1}>{label}</Text>
        </View>
      </PressableScale>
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

  // Watched to the end: the chapter is marked done.
  useEffect(() => {
    const sub = player.addListener('playToEnd', () => markDone(index))
    return () => sub.remove()
  }, [player, index])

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
      </View>
    </View>
  )
}

const f = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  empty: { color: '#FFFFFF', fontSize: 16, textAlign: 'center' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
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

  nextWrap: { position: 'absolute', maxWidth: '60%' },
  next: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: 'rgba(255,248,232,0.16)', borderWidth: 1, borderColor: 'rgba(255,248,232,0.35)' },
  nextTxt: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15, flexShrink: 1 },
  nextMark: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 20, lineHeight: 22 },

  scrim: { backgroundColor: 'rgba(0,0,0,0.35)' },
  panel: { position: 'absolute', top: 0, bottom: 0, start: 0, overflow: 'hidden', borderEndWidth: 1, borderColor: GLASS.edge },
  panelTint: { backgroundColor: 'rgba(24,17,10,0.55)' },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 14, paddingEnd: 14, paddingBottom: 10, borderBottomWidth: 1, borderColor: 'rgba(232,196,110,0.22)' },
  panelBody: { paddingTop: 12, paddingEnd: 14, gap: 10 },
  nowRow: { gap: 2 },
  nowTitle: { color: GLASS.text, fontFamily: VINTAGE_FONTS.amiriBold, fontSize: 22, lineHeight: 34, textAlign: 'left' },
  verseFrom: { color: DESERT.gold, fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 13, textAlign: 'left' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,248,232,0.22)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: DESERT.gold },
  section: { color: GLASS.dim, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 13, marginTop: 6, textAlign: 'left' },
  tools: { alignItems: 'center', marginTop: 6 },

  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingStart: 6, paddingEnd: 14, borderRadius: 22, backgroundColor: 'rgba(255,248,232,0.08)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.3)' },
  chipOn: { backgroundColor: DESERT.gold, borderColor: DESERT.gold },
  chipNum: { width: 30, height: 30, borderRadius: 15, textAlign: 'center', textAlignVertical: 'center', lineHeight: 30, backgroundColor: 'rgba(255,248,232,0.14)', color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 14, overflow: 'hidden' },
  chipNumOn: { backgroundColor: DESERT.onGold, color: DESERT.ink },
  chipTxt: { flex: 1, color: GLASS.text, fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 14, textAlign: 'left' },
  chipTxtOn: { color: DESERT.ink },

  row: { flexDirection: 'row', gap: 8 },
  btn: { minHeight: 56, borderRadius: 16, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: 'rgba(255,248,232,0.08)', borderWidth: 1, borderColor: GLASS.edge },
  btnRow: { flexDirection: 'row', gap: 8, minHeight: 48 },
  btnTxt: { color: GLASS.text, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 14 },
})
