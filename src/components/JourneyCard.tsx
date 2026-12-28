import React, { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { GlassLayers, useGilt, useGlass } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { GiltEdge } from '@/components/GoldFrame'
import { JOURNEY_COUNT, JOURNEY_TITLE } from '@/journey/sections'
import { toArabicNum } from '@/memorizeMap'
import { JOURNEY_CARD_ART } from '@/libraryArt'
import { useTokens } from '@/theme/ThemeProvider'

const HEIGHT = 128
/** How much of the card's width the picture takes, and how much of it the words keep clear of. */
const ART = 0.62
const CLEAR = 0.47

/**
 * The home page's way into «رحلتي إلى الله»: its name and what is in it, with
 * its picture at the far end fading toward the words, as on «سنة اليوم».
 */
export function JourneyCard() {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const glass = useGlass()
  const gilt = useGilt()
  const [w, setW] = useState(0)
  return (
    <PressableScale
      onPress={() => router.push('/journey' as never)}
      scaleTo={0.985}
      accessibilityLabel={`${JOURNEY_TITLE}، ${toArabicNum(JOURNEY_COUNT)} رحلة`}
    >
      <View
        style={[s.card, { borderRadius: radius.xl, borderColor: colors.borderStrong }, gilt && s.gilt]}
        onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
      >
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        {w ? <Image source={JOURNEY_CARD_ART} style={[s.art, { width: Math.round(w * ART), height: HEIGHT }]} resizeMode="cover" /> : null}
        <View style={{ padding: spacing.md, paddingEnd: w * CLEAR }}>
          <Text style={[s.title, { color: colors.primary, fontFamily: typography.arabicBookBold, fontSize: typography.title }]}>{JOURNEY_TITLE}</Text>
          <View style={s.foot}>
            <Text style={[s.sub, { color: colors.textSecondary, fontSize: typography.caption }]}>
              {toArabicNum(JOURNEY_COUNT)} رحلة، كل واحدة بخطوتها. ابدأ من اللي محتاجه.
            </Text>
            <Icon name="arrow" size={18} color={colors.primary} />
          </View>
        </View>
        {/* Over the picture, so the frame runs whole round the card. */}
        {gilt ? <GiltEdge radius={radius.xl} /> : null}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  card: { minHeight: HEIGHT, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center' },
  gilt: { borderWidth: 0 },
  art: { position: 'absolute', top: 0, end: 0 },
  title: { lineHeight: 40, textAlign: 'left' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sub: { flex: 1, lineHeight: 19, textAlign: 'left', writingDirection: 'rtl' },
})
