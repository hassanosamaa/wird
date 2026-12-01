import React from 'react'
import { StyleSheet, View } from 'react-native'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** The small ✓ at the end of a list row whose item has been marked done. */
export function DoneTick() {
  const { colors } = useTokens()
  return (
    <View style={[s.tick, { backgroundColor: alpha(colors.success, 0.16), borderColor: alpha(colors.success, 0.5) }]}>
      <Icon name="check" size={13} color={colors.success} />
    </View>
  )
}

const s = StyleSheet.create({
  tick: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
