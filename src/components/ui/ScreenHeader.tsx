import React, { createContext, useContext } from 'react'
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { useGoBack } from '@/hooks/useGoBack'
import { alpha } from '@/theme/tokens'

/**
 * Solid header buttons for a page that wants them: a filled circle in `bg`
 * with the icon in `fg`, in place of the usual glass one. The reading pages
 * set it so back and share read as black buttons on the paper.
 */
export interface HeaderButtonTone {
  bg: string
  fg: string
}
export const HeaderButtonToneContext = createContext<HeaderButtonTone | null>(null)

interface ScreenHeaderProps {
  title: string
  subtitle?: string
  /** Show a back chevron. Defaults to stepping back, or home if there is
   *  nothing to step back to. */
  onBack?: (() => void) | false
  /** Trailing slot — action buttons, toggles. */
  right?: React.ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * The single page-title treatment used across every screen: optional back
 * affordance, large Arabic title, optional subtitle and a trailing slot.
 */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  style,
}: ScreenHeaderProps) {
  const { colors, typography, shadows } = useTokens()
  const tone = useContext(HeaderButtonToneContext)
  const goBack = useGoBack()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const showBack = onBack !== false
  const handleBack = typeof onBack === 'function' ? onBack : goBack

  return (
    <View style={[s.row, style]}>
      {showBack ? (
        <PressableScale onPress={handleBack} haptic="Light" scaleTo={0.9}>
          <View
            style={[
              s.iconBtn,
              {
                backgroundColor: tone ? tone.bg : colors.surface,
                borderColor: tone ? tone.bg : colors.border,
                borderWidth,
                ...shadows.sm,
              },
            ]}
          >
            <Icon name="arrow" size={20} color={tone ? tone.fg : colors.textPrimary} />
          </View>
        </PressableScale>
      ) : null}

      <View style={s.titleCol}>
        <Text
          style={[s.title, { color: colors.textPrimary, fontSize: typography.title }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[s.subtitle, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      {right ? <View style={s.rightSlot}>{right}</View> : null}
    </View>
  )
}

/** Circular glass action button for the header's trailing slot. */
export function HeaderAction({
  icon,
  onPress,
  tint,
  active = false,
}: {
  icon: React.ComponentProps<typeof Icon>['name']
  onPress?: () => void
  tint?: string
  active?: boolean
}) {
  const { colors, shadows } = useTokens()
  const tone = useContext(HeaderButtonToneContext)
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  const color = tint ?? (tone ? tone.fg : colors.textPrimary)

  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View
        style={[
          s.iconBtn,
          {
            backgroundColor: tone ? tone.bg : active ? alpha(color, 0.16) : colors.surface,
            borderColor: tone ? tone.bg : active ? alpha(color, 0.4) : colors.border,
            borderWidth,
            ...shadows.sm,
          },
        ]}
      >
        <Icon name={icon} size={20} color={color} />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: { flex: 1 },
  title: { fontWeight: '700', textAlign: 'start' },
  subtitle: { fontSize: 12, textAlign: 'start', marginTop: 2 },
  rightSlot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
