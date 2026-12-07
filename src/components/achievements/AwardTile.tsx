import React from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { TrackMedal } from './TrackMedal'
import { reasonOf } from '@/achievements/tracks'
import { dateOf } from '@/achievements/format'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import type { Award } from '@/store/achievements'
import { useTokens } from '@/theme/ThemeProvider'

/**
 * One medal as a glass card, two to a row: the medal on top, then its name,
 * why it was won and the day it was won. `corner` takes a mark
 * in the corner; `on` lights the card's edge.
 */
export function AwardTile({ a, corner, on = false }: { a: Award; corner?: React.ReactNode; on?: boolean }) {
  const { colors, radius } = useTokens()
  const glass = useGlass(on ? colors.primary : undefined)
  const hair = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  return (
    <View style={[s.card, { borderRadius: radius.xl, borderColor: on ? colors.primary : glass.border, borderWidth: on ? 1.5 : hair }]}>
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
      {corner ? <View style={s.corner}>{corner}</View> : null}
      <TrackMedal track={a.track} cat={a.cat} step={a.step} size={58} />
      <Text style={[s.name, { color: colors.textPrimary }]} numberOfLines={2}>{a.name}</Text>
      <Text style={[s.why, { color: colors.textSecondary }]} numberOfLines={3}>عشان {reasonOf(a.track, a.step)}</Text>
      <Text style={[s.worth, { color: colors.textSecondary }]} numberOfLines={1}>{dateOf(a.at)}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  card: { overflow: 'hidden', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingTop: 16, paddingBottom: 14, flex: 1 },
  corner: { position: 'absolute', top: 10, start: 10, zIndex: 2 },
  name: { fontSize: 14, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  why: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
  worth: { fontSize: 12.5, fontWeight: '800', textAlign: 'center', marginTop: 'auto' },
})
