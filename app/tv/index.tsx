import React, { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useEvent } from 'expo'
import { useVideoPlayer, VideoView } from 'expo-video'
import { getLiveTV, type ApiLiveTV } from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { SkeletonList, ErrorState, EmptyState, Stagger } from '@/components/ui'
import { CoverListPage, GlassRow } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { NoNetOverlay, useNoNet } from '@/components/NoNet'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const LIVE_COVER = require('../../assets/live.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The live channels — قناة القرآن الكريم and قناة السنة النبوية — in the
 * cover look the other list pages wear: the Haram pinned at the top, the
 * channels as glass rows over its blur. Tapping a channel plays it right
 * there, in the cover's place; tapping it again stops it and the picture
 * comes back.
 */
export default function LiveTVScreen() {
  const { colors } = useTokens()
  const insets = useSafeAreaInsets()
  const audio = usePlayer()

  const [channels, setChannels] = useState<ApiLiveTV[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  /** The channel playing in the cover, if any. */
  const [current, setCurrent] = useState<ApiLiveTV | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getLiveTV('ar')
      .then(setChannels)
      .catch(() => setError('تعذّر تحميل القنوات'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  // One player for the page; a channel is swapped into it.
  const video = useVideoPlayer(null, (p) => {
    p.loop = false
    // Like the radio: carries on, as sound, when the phone is locked or
    // another app is opened, with its controls in the notification shade.
    p.staysActiveInBackground = true
    p.showNowPlayingNotification = true
  })
  const { status } = useEvent(video, 'statusChange', { status: video.status })
  const net = useNoNet(video, current?.url ? { uri: current.url, metadata: { title: current.name ?? 'بث مباشر', artist: 'بث مباشر' } } : null)

  const watch = (ch: ApiLiveTV) => {
    if (!ch.url) return
    if (current?.url === ch.url) {
      // The same channel again: stop, and let the picture come back.
      video.pause()
      setCurrent(null)
      return
    }
    // Video and recitation must never sound together.
    if (audio.playing) audio.toggle()
    // The channel's name is what the lock screen and the shade show.
    video.replace({ uri: ch.url, metadata: { title: ch.name ?? 'بث مباشر', artist: 'بث مباشر' } })
    video.play()
    setCurrent(ch)
  }

  // Leaving the page stops the broadcast.
  useEffect(() => () => { try { video.pause() } catch { /* released */ } }, [video])

  const hero = current ? (
    <View style={[s.stage, { paddingTop: insets.top + 56 }]}>
      <VideoView
        player={video}
        style={s.video}
        contentFit="contain"
        nativeControls
        fullscreenOptions={{ enable: true }}
        allowsPictureInPicture
      />
      {net.offline ? <NoNetOverlay onRetry={net.retry} /> : status === 'loading' ? (
        <View style={s.loading} pointerEvents="none">
          <ActivityIndicator color="#FFFFFF" size="large" />
        </View>
      ) : null}
      <View style={s.nowRow} pointerEvents="none">
        <View style={[s.dot, { backgroundColor: colors.error }]} />
        <Text style={s.nowTxt}>{current.name ?? 'بث مباشر'}</Text>
      </View>
    </View>
  ) : undefined

  const LiveBadge = ({ on }: { on: boolean }) => (
    <View style={[s.badge, { backgroundColor: alpha(colors.error, on ? 0.9 : 0.16) }]}>
      {on ? (
        <Icon name="x" size={11} color="#FFFFFF" />
      ) : (
        <View style={[s.dot, { backgroundColor: colors.error }]} />
      )}
      <Text style={[s.badgeText, { color: on ? '#FFFFFF' : colors.error }]}>{on ? 'إيقاف' : 'مباشر'}</Text>
    </View>
  )

  return (
    <CoverListPage
      cover={LIVE_COVER}
      title="البث المباشر"
      meta={channels.length ? `${toArabicNum(channels.length)} قناة على الهوا` : 'القرآن الكريم والسنة النبوية'}
      heroMedia={hero}
      data={loading || error ? [] : channels}
      keyExtractor={(item, i) => String(item.id ?? i)}
      extraData={current}
      renderItem={({ item, index }) => {
        const on = current?.url === item.url
        return (
          <Stagger index={index}>
            <GlassRow
              title={item.name ?? 'قناة'}
              subtitle={on ? 'شغّالة فوق دلوقتي' : 'اضغط تشغّلها فوق'}
              active={on}
              leading={
                <View style={[s.icon, { backgroundColor: alpha(colors.error, on ? 0.28 : 0.16) }]}>
                  <Icon name={on ? 'pause' : 'liveTv'} size={20} color={colors.error} />
                </View>
              }
              trailing={<LiveBadge on={on} />}
              onPress={() => watch(item)}
            />
          </Stagger>
        )
      }}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      ListEmptyComponent={
        loading ? (
          <SkeletonList count={2} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : (
          <EmptyState icon="live" title="لا تتوفر قنوات حاليًا" hint="حاول مرة أخرى بعد قليل." />
        )
      }
    />
  )
}

const s = StyleSheet.create({
  sep: { height: 10 },
  // Black behind the picture, the video kept whole (16:9) under the back button.
  stage: { flex: 1, backgroundColor: '#000000', paddingBottom: 30 },
  video: { flex: 1 },
  loading: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  nowRow: { position: 'absolute', left: 16, right: 16, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  nowTxt: { flexShrink: 1, color: '#FFFFFF', fontSize: 13, fontWeight: '700', textAlign: 'left' },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
})
