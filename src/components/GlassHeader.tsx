import React from 'react'
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'

interface GlassHeaderProps {
  /** Main title (Arabic) */
  title: string
  /** Optional subtitle / breadcrumb */
  subtitle?: string
  /** Left slot — e.g. back button */
  left?: React.ReactNode
  /** Right slot — e.g. search, settings icon */
  right?: React.ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * Sticky glass header with BlurView background.
 * Renders over the page content (use absolute positioning at the top).
 */
export function GlassHeader({ title, subtitle, left, right, style }: GlassHeaderProps) {
  const { colors, typography, shadows } = useTokens()
  const insets = useSafeAreaInsets()
  const lowEnd = useLowEndDevice()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const paddingTop = Math.max(insets.top, 12)

  return (
    <View
      style={[
        s.container,
        {
          paddingTop,
          borderBottomWidth: borderWidth,
          borderBottomColor: colors.glassBorder,
          ...shadows.sm,
        },
        style,
      ]}
    >
      {/* Glass background */}
      {!lowEnd ? (
        <BlurView
          intensity={colors.glassBlurIntensity}
          tint={colors.glassTint}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: lowEnd ? colors.surfaceSolid : colors.glassBackground },
        ]}
      />

      {/* Content row */}
      <View style={s.row}>
        <View style={s.slot}>{left}</View>
        <View style={s.center}>
          <Text
            style={[
              s.title,
              {
                color: colors.textPrimary,
                fontSize: typography.subtitle,
                fontWeight: '700',
              },
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[s.subtitle, { color: colors.textSecondary, fontSize: typography.caption }]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={s.slot}>{right}</View>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  container: {
    zIndex: 100,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  slot: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    marginTop: 2,
  },
})
