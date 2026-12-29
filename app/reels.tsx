import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator, FlatList, Image, Pressable, Share, StyleSheet, Text, View,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native'
import { useEvent } from 'expo'
import { LinearGradient } from 'expo-linear-gradient'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { NoNetOverlay, useNoNet } from '@/components/NoNet'
import { PressableScale } from '@/components/PressableScale'
import { usePlayer } from '@/contexts/PlayerContext'
import { askDownload } from '@/downloadConsent'
import { toArabicNum } from '@/memorizeMap'
import { reelVideo, useReels, type Reel } from '@/reels'
import { canSaveReels, deleteReel, downloadReel, posterOf, reelToShare, savedReelVideo, stopReel, useReelFiles } from '@/services/reelFiles'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** expo-sharing on demand, as the posts load it: where it is missing, the link goes instead. */
function loadSharing(): typeof import('expo-sharing') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as typeof import('expo-sharing')
  } catch {
    return null
  }
}

/**
 * The reels, a screen each: swiped up to the next, each playing as it comes
 * into place and over again when it ends. After the last comes the first
 * again, so the swiping never stops. Opens on `file`.
 */
export default function ReelsScreen() {
  return (
    <ThemeScope mode="dark">
      <Stack.Screen options={{ contentStyle: { backgroundColor: '#000000' } }} />
      <StatusBar style="light" />
      <Reels />
    </ThemeScope>
  )
}

function Reels() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const audio = usePlayer()
  const { file } = useLocalSearchParams<{ file?: string }>()
  const markSeen = useReels((s) => s.markSeen)
  // As it was on opening: a list arriving meanwhile must not move the reel being watched.
  const [reels] = useState(() => useReels.getState().reels)
  const first = Math.max(0, reels.findIndex((r) => r.file === file))
  const [at, setAt] = useState(first)
  // The reels over and over: another round is laid down before the last one runs out.
  const [rounds, setRounds] = useState(2)
  const rows = useMemo(
    () => (reels.length > 1 ? Array.from({ length: rounds }, () => reels).flat() : reels),
    [reels, rounds],
  )
  useEffect(() => {
    if (reels.length > 1 && at >= rows.length - reels.length) setRounds((n) => n + 1)
  }, [at, rows.length, reels.length])
  // Measured, not asked of the window, which on Android may leave out the bars.
  const [size, setSize] = useState({ w: 0, h: 0 })

  // The recitation never sounds over a reel.
  useEffect(() => { if (audio.playing) audio.toggle() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const now = rows[at]?.file
  useEffect(() => { if (now) markSeen(now) }, [now, markSeen])

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!size.h) return
    const i = Math.round(e.nativeEvent.contentOffset.y / size.h)
    setAt(Math.min(rows.length - 1, Math.max(0, i)))
  }, [size.h, rows.length])

  return (
    <View
      style={s.screen}
      onLayout={(e) => setSize({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}
    >
      {size.h && reels.length ? (
        <FlatList
          // The rows are the screen's height: a new height is a new list, back on the same reel.
          key={size.h}
          data={rows}
          keyExtractor={(r, index) => `${index}-${r.file}`}
          renderItem={({ item, index }) => (
            // The one after is readied ahead, so a swipe finds it playing. No more: a cheap phone has few decoders.
            <Page reel={item} w={size.w} h={size.h} active={index === at} ready={index === at || index === at + 1} />
          )}
          extraData={at}
          getItemLayout={(_, index) => ({ length: size.h, offset: size.h * index, index })}
          initialScrollIndex={at}
          pagingEnabled
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
        />
      ) : null}
      {!reels.length ? <Empty /> : null}
      <View style={[s.close, { top: insets.top + 8 }]}>
        <Round icon="x" label="خروج" onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as never))} />
      </View>
    </View>
  )
}

function Empty() {
  const { colors, typography } = useTokens()
  return <Text style={[s.empty, { color: colors.textPrimary, fontSize: typography.body }]}>مفيش ريلز دلوقتي</Text>
}

function Page({ reel, w, h, active, ready }: { reel: Reel; w: number; h: number; active: boolean; ready: boolean }) {
  return (
    <View style={{ width: w, height: h }}>
      {ready
        ? <Playing reel={reel} w={w} h={h} active={active} />
        : <Image source={{ uri: posterOf(reel) }} style={{ width: w, height: h }} resizeMode="contain" />}
    </View>
  )
}

