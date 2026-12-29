import React, { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useMemorize } from '@/store/memorize'
import { hifzStats, hifzStreak, TOTAL_AYAHS } from '@/hifz'
import { toArabicNum } from '@/memorizeMap'
import { SurfaceCard } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'

function daysInARow(n: number): string {
  if (n === 1) return 'يوم واحد'
  if (n === 2) return 'يومان متواصلان'
  return `${toArabicNum(n)} ${n <= 10 ? 'أيام متواصلة' : 'يومًا متواصلًا'}`
}

/** How much of the mushaf is by heart: the share, the streak, and four counts. */
export function HifzProgress() {
  const { colors, typography, spacing, radius } = useTokens()
  const memorized = useMemorize((s) => s.memorized)
  const loose = useMemorize((s) => s.loose)
  const days = useMemorize((s) => s.days)
  const stats = useMemo(() => hifzStats({ memorized, loose }), [memorized, loose])
  const streak = hifzStreak(days)

  // Two places, never rounded up to a hundred before the last ayah.
  const pct = (Math.floor(stats.part * 10000) / 100).toString().replace('.', '٫')
  const quiet = { color: colors.textSecondary, fontSize: typography.caption }

  const tiles = [
    { label: 'الآيات المحفوظة', value: stats.ayahs, of: `من ${toArabicNum(TOTAL_AYAHS)}` },
    { label: 'السور المكتملة', value: stats.surahs, of: `من ${toArabicNum(114)}` },
    { label: 'الأجزاء المكتملة', value: stats.juz, of: `من ${toArabicNum(30)}` },
    { label: 'الصفحات المكتملة', value: stats.pages, of: `من ${toArabicNum(604)}` },
  ]

  return (
    <View style={{ gap: spacing.sm }}>
      <SurfaceCard padding={spacing.md}>
        <View style={s.head}>
          <Text style={[s.flex, s.start, quiet]}>نسبة حفظك من المصحف كامل</Text>
          {streak > 0 ? (
            <Text style={[s.strong, { color: colors.textPrimary, fontSize: typography.caption }]}>
              {daysInARow(streak)}
            </Text>
          ) : null}
        </View>
        <Text style={[s.strong, s.start, { color: colors.textPrimary, fontSize: typography.display }]}>
          {toArabicNum(pct)}٪
        </Text>
        <View
          style={[s.track, { height: spacing.sm, borderRadius: radius.full, backgroundColor: colors.waveTrack }]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.floor(stats.part * 100) }}
        >
          <View
            style={{
              height: '100%',
              width: `${stats.part * 100}%`,
              minWidth: stats.ayahs > 0 ? spacing.sm : 0,
              borderRadius: radius.full,
              backgroundColor: colors.secondary,
            }}
          />
        </View>
        <Text style={[s.start, quiet, { marginTop: spacing.sm }]}>
          {stats.ayahs > 0
            ? '«أَحَبُّ الأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ»'
            : 'علّم اللي حافظه: من علامة الحفظ جنب السورة، أو بالضغط على الآية في المصحف.'}
        </Text>
      </SurfaceCard>

      <View style={[s.grid, { gap: spacing.sm }]}>
        {tiles.map((t) => (
          <View key={t.label} style={s.tile} accessible accessibilityLabel={`${t.label}: ${toArabicNum(t.value)} ${t.of}`}>
            <SurfaceCard padding={spacing.md}>
              <Text style={[s.center, quiet]}>{t.label}</Text>
              <Text style={[s.center, s.strong, { color: colors.textPrimary, fontSize: typography.title }]}>
                {toArabicNum(t.value)}
              </Text>
              <Text style={[s.center, quiet]}>{t.of}</Text>
            </SurfaceCard>
          </View>
        ))}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  start: { textAlign: 'start' },
  center: { textAlign: 'center' },
  strong: { fontWeight: '800' },
  track: { overflow: 'hidden', marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { flexGrow: 1, flexBasis: '40%' },
})
