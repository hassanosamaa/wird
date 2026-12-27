import React, { createContext, useContext } from 'react'
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { useGoBack } from '@/hooks/useGoBack'
import { alpha } from '@/theme/tokens'

/**
 * Header buttons in a page's own tone: a circle in `bg` with the icon in
 * `fg`, in place of the usual surface one. `glass` makes it a pane of frosted
 * glass instead — blurred, a light edge and a sheen along its top — which is
 * how the reading pages want back and «Aa» to sit on the paper.
 */
export interface HeaderButtonTone {
  bg: string
  fg: string
  /** Frosted glass: `bg` should then be a translucent wash. */
  glass?: boolean
  /** The edge, when it should differ from `bg`. */
  border?: string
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
          {tone?.glass ? (
            <GlassFace tone={tone}>
              <Icon name="arrow" size={19} color={tone.fg} />
            </GlassFace>
          ) : (
            <View
              style={[
                s.iconBtn,
                {
                  backgroundColor: tone ? tone.bg : colors.surface,
                  borderColor: tone ? tone.border ?? tone.bg : colors.border,
                  borderWidth,
                  ...shadows.sm,
                },
              ]}
            >
              <Icon name="arrow" size={20} color={tone ? tone.fg : colors.textPrimary} />
            </View>
          )}
        </PressableScale>
      ) : null}

      <View style={s.titleCol}>
        <Text
          style={[s.title, { color: colors.textPrimary, fontSize: typography.title }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={[s.subtitle, { color: colors.textSecondary }]}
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
  label,
}: {
  icon: React.ComponentProps<typeof Icon>['name']
  onPress?: () => void
  tint?: string
  active?: boolean
  /** What the button does, for a screen reader. */
  label?: string
}) {
  const { colors, shadows } = useTokens()
  const tone = useContext(HeaderButtonToneContext)
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  const color = tint ?? (tone ? (active ? colors.primary : tone.fg) : colors.textPrimary)

  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      {tone?.glass ? (
        <GlassFace tone={tone}>
          <Icon name={icon} size={19} color={color} />
        </GlassFace>
      ) : (
        <View
          style={[
            s.iconBtn,
            {
              backgroundColor: tone ? tone.bg : active ? alpha(color, 0.16) : colors.surface,
              borderColor: tone ? (active && !tint ? colors.primary : tone.border ?? tone.bg) : active ? alpha(color, 0.4) : colors.border,
              borderWidth,
              ...shadows.sm,
            },
          ]}
        >
          <Icon name={icon} size={20} color={color} />
        </View>
      )}
    </PressableScale>
  )
}

/**
 * A round pane of frosted glass: whatever lies under it blurred, a light
 * translucent wash, a fine bright edge, and a sheen across its upper half —
 * light, soft, and no heavier than the page it sits on.
 */
function GlassFace({ tone, children }: { tone: HeaderButtonTone; children: React.ReactNode }) {
  return (
    // The shadow on the outer circle; the glass clipped round inside it, since
    // on iOS the clipping would cut the shadow off too.
    <View style={[s.iconBtn, s.glassShadow]}>
      <View style={[s.glassPane, { borderColor: tone.border ?? 'rgba(255,255,255,0.75)' }]}>
        <BlurView intensity={28} tint="light" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: tone.bg }]} />
        <LinearGradient
          colors={['rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.6 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      </View>
      {children}
    </View>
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
  glassPane: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    borderRadius: 21, overflow: 'hidden', borderWidth: 1,
  },
  glassShadow: {
    // A soft warm shadow, just enough to lift it off the paper.
    shadowColor: '#5A3A1E',
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  titleCol: { flex: 1 },
  title: { fontWeight: '700', textAlign: 'start' },
  subtitle: { fontSize: 12, textAlign: 'start', marginTop: 2 },
  rightSlot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