function Playing({ reel, w, h, active }: { reel: Reel; w: number; h: number; active: boolean }) {
  const { colors, spacing, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const muted = useReels((s) => s.muted)
  const toggleMuted = useReels((s) => s.toggleMuted)
  const [paused, setPaused] = useState(false)
  const [drawn, setDrawn] = useState(false)

  // From the phone if it was there on opening: one that lands midway must not start the reel over.
  const kept = useReelFiles((s) => s.saved[reel.file] != null)
  const [local, setLocal] = useState(() => savedReelVideo(reel))
  useEffect(() => { if (!kept) setLocal(null) }, [kept])
  const source = useMemo(() => ({ uri: local ?? reelVideo(reel) }), [local, reel])
  const player = useVideoPlayer(source, (p) => {
    p.loop = true
    p.timeUpdateEventInterval = 0.25
  })
  // Only the one on screen asks after the net, and starts again once it is back.
  const net = useNoNet(player, active ? source : null)
  const { status } = useEvent(player, 'statusChange', { status: player.status })
  const { currentTime } = useEvent(player, 'timeUpdate', {
    currentTime: 0, currentLiveTimestamp: null, currentOffsetFromLive: null, bufferedPosition: 0,
  })

  useEffect(() => { player.muted = muted }, [player, muted])
  useEffect(() => {
    if (active && !paused) player.play()
    else player.pause()
  }, [player, active, paused])
  // Swiped away: from its start, and playing, when it is come back to.
  useEffect(() => {
    if (active) return
    setPaused(false)
    player.currentTime = 0
  }, [player, active])

  const done = reel.seconds ? Math.min(1, currentTime / reel.seconds) : 0

  return (
    <View style={s.fill}>
      <VideoView
        player={player}
        style={{ width: w, height: h }}
        contentFit="contain"
        nativeControls={false}
        // A surface of its own does not move with the list on Android.
        surfaceType="textureView"
        onFirstFrameRender={() => setDrawn(true)}
      />
      {/* The poster until the first frame, so a reel never opens on black. */}
      {drawn ? null : <Image source={{ uri: posterOf(reel) }} style={[s.over, { width: w, height: h }]} resizeMode="contain" />}

      <Pressable
        style={s.cover}
        onPress={() => setPaused((p) => !p)}
        accessibilityRole="button"
        accessibilityLabel={paused ? 'تشغيل' : 'إيقاف مؤقت'}
      >
        {paused ? <Icon name="play" size={56} color={colors.textPrimary} />
          : active && status === 'loading' ? <ActivityIndicator size="large" color={colors.textPrimary} /> : null}
      </Pressable>

      <LinearGradient
        pointerEvents="none"
        colors={['transparent', alpha('#000000', 0.75)]}
        style={[s.foot, { height: 220 + insets.bottom }]}
      />
      <View pointerEvents="box-none" style={[s.info, { paddingHorizontal: spacing.md, paddingBottom: insets.bottom + spacing.md, gap: spacing.md }]}>
        <View style={s.words} pointerEvents="none">
          <Text numberOfLines={3} style={[s.text, { color: colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.bodyLarge, lineHeight: 30 }]}>{reel.title}</Text>
          {reel.note ? <Text numberOfLines={1} style={[s.text, { color: colors.textSecondary, fontFamily: typography.arabicUI, fontSize: typography.body, lineHeight: 24 }]}>{reel.note}</Text> : null}
        </View>
        <View style={{ gap: spacing.md }}>
          <Round icon={muted ? 'volumeOff' : 'volumeHigh'} label={muted ? 'تشغيل الصوت' : 'كتم الصوت'} onPress={toggleMuted} />
          {canSaveReels() ? <SaveButton reel={reel} /> : null}
          <ShareButton reel={reel} active={active} />
        </View>
      </View>
      <View pointerEvents="none" style={[s.track, { bottom: insets.bottom, backgroundColor: alpha('#FFFFFF', 0.25) }]}>
        <View style={{ height: 2, width: `${done * 100}%`, backgroundColor: colors.textPrimary }} />
      </View>
      {active && net.offline ? <NoNetOverlay onRetry={net.retry} /> : null}
    </View>
  )
}

/** Keeps the reel on the phone: how far it is while it arrives (a tap stops it), and ✓ once there. */
function SaveButton({ reel }: { reel: Reel }) {
  const kept = useReelFiles((s) => s.saved[reel.file] != null)
  const progress = useReelFiles((s) => s.progress[reel.file])

  const save = async () => {
    if (!await askDownload({ what: 'الريل ده', url: reelVideo(reel) })) return
    if (await downloadReel(reel) === 'failed') {
      showAlert('التحميل ما كملش', 'اتأكد من النت ومن المساحة الفاضية، وجرّب تاني.')
    }
  }
  const remove = () => showAlert('حذف الريل من الموبايل؟', 'هتفضل تقدر تشوفه بالنت، وتحمّله تاني في أي وقت.', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'حذف', style: 'destructive', onPress: () => deleteReel(reel.file) },
  ])

  if (progress != null) {
    return <Round icon="x" text={`${toArabicNum(Math.floor(progress * 100))}٪`} label="إيقاف التحميل" onPress={() => stopReel(reel.file)} />
  }
  return kept
    ? <Round icon="check" label="متحمّل، اضغط لحذفه من الموبايل" onPress={remove} />
    : <Round icon="download" label="تحميل الريل عشان يشتغل من غير نت" onPress={save} />
}

