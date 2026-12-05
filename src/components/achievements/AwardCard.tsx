import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { TrackMedal } from './TrackMedal'
import { fmt, reasonOf } from '@/achievements/tracks'
import { pounds } from '@/achievements/format'
import type { Award } from '@/store/achievements'
import { useTokens } from '@/theme/ThemeProvider'

/** «٢٠ نقطة · ٢ ج», or the points alone for a medal with no value to give. */
export const worthOf = (a: Pick<Award, 'points' | 'pounds'>) =>
  a.pounds ? `${fmt(a.points)} نقطة · ${pounds(a.pounds)}` : `${fmt(a.points)} نقطة`

/**
 * One medal, said plainly: its picture and name, why it was won, and what
 * it is worth. `right` takes a checkbox on the donation tab.
 */
export function AwardCard({ a, right }: { a: Award; right?: React.ReactNode }) {
  const { colors, radius } = useTokens()
  return (
    <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg }]}>
      <TrackMedal track={a.track} cat={a.cat} step={a.step} size={44} />
      <View style={s.flex}>
        <Text style={[s.name, { color: colors.textPrimary }]} numberOfLines={2}>{a.name}</Text>
        <Text style={[s.why, { color: colors.textSecondary }]} numberOfLines={2}>عشان {reasonOf(a.track, a.step)}</Text>
        <Text style={[s.worth, { color: a.donation ? colors.textSecondary : colors.primary }]}>
          {a.donation ? `اتبرّعت بقيمته · ${pounds(a.pounds)}` : worthOf(a)}
        </Text>
      </View>
      {right}
    </View>
  )
}

const s = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1 },
  flex: { flex: 1 },
  name: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  why: { fontSize: 12.5, marginTop: 2, textAlign: 'left' },
  worth: { fontSize: 12.5, fontWeight: '800', marginTop: 3, textAlign: 'left' },
})
