import React, { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useVideoPlayer, VideoView } from 'expo-video'
import { Screen, ScreenHeader } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { usePlayer } from '@/contexts/PlayerContext'
import { dailyPlan, pageTitle, refreshDaily, useDailyVideo, type DailyItem } from '@/dailyVideo'
import { toArabicNum } from '@/achievements/tracks'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** Today's video, and under it the days already gone, for whoever missed one. */
export default function DailyVideoScreen() {
  const { colors, radius } = useTokens()
  const { width, height } = useWindowDimensions()
  const audio = usePlayer()
  const file = useDailyVideo((s) => s.file)
  const markSeen = useDailyVideo((s) => s.markSeen)
  const plan = dailyPlan(file)
  const [picked, setPicked] = useState<{ item: DailyItem; day: number } | null>(null)
  const shown = picked ?? (plan.today ? { item: plan.today, day: plan.dayNo } : null)

  useEffect(() => { markSeen(); void refreshDaily(true) }, [])

  const view = useRef<VideoView>(null)
  /** A tap on the picture fills the screen with it, playing. */
  const full = () => {
    player.play()
    view.current?.enterFullscreen().catch(() => {})
  }
  const player = useVideoPlayer(shown ? { uri: shown.item.video } : null, (p) => { p.loop = false })
  // A new video chosen: load it, and keep the recitation from sounding over it.
  useEffect(() => {
    if (!shown) return
    void player.replaceAsync({ uri: shown.item.video }).then(() => {
      if (audio.playing) audio.toggle()
      player.play()
      // Straight onto the whole screen: the video is the page.
      view.current?.enterFullscreen().catch(() => {})
    }).catch(() => {})
  }, [shown?.item.video])

  const stageW = width - 32
  const stageH = Math.min(stageW * (16 / 9), height * 0.6)

  return (
    <Screen>
      <ScreenHeader title={pageTitle(shown?.item ?? null)} subtitle={shown ? `اليوم ${toArabicNum(shown.day)}` : undefined} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {shown ? (
          <>
            {shown.item.title ? <Text style={[s.title, { color: colors.textPrimary }]}>{shown.item.title}</Text> : null}
            <View style={[s.stage, { width: stageW, height: stageH, borderRadius: radius.lg }]}>
              <VideoView ref={view} player={player} style={StyleSheet.absoluteFill}
                contentFit="contain"
                nativeControls
                fullscreenOptions={{ enable: true }}
                // Only play and the seek bar: no speed or settings button.
                buttonOptions={{ showSettings: false, showSubtitles: false, showNext: false, showPrevious: false }}
                // Out of the full screen means done watching: it stops there.
                onFullscreenExit={() => player.pause()}
              />
              {/* Over the small picture: any tap opens it full screen, where the controls are. */}
              <Pressable style={StyleSheet.absoluteFill} onPress={full} accessibilityLabel="شغّل الفيديو على الشاشة كلها" />
            </View>
            {shown.item.text ? <Text style={[s.text, { color: colors.textSecondary }]}>{shown.item.text}</Text> : null}
          </>
        ) : (
          <Text style={[s.text, { color: colors.textSecondary }]}>مفيش فيديو النهارده. ارجع بكرة إن شاء الله.</Text>
        )}

        {picked ? (
          <PressableScale onPress={() => setPicked(null)} haptic="Light" scaleTo={0.97}>
            <View style={[s.back, { borderColor: colors.borderControl, borderRadius: radius.lg }]}>
              <Icon name="repeat" size={15} color={colors.textPrimary} />
              <Text style={[s.backTxt, { color: colors.textPrimary }]}>ارجع لفيديو النهارده</Text>
            </View>
          </PressableScale>
        ) : null}

        {plan.past.length ? <Text style={[s.section, { color: colors.textPrimary }]}>اللي فات</Text> : null}
        {plan.past.map((p) => {
          const on = picked?.day === p.day
          return (
            <PressableScale key={p.day} onPress={() => setPicked(p)} haptic="Light" scaleTo={0.98}>
              <View style={[s.row, { backgroundColor: on ? alpha(colors.primary, 0.12) : colors.surface, borderColor: on ? colors.primary : colors.border, borderRadius: radius.lg }]}>
                <View style={[s.play, { backgroundColor: alpha(colors.primary, 0.14), borderRadius: radius.full }]}>
                  <Icon name="play" size={15} color={colors.primary} />
                </View>
                <View style={s.flex}>
                  <Text style={[s.rowTitle, { color: colors.textPrimary }]} numberOfLines={2}>{p.item.title ?? `فيديو اليوم ${toArabicNum(p.day)}`}</Text>
                </View>
              </View>
            </PressableScale>
          )
        })}
      </ScrollView>
    </Screen>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'left' },
  stage: { backgroundColor: '#000000', overflow: 'hidden', alignSelf: 'center' },
  text: { fontSize: 14.5, lineHeight: 24, textAlign: 'left' },
  back: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderWidth: 1 },
  backTxt: { fontSize: 14, fontWeight: '700' },
  section: { fontSize: 17, fontWeight: '800', textAlign: 'left', marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1 },
  play: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14.5, fontWeight: '700', textAlign: 'left' },
  rowMeta: { fontSize: 12, marginTop: 2, textAlign: 'left' },
})