/**
 * Sends the video itself, so WhatsApp and the rest get a video and not a
 * link. One not on the phone is fetched first: how far it is, and a tap stops it.
 */
function ShareButton({ reel, active }: { reel: Reel; active: boolean }) {
  const [progress, setProgress] = useState<number | null>(null)
  const ctl = useRef<AbortController | null>(null)
  // Swiped past, or left: the sheet must not come up over something else.
  useEffect(() => { if (!active) ctl.current?.abort() }, [active])
  useEffect(() => () => ctl.current?.abort(), [])

  const share = async () => {
    if (ctl.current) return
    const mine = ctl.current = new AbortController()
    try {
      const Sharing = canSaveReels() ? loadSharing() : null
      if (!Sharing || !(await Sharing.isAvailableAsync())) {
        await Share.share({ message: `${reel.title}\n${reelVideo(reel)}\n\n— رفيق المسلم` })
        return
      }
      if (!savedReelVideo(reel)) setProgress(0)
      const uri = await reelToShare(reel, mine.signal, setProgress)
      if (mine.signal.aborted) return
      setProgress(null)
      await Sharing.shareAsync(uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4', dialogTitle: 'مشاركة الريل' })
    } catch {
      if (!mine.signal.aborted) showAlert('المشاركة ما كملتش', 'اتأكد من النت ومن المساحة الفاضية، وجرّب تاني.')
    } finally {
      ctl.current = null
      setProgress(null)
    }
  }

  return progress != null
    ? <Round icon="x" text={`${toArabicNum(Math.floor(progress * 100))}٪`} label="إيقاف تجهيز الفيديو" onPress={() => ctl.current?.abort()} />
    : <Round icon="share" label="مشاركة الفيديو" onPress={share} />
}

/** A round button over the picture; `text` is said in the icon's place. */
function Round({ icon, text, label, onPress }: { icon: IconName; text?: string; label: string; onPress: () => void }) {
  const { colors, radius, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      <View style={[s.round, { borderRadius: radius.full, backgroundColor: alpha('#000000', 0.45) }]}>
        {text
          ? <Text style={{ color: colors.textPrimary, fontSize: typography.caption }}>{text}</Text>
          : <Icon name={icon} size={20} color={colors.textPrimary} />}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  fill: { flex: 1 },
  over: { position: 'absolute', top: 0, start: 0 },
  cover: { position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', start: 12 },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  foot: { position: 'absolute', bottom: 0, start: 0, end: 0 },
  info: { position: 'absolute', bottom: 0, start: 0, end: 0, flexDirection: 'row', alignItems: 'flex-end' },
  words: { flex: 1 },
  text: { textAlign: 'left', writingDirection: 'rtl' },
  track: { position: 'absolute', start: 0, end: 0, height: 2, flexDirection: 'row' },
  empty: { textAlign: 'center' },
})
