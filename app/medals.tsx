import React, { useEffect } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Screen, ScreenHeader, SurfaceCard } from '@/components/ui'
import { Medal } from '@/components/Medal'
import { SOURCE_NAME, TIER_NAME, syncPoints, usePointsSummary, type MedalState, type PointSource } from '@/store/points'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** How points are earned, as the page explains it. */
const RULES: { source: PointSource; text: string }[] = [
  { source: 'games', text: '١٠ نقط لكل مرحلة، و٥٠ لما تخلّص عالم' },
  { source: 'quran', text: 'نقطتين لكل صفحة تقراها من وردك' },
  { source: 'wird', text: '١٠ لكل يوم تكمّل فيه وردك، و٣٠ كل ٧ أيام ورا بعض' },
  { source: 'memorize', text: '٣ نقط لكل آية تحفظها' },
  { source: 'tasbih', text: 'نقطة لكل ١٠٠ تسبيحة، لحد ٢٠ نقطة في اليوم' },
  { source: 'tajweed', text: '٥ نقط لكل درس تجويد تخلّصه' },
]

/** «أوسمتي»: the reader's level, every medal, and where the points came from. */
export default function MedalsScreen() {
  const { colors, radius, typography } = useTokens()
  const { tally, rank, medals, earned } = usePointsSummary()
  useEffect(() => { syncPoints() }, [])

  const span = Math.max(1, rank.to - rank.from)
  const pct = Math.min(1, (tally.total - rank.from) / span)
  const left = Math.max(0, rank.to - tally.total)

  return (
    <Screen>
      <ScreenHeader title="أوسمتي" subtitle={`${toArabicNum(earned.length)} من ${toArabicNum(medals.length)} وسام`} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {/* The level: its name, the points, and how far to the next. */}
        <SurfaceCard padding={18}>
          <Text style={[s.kicker, { color: colors.textSecondary }]}>مستوى تقدّمك</Text>
          <View style={s.rankRow}>
            <Text style={[s.rankName, { color: colors.textPrimary }]}>{rank.name}</Text>
            <Text style={[s.points, { color: '#B8892B' }]}>{toArabicNum(tally.total)} نقطة</Text>
          </View>
          <View style={[s.track, { backgroundColor: colors.waveTrack, borderRadius: radius.full }]}>
            <View style={[s.fill, { width: `${Math.round(pct * 100)}%`, borderRadius: radius.full }]} />
          </View>
          <Text style={[s.next, { color: colors.textSecondary }]}>
            باقيلك {toArabicNum(left)} نقطة وتبقى «{rank.nextName}»
          </Text>
        </SurfaceCard>

        <Text style={[s.section, { color: colors.textPrimary, fontSize: typography.subtitle }]}>الأوسمة</Text>
        <View style={s.grid}>
          {medals.map((m) => <MedalCard key={m.def.id} m={m} />)}
        </View>

        <Text style={[s.section, { color: colors.textPrimary, fontSize: typography.subtitle }]}>نقطك جاية منين</Text>
        <SurfaceCard padding={4}>
          {RULES.map((r, i) => (
            <View key={r.source} style={[s.ruleRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
              <View style={s.flex}>
                <Text style={[s.ruleName, { color: colors.textPrimary }]}>{SOURCE_NAME[r.source]}</Text>
                <Text style={[s.ruleText, { color: colors.textSecondary }]}>{r.text}</Text>
              </View>
              <Text style={[s.rulePts, { color: '#B8892B' }]}>{toArabicNum(tally.bySource[r.source])}</Text>
            </View>
          ))}
        </SurfaceCard>
        <Text style={[s.note, { color: colors.textSecondary }]}>
          النقط مش بتنقص أبدًا: لو بدأت ختمة جديدة أو مسحت خطة الحفظ، اللي كسبته بيفضل معاك.
        </Text>
      </ScrollView>
    </Screen>
  )
}

function MedalCard({ m }: { m: MedalState }) {
  const { colors, radius } = useTokens()
  const won = m.tier > 0
  // A count medal: how far to the next tier, in its own unit.
  const progress = m.def.steps && m.have != null && m.tier < 3
    ? `${toArabicNum(m.have)} من ${toArabicNum(m.next ?? 0)} ${m.def.unit} للـ${TIER_NAME[m.tier + 1]}`
    : null
  return (
    <View style={[s.card, { backgroundColor: colors.surface, borderColor: won ? alpha('#E8C46E', 0.55) : colors.border, borderRadius: radius.card }]}>
      <Medal def={m.def} tier={m.tier} size={58} />
      <Text style={[s.cardName, { color: colors.textPrimary }]} numberOfLines={2}>{m.def.name}</Text>
      <Text style={[s.cardTier, { color: won ? '#B8892B' : colors.textSecondary }]}>
        {won ? `${TIER_NAME[m.tier]} · ${toArabicNum(m.points)} نقطة` : 'لسه'}
      </Text>
      <Text style={[s.cardHow, { color: colors.textSecondary }]} numberOfLines={3}>
        {progress ?? (m.tier === 3 ? 'وصل لأعلى درجة' : m.def.how)}
      </Text>
    </View>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 14 },
  flex: { flex: 1 },
  kicker: { fontSize: 12, fontWeight: '600', textAlign: 'left' },
  rankRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 4 },
  rankName: { fontSize: 28, fontWeight: '800', textAlign: 'left' },
  points: { fontSize: 16, fontWeight: '800' },
  track: { height: 8, marginTop: 12, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: '#B8892B' },
  next: { fontSize: 12.5, marginTop: 8, textAlign: 'left' },
  section: { fontWeight: '800', textAlign: 'left', marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { width: '48%', flexGrow: 1, alignItems: 'center', padding: 14, gap: 4, borderWidth: 1 },
  cardName: { fontSize: 14, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  cardTier: { fontSize: 12.5, fontWeight: '800' },
  cardHow: { fontSize: 11.5, lineHeight: 17, textAlign: 'center' },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  ruleName: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  ruleText: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  rulePts: { fontSize: 16, fontWeight: '800' },
  note: { fontSize: 12, lineHeight: 19, textAlign: 'center', paddingHorizontal: 12 },
})
