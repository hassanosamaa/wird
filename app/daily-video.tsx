import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, ScreenHeader } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { dailyPlan, useDailyVideo } from '@/dailyVideo'
import { toArabicNum } from '@/achievements/tracks'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** The daily videos so far: today's first, then the days gone. Each opens full screen. */
export default function DailyVideoList() {
  const router = useRouter()
  const { colors, radius } = useTokens()
  const plan = dailyPlan(useDailyVideo((s) => s.file))
  const rows = [
    ...(plan.today ? [{ item: plan.today, day: plan.dayNo, today: true }] : []),
    ...plan.past.map((p) => ({ ...p, today: false })),
  ]

  return (
    <Screen>
      <ScreenHeader title="فيديو اليوم" subtitle={`${toArabicNum(rows.length)} فيديو`} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {rows.map((r) => (
          <PressableScale
            key={r.day}
            onPress={() => router.push((r.today ? '/daily-play' : `/daily-play?day=${r.day}`) as never)}
            haptic="Light"
            scaleTo={0.98}
          >
            <View style={[s.row, { backgroundColor: r.today ? alpha(colors.primary, 0.12) : colors.surface, borderColor: r.today ? colors.primary : colors.border, borderRadius: radius.lg }]}>
              <View style={[s.play, { backgroundColor: alpha(colors.primary, 0.14), borderRadius: radius.full }]}>
                <Icon name="play" size={15} color={colors.primary} />
              </View>
              <View style={s.flex}>
                <Text style={[s.title, { color: colors.textPrimary }]} numberOfLines={2}>
                  {r.item.title ?? (r.today ? 'فيديو النهارده' : `فيديو اليوم ${toArabicNum(r.day)}`)}
                </Text>
                {r.item.text ? <Text style={[s.meta, { color: colors.textSecondary }]} numberOfLines={2}>{r.item.text}</Text> : null}
              </View>
            </View>
          </PressableScale>
        ))}
        {!rows.length ? <Text style={[s.meta, { color: colors.textSecondary }]}>مفيش فيديوهات لسه.</Text> : null}
      </ScrollView>
    </Screen>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12, borderWidth: 1 },
  play: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '700', textAlign: 'left' },
  meta: { fontSize: 12.5, marginTop: 2, textAlign: 'left' },
})
