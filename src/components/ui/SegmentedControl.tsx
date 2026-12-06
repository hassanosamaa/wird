import React from 'react'
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { FOG_GLASS, ON_FOG, useFogScope } from './FogScope'

export interface Segment<T extends string | number> {
  value: T
  label: string
  icon?: IconName
}

interface SegmentedControlProps<T extends string | number> {
  segments: readonly Segment<T>[]
  selected: T
  onSelect: (value: T) => void
  /** Compact chips rather than equal-width segments. */
  compact?: boolean
  style?: StyleProp<ViewStyle>
}

/** Mode switch / filter tabs — one treatment for every toggle in the app. */
export function SegmentedControl<T extends string | number>({
  segments,
  selected,
  onSelect,
  compact = false,
  style,
}: SegmentedControlProps<T>) {
  const { colors, radius, shadows } = useTokens()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  // On a cover page's fog every tab is glass; the chosen one gold-tinted.
  const fog = useFogScope()

  return (
    <View style={[s.wrap, style]}>
      {segments.map((seg) => {
        const isActive = seg.value === selected
        return (
          <PressableScale
            key={String(seg.value)}
            onPress={() => onSelect(seg.value)}
            haptic="Light"
            scaleTo={0.96}
            style={compact ? undefined : s.flexItem}
          >
            <View
              style={[
                s.segment,
                compact ? s.segmentCompact : null,
                {
                  borderRadius: radius.md,
                  borderWidth: fog ? 1 : borderWidth,
                  backgroundColor: fog
                    ? (isActive ? FOG_GLASS.onFill : FOG_GLASS.fill)
                    : isActive ? colors.primary : colors.surface,
                  borderColor: fog
                    ? (isActive ? FOG_GLASS.onRim : FOG_GLASS.rim)
                    : isActive ? colors.primary : colors.border,
                },
                isActive && !fog ? shadows.primary : null,
              ]}
            >
              {seg.icon ? (
                <Icon
                  name={seg.icon}
                  size={15}
                  color={fog ? (isActive ? colors.primary : ON_FOG.muted) : isActive ? colors.textOnPrimary : colors.textSecondary}
                />
              ) : null}
              <Text
                style={[
                  s.label,
                  { color: fog ? (isActive ? ON_FOG.text : ON_FOG.muted) : isActive ? colors.textOnPrimary : colors.textSecondary },
                ]}
              >
                {seg.label}
              </Text>
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: 8 },
  flexItem: { flex: 1 },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  segmentCompact: { paddingVertical: 7, paddingHorizontal: 14 },
  label: { fontSize: 13, fontWeight: '600', flexShrink: 1 },
})
