import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { AudioItem } from '@/data'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useFogPalette } from '@/components/ui'
import { toArabicNum } from '@/memorizeMap'
import { learnedPoints, useHabibLearned } from '@/store/habibLearned'
import { useTokens } from '@/theme/ThemeProvider'

/** Under an episode: asks what was learned from it, then shows what the listener wrote. */
export function HabibLearnButton({ item }: { item: AudioItem }) {
  const router = useRouter()
  const { colors, spacing, typography } = useTokens()
  const { ON_FOG } = useFogPalette()
  const words = useHabibLearned((s) => s.words[item.slug]) ?? ''
  const points = learnedPoints(words)
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/habib-lesson', params: { slug: item.slug } })}
      haptic="Light"
      scaleTo={0.985}
      accessibilityLabel={words ? `اللي اتعلمته من الحلقة ${toArabicNum(item.order)}: ${points.join('، ')}` : `اكتب اتعلمت إيه من الحلقة ${toArabicNum(item.order)}`}
    >
      <View style={[s.row, { gap: spacing.sm, marginTop: spacing.sm }]}>
        <Icon name={words ? 'check' : 'edit'} size={typography.body} color={words ? colors.primary : ON_FOG.text} />
        <Text
          numberOfLines={words ? 6 : 1}
          style={[s.text, { color: words ? ON_FOG.muted : ON_FOG.text, fontFamily: typography.arabicUI, fontSize: typography.body, lineHeight: typography.body * 1.8 }]}
        >
          {points.map((p) => `- ${p}`).join('\n') || 'اتعلمت إيه من الحلقة؟'}
        </Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  // The app forces RTL, where 'left' is the side a line starts on.
  text: { flex: 1, textAlign: 'left', writingDirection: 'rtl' },
})
