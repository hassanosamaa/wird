import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { useGlassScope } from './GlassScope'
import { ON_FOG, useFogScope } from './FogScope'
import { useSettingsScope } from './SettingsScope'

interface SectionHeadingProps {
  title: string
  /** Small muted label to the side — counts, hints. */
  meta?: string
  /** Trailing "see all" affordance. */
  onMore?: () => void
  moreLabel?: string
}

/** Right-aligned section title used between content blocks. */
export function SectionHeading({
  title,
  meta,
  onMore,
  moreLabel = 'الكل',
}: SectionHeadingProps) {
  const { colors, typography } = useTokens()
  // A cover page already pads its content; the heading lines up with the cards.
  const inset = useGlassScope()
  const fog = useFogScope()
  const settings = useSettingsScope()

  return (
    <View style={[s.row, inset && s.inset, settings && s.settingsRow]}>
      {onMore ? (
        <PressableScale onPress={onMore} haptic="Light" scaleTo={0.95}>
          <View style={s.more}>
            <Text style={[s.moreText, { color: colors.primary }]}>{moreLabel}</Text>
            <Icon name="arrow" size={13} color={colors.primary} />
          </View>
        </PressableScale>
      ) : null}
      <View style={s.spacer} />
      {meta ? (
        <Text style={[s.meta, { color: fog ? ON_FOG.muted : colors.textSecondary }]}>{meta}</Text>
      ) : null}
      <Text
        // On a cover page it sits on the picture's black fog, in either theme: white.
        style={[s.title, { color: fog ? ON_FOG.text : colors.textPrimary, fontSize: typography.subtitle }, settings && s.settingsTitle]}
      >
        {title}
      </Text>
    </View>
  )
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 22,
    marginBottom: 10,
  },
  inset: { paddingHorizontal: 4 },
  // The settings look: flush with the page gutter, bigger and bolder.
  settingsRow: { paddingHorizontal: 0, marginTop: 26, marginBottom: 12 },
  settingsTitle: { fontSize: 19, fontWeight: '800' },
  spacer: { flex: 1 },
  title: { fontWeight: '700', textAlign: 'start' },
  meta: { fontSize: 12 },
  more: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  moreText: { fontSize: 13, fontWeight: '600' },
})
