import React from 'react'
import { StyleSheet, View } from 'react-native'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'

/** The mark at a row's end: an empty ring to tap once it is finished, a ✓ after; a tap takes it back. */
export function DoneCheck({ done, label, onPress }: {
  done: boolean
  /** What is marked, for the screen reader: «خلّصت الباب ٣». */
  label: string
  onPress: () => void
}) {
  const { colors, radius, typography } = useTokens()
  return (
    <PressableScale
      onPress={onPress}
      haptic="Light"
      scaleTo={0.88}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
    >
      <View style={s.touch}>
        <View
          style={[s.ring, {
            borderRadius: radius.full,
            borderColor: done ? colors.success : colors.borderControl,
            backgroundColor: done ? colors.success : 'transparent',
          }]}
        >
          {done ? <Icon name="check" size={typography.caption} color={colors.textOnPrimary} /> : null}
        </View>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  touch: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 24, height: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
})
