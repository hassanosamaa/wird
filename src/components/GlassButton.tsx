import React from 'react'
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { useTokens } from '@/theme/ThemeProvider'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { PressableScale } from './PressableScale'

type ButtonVariant = 'primary' | 'secondary' | 'glass' | 'ghost'
type ButtonSize = 'sm' | 'md' | 'lg'

interface GlassButtonProps {
  label: string
  onPress?: (e: GestureResponderEvent) => void
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: React.ReactNode
  iconRight?: React.ReactNode
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  /** Full-width */
  block?: boolean
}

const sizeMap: Record<ButtonSize, { h: number; px: number; fontSize: number; iconSize: number }> = {
  sm: { h: 36, px: 14, fontSize: 13, iconSize: 16 },
  md: { h: 48, px: 20, fontSize: 15, iconSize: 20 },
  lg: { h: 56, px: 24, fontSize: 17, iconSize: 22 },
}

/**
 * Multi-variant button:
 *  primary  — solid gradient fill (emerald)
 *  secondary — solid gradient fill (gold)
 *  glass    — blur + transparent overlay
 *  ghost    — border only, no fill
 */
export function GlassButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  style,
  block = false,
}: GlassButtonProps) {
  const { colors, radius, shadows, typography } = useTokens()
  const lowEnd = useLowEndDevice()
  const dim = sizeMap[size]
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  const base: ViewStyle = {
    height: dim.h,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: dim.px,
    alignSelf: block ? undefined : 'flex-start',
    overflow: 'hidden',
    opacity: disabled ? 0.5 : 1,
  }

  const renderContent = () => (
    <>
      {icon && <View style={{ width: dim.iconSize, height: dim.iconSize, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>}
      {loading
        ? <ActivityIndicator size="small" color={variant === 'glass' || variant === 'ghost' ? colors.primary : colors.textOnPrimary} />
        : <Text style={[{ fontSize: dim.fontSize, fontWeight: '600', color: labelColor }]}>{label}</Text>
      }
      {iconRight && <View style={{ width: dim.iconSize, height: dim.iconSize, alignItems: 'center', justifyContent: 'center' }}>{iconRight}</View>}
    </>
  )

  let labelColor = colors.textOnPrimary
  let inner: React.ReactNode

  switch (variant) {
    case 'primary':
      labelColor = colors.textOnPrimary
      inner = (
        <LinearGradient
          colors={[colors.primary, colors.primaryLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[base, shadows.primary, style]}
        >
          {renderContent()}
        </LinearGradient>
      )
      break

    case 'secondary':
      labelColor = colors.textOnPrimary
      inner = (
        <LinearGradient
          colors={[colors.secondary, colors.secondaryLight]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[base, shadows.secondary, style]}
        >
          {renderContent()}
        </LinearGradient>
      )
      break

    case 'glass':
      labelColor = colors.textOnGlass
      inner = (
        <View style={[base, { borderWidth, borderColor: colors.glassBorder }, style]}>
          {!lowEnd && (
            <BlurView
              intensity={colors.glassBlurIntensity}
              tint={colors.glassTint}
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.glassBackground }]} />
          {renderContent()}
        </View>
      )
      break

    case 'ghost':
      labelColor = colors.primary
      inner = (
        <View style={[base, { borderWidth, borderColor: colors.primary }, style]}>
          {renderContent()}
        </View>
      )
      break
  }

  return (
    <PressableScale onPress={onPress} disabled={disabled || loading} haptic="Light">
      {inner}
    </PressableScale>
  )
}
