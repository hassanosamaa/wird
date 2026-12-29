import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { toArabicNum } from '@/memorizeMap'
import { useFogPalette } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'

/** How much of the mushaf is by heart (0–1), as one line on the Quran page's cover. */
export function HifzProgress({ part }: { part: number }) {
  const { ON_FOG } = useFogPalette()
  const { colors, typography, spacing, radius } = useTokens()
  // Two places, never rounded up to a hundred before the last ayah.
  const pct = `${toArabicNum((Math.floor(part * 10000) / 100).toString().replace('.', '٫'))}٪`
  return (
    <View
      style={[s.row, { gap: spacing.sm, marginTop: spacing.sm }]}
      accessible
      accessibilityLabel={`نسبة حفظك من المصحف ${pct}`}
    >
      <Text style={{ color: ON_FOG.muted, fontSize: typography.caption }}>نسبة حفظك</Text>
      <View style={[s.track, { height: spacing.sm, borderRadius: radius.full, backgroundColor: colors.waveTrack }]}>
        <View
          style={{
            height: '100%',
            width: `${part * 100}%`,
            minWidth: part > 0 ? spacing.sm : 0,
            borderRadius: radius.full,
            backgroundColor: colors.secondary,
          }}
        />
      </View>
      <Text style={[s.pct, { color: ON_FOG.text, fontSize: typography.subtitle }]}>{pct}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  track: { flex: 1, overflow: 'hidden' },
  pct: { fontWeight: '800' },
})
