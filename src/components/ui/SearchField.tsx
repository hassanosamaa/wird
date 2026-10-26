import React from 'react'
import {
  I18nManager,
  Platform,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'

interface SearchFieldProps {
  value: string
  onChangeText: (v: string) => void
  placeholder?: string
  onSubmit?: () => void
  autoFocus?: boolean
  style?: StyleProp<ViewStyle>
}

/** Themed search input with a leading glyph and a clear affordance. */
export function SearchField({
  value,
  onChangeText,
  placeholder = 'ابحث…',
  onSubmit,
  autoFocus = false,
  style,
}: SearchFieldProps) {
  const { colors, radius, shadows, typography } = useTokens()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  return (
    <View
      style={[
        s.wrap,
        {
          borderRadius: radius.lg,
          borderWidth,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          ...shadows.sm,
        },
        style,
      ]}
    >
      <Icon name="search" size={18} color={colors.iconInactive} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        onSubmitEditing={onSubmit}
        returnKeyType={onSubmit ? 'search' : 'done'}
        autoFocus={autoFocus}
        style={[
          s.input,
          { color: colors.textPrimary, fontSize: typography.body },
        ]}
        textAlign={I18nManager.isRTL ? 'right' : 'left'}
      />
      {value.length > 0 ? (
        <PressableScale onPress={() => onChangeText('')} haptic="Light" scaleTo={0.85}>
          <Icon name="x" size={16} color={colors.iconInactive} />
        </PressableScale>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 6,
  },
  input: { flex: 1, paddingVertical: Platform.OS === 'android' ? 6 : 0 },
})
