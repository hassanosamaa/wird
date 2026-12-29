import React from 'react'
import { Platform, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { Line, List, Mark } from '@/components/journey/kit'
import { DONE, type JourneySection } from '@/journey/sections'
import { useJourney } from '@/store/journey'
import { useTokens } from '@/theme/ThemeProvider'

const spoken = (x: JourneySection, at?: string | null) => [x.title, x.hint, at].filter(Boolean).join('، ')

/** The journeys of one kind, together on one card with a hairline between them. */
export function SectionList({ items }: { items: JourneySection[] }) {
  const router = useRouter()
  const state = useJourney()
  return (
    <List>
      {items.map((x) => (
        <Line key={x.id} title={x.title} hint={x.hint} leading={<Mark icon={x.icon} />} at={x.progress?.(state)} onPress={() => router.push(x.href as never)} />
      ))}
    </List>
  )
}

/** The day's small things side by side; one that is done wears a tick and says so. */
export function TodayTiles({ items }: { items: JourneySection[] }) {
  const router = useRouter()
  const state = useJourney()
  const { colors, radius, spacing, typography } = useTokens()
  const glass = useGlass()
  return (
    <View style={[s.tiles, { gap: spacing.sm }]}>
      {items.map((x) => {
        const at = x.progress?.(state)
        return (
          <PressableScale key={x.id} onPress={() => router.push(x.href as never)} style={s.tileOut} accessibilityLabel={spoken(x, at)}>
            <View style={[s.tile, { borderRadius: radius.xl, borderColor: glass.border, padding: spacing.md - 4, gap: spacing.sm }]}>
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
              </View>
              <Mark icon={x.icon} />
              <Text style={[s.tileTitle, { color: colors.textPrimary, fontSize: typography.body }]}>{x.title}</Text>
              {at ? (
                <View style={s.at}>
                  {at === DONE ? <Icon name="check" size={13} color={colors.primary} /> : null}
                  <Text style={[s.atTxt, { color: colors.primary, fontSize: typography.caption }]}>{at}</Text>
                </View>
              ) : null}
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  tiles: { flexDirection: 'row' },
  tileOut: { flex: 1 },
  tile: { flexGrow: 1, alignItems: 'center', overflow: 'hidden', borderWidth: Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1 },
  tileTitle: { fontWeight: '700', lineHeight: 22, textAlign: 'center', writingDirection: 'rtl' },
  at: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 'auto' },
  atTxt: { fontWeight: '700' },
})
