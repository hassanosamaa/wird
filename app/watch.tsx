import React, { useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator, Image, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useVideoPlayer, VideoView } from 'expo-video'
import { useEvent } from 'expo'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { NoNetOverlay, useNoNet } from '@/components/NoNet'
import { useVideoPlace } from '@/hooks/useVideoPlace'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/**
 * In-app video surface for live TV (HLS) and recitation clips (mp4).
 * Nothing here opens an external browser.
 */
export default function WatchScreen() {
  const { url, title, live, poster } = useLocalSearchParams<{
    url: string
    title?: string
    live?: string
    poster?: string
  }>()

  const audio = usePlayer()
  const { colors, radius, shadows, typography } = useTokens()
  const { width } = useWindowDimensions()

  const isLive = live === '1'
  const [stalled, setStalled] = useState(false)

  const source = useMemo(() => (url ? { uri: url } : null), [url])
  const player = useVideoPlayer(source, (p) => {
    p.loop = false
    // Keep playing when the user backgrounds the app, like the radio does,
    // with its controls in the notification shade.
    p.staysActiveInBackground = true
    p.showNowPlayingNotification = true
    p.play()
  })

  // Video and recitation must never sound together.
  useEffect(() => {
    if (audio.playing) audio.toggle()
    // Only on mount: pausing again later would fight the user.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const net = useNoNet(player, source)
  useVideoPlace(player, isLive ? null : url)

  // useEvent seeds from the initial value, so this is never null.
  const { status, error } = useEvent(player, 'statusChange', {
    status: player.status,
  })

  // A live stream can stall without erroring; surface that after a grace period.
  useEffect(() => {
    if (status !== 'loading') { setStalled(false); return }
    const t = setTimeout(() => setStalled(true), 12_000)
    return () => clearTimeout(t)
  }, [status])

  if (!url) {
    return (
      <Screen>
        <ScreenHeader title={title || 'مشاهدة'} />
        <EmptyState icon="x" tone="error" title="لا يوجد رابط للتشغيل" />
      </Screen>
    )
  }

  // 16:9 stage, capped so the controls stay reachable on tall phones.
  const stageWidth = width
  const stageHeight = Math.round(stageWidth * 9 / 16)

  return (
    <Screen pattern={false}>
      <ScreenHeader
        title={title || (isLive ? 'بث مباشر' : 'فيديو')}
        subtitle={isLive ? 'على الهواء' : undefined}
        right={
          isLive ? (
            <View
              style={[
                s.liveBadge,
                { backgroundColor: alpha(colors.error, 0.14), borderRadius: radius.sm },
              ]}
            >
              <View style={[s.liveDot, { backgroundColor: colors.error }]} />
              <Text style={[s.liveText, { color: colors.error }]}>مباشر</Text>
            </View>
          ) : undefined
        }
      />

      {/* Video stage */}
      <View style={[s.stage, { width: stageWidth, height: stageHeight }]}>
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls
          fullscreenOptions={{ enable: true }}
          allowsPictureInPicture
        />

        {/* Thumbnail stands in until the first frame is ready */}
        {poster && status !== 'readyToPlay' ? (
          <Image
            source={{ uri: poster }}
            style={s.poster}
            resizeMode="cover"
          />
        ) : null}

        {/* Buffering / error overlays sit above the native controls' backdrop */}
        {net.offline ? <NoNetOverlay onRetry={net.retry} /> : status === 'loading' ? (
          <View style={[s.overlay, { backgroundColor: alpha('#000000', 0.45) }]}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={s.overlayText}>
              {stalled ? 'البث بطيء… ما زال يحاول' : isLive ? 'جارٍ الاتصال بالبث…' : 'جارٍ التحميل…'}
            </Text>
          </View>
        ) : null}

        {status === 'error' && !net.offline ? (
          <View style={[s.overlay, { backgroundColor: alpha('#000000', 0.7) }]}>
            <Icon name="x" size={32} color={colors.error} />
            <Text style={s.overlayText}>تعذّر تشغيل هذا المقطع</Text>
            {error?.message ? (
              <Text style={s.overlaySub}>{error.message}</Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Details */}
      <View style={s.body}>
        <SurfaceCard padding={16}>
          <Text
            style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
          >
            {title || (isLive ? 'بث مباشر' : 'فيديو')}
          </Text>
          <Text style={[s.hint, { color: colors.textSecondary }]}>
            {isLive
              ? 'بث مباشر على مدار الساعة. اضغط على زر ملء الشاشة لعرض أوسع.'
              : 'يمكنك عرض الفيديو بملء الشاشة أو تصغيره ومتابعة التصفح.'}
          </Text>
        </SurfaceCard>
      </View>
    </Screen>
  )
}

const s = StyleSheet.create({
  stage: { backgroundColor: '#000' },
  poster: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    pointerEvents: 'none',
  },
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  overlayText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', textAlign: 'center' },
  overlaySub: { color: 'rgba(255,255,255,0.7)', fontSize: 11, textAlign: 'center' },
  body: { padding: 16, gap: 10 },
  title: { fontWeight: '700', textAlign: 'start' },
  hint: { fontSize: 12, marginTop: 6, textAlign: 'start', lineHeight: 20 },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontSize: 11, fontWeight: '700' },
})
