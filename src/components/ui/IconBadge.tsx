import React from 'react'
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

interface IconBadgeProps {
  icon: IconName
  /** Tint for the icon, fill and border. Defaults to the primary colour. */
  color?: string
  size?: number
  /** Solid fill with the tint, icon drawn in the on-primary colour. */
  solid?: boolean
  /** Fully round instead of the default squircle. */
  round?: boolean
  style?: StyleProp<ViewStyle>
}

/** The tinted icon tile that leads most list rows. */
export function IconBadge({
  icon,
  color,
  size = 44,
  solid = false,
  round = false,
  style,
}: IconBadgeProps) {
  const { colors, radius, shadows } = useTokens()
  const tint = color ?? colors.primary
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: round ? size / 2 : radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth,
          backgroundColor: solid ? tint : alpha(tint, 0.14),
          borderColor: solid ? tint : alpha(tint, 0.3),
        },
        solid ? { ...shadows.primary, shadowColor: tint } : null,
        style,
      ]}
    >
      {/*
        On a solid tile the icon has to be the on-tint colour or it would be
        gold on gold. On a tinted one it is left to be gold itself, unless
        the caller named a colour — then the whole badge is that colour and
        the icon goes with it.
      */}
      <Icon
        name={icon}
        size={Math.round(size * 0.45)}
        color={solid ? colors.textOnPrimary : color}
      />
    </View>
  )
}
