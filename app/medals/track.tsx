import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Screen, ScreenHeader, SurfaceCard } from '@/components/ui'
import { TrackMedal } from '@/components/achievements/TrackMedal'
import { useAchievementsView } from '@/achievements/useView'
import { MEASURE_NAME, categoryOf, fmt, medalName, pointsOf, poundsOf, threshold, toArabicNum, trackById } from '@/achievements/tracks'
import { dateOf, pounds } from '@/achievements/format'
import { useTokens } from '@/theme/ThemeProvider'

/** How many of the steps still ahead the page shows. */
const AHEAD = 3

/**
 * One track's medals: where the reader stands, every step won with its date,
 * points, value and whether it was given up, and the next ones still to win.
 */
export default function TrackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const t = trackById(id ?? '')
  const v = useAchievementsView()
  const { colors, radius } = useTokens()
  if (!t) return <Screen><ScreenHeader title="الوسام" /></Screen>

  const st = v.stand(t)
  const won = v.byTrack[t.id] ?? []
  const cat = categoryOf(t.cat)
  const ahead: number[] = []
  for (let k = won.length; ahead.length < AHEAD; k++) {
    if (threshold(t, k) == null) break
    ahead.push(k)
  }

  return (
    <Screen>
      <ScreenHeader title={t.name} subtitle={cat.name} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <SurfaceCard padding={18}>
          <View style={s.head}>
            <TrackMedal track={t.id} step={Math.max(0, won.length - 1)} won={won.length > 0} size={72} />
            <View style={s.flex}>
              <Text style={[s.value, { color: colors.textPrimary }]}>{fmt(st.value)} <Text style={[s.unit, { color: colors.textSecondary }]}>{t.unit}</Text></Text>
              <Text style={[s.meta, { color: colors.textSecondary }]}>{MEASURE_NAME[t.measure]}</Text>
              <Text style={[s.meta, { color: colors.textSecondary }]}>
                {st.next ? `الوسام الجاي عند ${fmt(st.next)} ${t.unit}` : 'وصلت لآخر وسام فيه'}
              </Text>
            </View>
          </View>
          <Text style={[s.how, { color: colors.textSecondary }]}>{t.how}</Text>
          {t.endless ? <Text style={[s.how, { color: colors.textSecondary }]}>الوسام ده مالوش نهاية: بعد النخبة، كل رقم أعلى بيديك مستوى نخبة جديد.</Text> : null}
          {!t.paid ? <Text style={[s.how, { color: colors.textSecondary }]}>أوسمته من غير قيمة تبرّع، لأنه بيتعلّم باليد والتطبيق مايقدرش يشوفه.</Text> : null}
        </SurfaceCard>

        {won.length ? <Text style={[s.section, { color: colors.textPrimary }]}>اللي كسبته</Text> : null}
        {[...won].reverse().map((a) => (
          <View key={a.id} style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
            <TrackMedal track={t.id} step={a.step} size={44} />
            <View style={s.flex}>
              <Text style={[s.name, { color: colors.textPrimary }]}>{a.name}</Text>
              <Text style={[s.meta, { color: colors.textSecondary }]}>
                {fmt(threshold(t, a.step) ?? 0)} {t.unit} · {dateOf(a.at)} · {fmt(a.points)} نقطة{a.pounds ? ` · ${pounds(a.pounds)}` : ''}
              </Text>
            </View>
            <Text style={[s.status, { color: a.donation ? colors.textSecondary : colors.success }]}>
              {a.donation ? 'اتبرّعت بيه' : a.pounds ? 'متاح' : 'شرف'}
            </Text>
          </View>
        ))}

        {ahead.length ? <Text style={[s.section, { color: colors.textPrimary }]}>الجاي</Text> : null}
        {ahead.map((k) => (
          <View key={k} style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
            <TrackMedal track={t.id} step={k} won={false} size={44} />
            <View style={s.flex}>
              <Text style={[s.name, { color: colors.textPrimary }]}>{medalName(t, k)}</Text>
              <Text style={[s.meta, { color: colors.textSecondary }]}>
                عند {fmt(threshold(t, k) ?? 0)} {t.unit} · {fmt(pointsOf(t, k))} نقطة{t.paid ? ` · ${pounds(poundsOf(t, k))}` : ''}
              </Text>
            </View>
            <Text style={[s.status, { color: colors.textSecondary }]}>
              {toArabicNum(Math.max(0, Math.round(((st.value) / (threshold(t, k) ?? 1)) * 100)))}٪
            </Text>
          </View>
        ))}
      </ScrollView>
    </Screen>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  value: { fontSize: 28, fontWeight: '900', textAlign: 'left' },
  unit: { fontSize: 14, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  how: { fontSize: 12.5, lineHeight: 20, marginTop: 10, textAlign: 'left' },
  section: { fontSize: 17, fontWeight: '800', textAlign: 'left', marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1 },
  name: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  status: { fontSize: 12, fontWeight: '800' },
})
