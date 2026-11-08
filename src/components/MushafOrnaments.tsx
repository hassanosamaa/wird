import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The double rule a printed mushaf draws around its text block.
 *
 * Absolutely positioned and non-interactive so it sits over the paper without
 * taking part in layout — the text keeps its own padding and never reflows
 * around the frame.
 */
export function PageFrame({ inset = 6 }: { inset?: number }) {
  const { colors, radius } = useTokens()
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { padding: inset }]}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            margin: inset,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: alpha(colors.quranOrnament, 0.45),
            borderRadius: radius.md,
          },
        ]}
      />
      {/* The inner rule sits a hair inside the outer one, which is what gives
          the border its depth rather than a single heavier line. */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            margin: inset + 3,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: alpha(colors.quranOrnament, 0.22),
            borderRadius: radius.sm,
          },
        ]}
      />
    </View>
  )
}

/**
 * The surah title as a mushaf sets it: the name between two rules, with the
 * verse count below.
 */
export function SurahPlate({ name, count }: { name: string; count: number }) {
  const { colors, typography } = useTokens()
  const rule = alpha(colors.quranOrnament, 0.35)

  return (
    <View style={s.plate}>
      <View style={s.titleRow}>
        <View style={[s.rule, { backgroundColor: rule }]} />
        <Text
          style={[
            s.name,
            { color: colors.quranOrnament, fontSize: typography.subtitle },
          ]}
          numberOfLines={1}
        >
          {name.replace(/^سورة\s*/, 'سُورَةُ ')}
        </Text>
        <View style={[s.rule, { backgroundColor: rule }]} />
      </View>

      {count > 0 ? (
        <Text style={[s.meta, { color: colors.textSecondary }]}>
          آياتها {toArabicNum(count)}
        </Text>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  plate: { alignItems: 'center', gap: 4, marginBottom: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch' },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  name: { fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  meta: { fontSize: 11 },
})
