import React from 'react'
import {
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
import { FOG_GLASS, ON_FOG, useFogScope } from './FogScope'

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
  // On a cover page's fog: glass, with white words.
  const fog = useFogScope()
  const ink = fog ? ON_FOG.text : colors.textPrimary
  const quiet = fog ? ON_FOG.muted : colors.iconInactive

  return (
    <View
      style={[
        s.wrap,
        {
          borderRadius: radius.lg,
          borderWidth: fog ? 1 : borderWidth,
          borderColor: fog ? FOG_GLASS.rim : colors.border,
          backgroundColor: fog ? FOG_GLASS.fill : colors.surface,
          ...(fog ? null : shadows.sm),
        },
        style,
      ]}
    >
      <Icon name="search" size={18} color={quiet} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={fog ? ON_FOG.muted : colors.textSecondary}
        onSubmitEditing={onSubmit}
        returnKeyType={onSubmit ? 'search' : 'done'}
        autoFocus={autoFocus}
        style={[
          s.input,
          { color: ink, fontSize: typography.body },
          // A web input draws the browser's focus ring, a hard dark outline
          // that has nothing to do with the rest of the field. The field
          // already shows focus through the caret and the keyboard.
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
        // Right, not `isRTL ? right : left`: forceRTL only takes effect after
        // the app is restarted, and never on the web, so the flag reads false
        // on a first run and the Arabic placeholder starts on the wrong side.
        // Nothing in this app is written left to right.
        textAlign="right"
        underlineColorAndroid="transparent"
      />
      {value.length > 0 ? (
        <PressableScale onPress={() => onChangeText('')} haptic="Light" scaleTo={0.85}>
          <Icon name="x" size={16} color={quiet} />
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
  input: {
    flex: 1,
    paddingVertical: Platform.OS === 'android' ? 6 : 0,
    writingDirection: 'rtl',
  },
})
