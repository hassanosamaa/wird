import React, { useEffect, useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Stack, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useVideoPlayer, VideoView } from 'expo-video'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { NoNetOverlay, useNoNet } from '@/components/NoNet'
import { useVideoPlace } from '@/hooks/useVideoPlace'
import { usePlayer } from '@/contexts/PlayerContext'
import { dailyPlan, useDailyVideo } from '@/dailyVideo'

/**
 * The day's video on the whole screen, playing from the moment it opens —
 * no page around it first. Only today's: the days gone are not offered.
 */
export default function DailyPlayScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const audio = usePlayer()
  const file = useDailyVideo((s) => s.file)
  const markSeen = useDailyVideo((s) => s.markSeen)
  const plan = dailyPlan(file)
  const shown = plan.today ? { item: plan.today, day: plan.dayNo } : null

  const video = shown?.item.video
  const source = useMemo(() => (video ? { uri: video } : null), [video])
  const player = useVideoPlayer(source, (p) => {
    p.loop = false
    p.play()
  })
  const net = useNoNet(player, source)
  useVideoPlace(player, video)

  useEffect(() => {
    markSeen()
    // The recitation never sounds over the video.
    if (audio.playing) audio.toggle()
    return () => { try { player.pause() } catch { /* already released */ } }
  }, [])

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ animation: 'fade', contentStyle: { backgroundColor: '#000000' } }} />
      <StatusBar hidden style="light" />
      {shown ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          nativeControls
          fullscreenOptions={{ enable: false }}
          // Only play and the seek bar: no speed or settings button.
          buttonOptions={{ showSettings: false, showSubtitles: false, showNext: false, showPrevious: false }}
        />
      ) : (
        <Text style={s.empty}>مفيش فيديو النهارده</Text>
      )}
      {net.offline ? <NoNetOverlay onRetry={net.retry} /> : null}

      {/* Out, small in the corner over the picture. */}
      <View style={[s.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="خروج">
          <View style={s.btn}><Icon name="x" size={18} color="#FFFFFF" /></View>
        </PressableScale>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  flex: { flex: 1 },
  empty: { color: '#FFFFFF', fontSize: 16, textAlign: 'center' },
  top: { position: 'absolute', start: 12, end: 12, flexDirection: 'row', alignItems: 'center' },
  btn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
})
