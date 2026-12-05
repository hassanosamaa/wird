import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useVideoPlayer, VideoView } from 'expo-video'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { usePlayer } from '@/contexts/PlayerContext'
import { dailyPlan, useDailyVideo } from '@/dailyVideo'
import { toArabicNum } from '@/achievements/tracks'

/**
 * The day's video on the whole screen, playing from the moment it opens —
 * no page around it first. `day` picks an earlier one; none is today's.
 */
export default function DailyPlayScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { day } = useLocalSearchParams<{ day?: string }>()
  const audio = usePlayer()
  const file = useDailyVideo((s) => s.file)
  const markSeen = useDailyVideo((s) => s.markSeen)
  const plan = dailyPlan(file)
  const wanted = Number(day)
  const shown = wanted ? plan.past.find((p) => p.day === wanted) ?? null : plan.today ? { item: plan.today, day: plan.dayNo } : null

  const player = useVideoPlayer(shown ? { uri: shown.item.video } : null, (p) => {
    p.loop = false
    p.play()
  })

  useEffect(() => {
    if (!wanted) markSeen()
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

      {/* Out, and the days before, small in the corners over the picture. */}
      <View style={[s.top, { top: insets.top + 8 }]} pointerEvents="box-none">
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="خروج">
          <View style={s.btn}><Icon name="x" size={18} color="#FFFFFF" /></View>
        </PressableScale>
        <View style={s.flex} />
        {plan.past.length ? (
          <PressableScale onPress={() => router.replace('/daily-video' as never)} haptic="Light" scaleTo={0.94}>
            <View style={[s.btn, s.pill]}>
              <Text style={s.pillTxt}>اللي فات</Text>
            </View>
          </PressableScale>
        ) : null}
      </View>
      {shown && wanted ? <Text style={[s.day, { bottom: insets.bottom + 70 }]}>فيديو اليوم {toArabicNum(shown.day)}</Text> : null}
    </View>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000', justifyContent: 'center' },
  flex: { flex: 1 },
  empty: { color: '#FFFFFF', fontSize: 16, textAlign: 'center' },
  top: { position: 'absolute', start: 12, end: 12, flexDirection: 'row', alignItems: 'center' },
  btn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  pill: { width: undefined, paddingHorizontal: 14 },
  pillTxt: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  day: { position: 'absolute', alignSelf: 'center', color: 'rgba(255,255,255,0.8)', fontSize: 13 },
})
