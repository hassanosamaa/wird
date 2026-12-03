import React from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { EMBER, EmberChip, EmberScreen, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { WORLDS } from '@/games/worlds'
import { useGames, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'

const ISLANDS = require('../../assets/games/islands.jpg')
/** The picture's own proportions (assets/games/islands.jpg). */
const RATIO = 1152 / 1080
/** The box each label is centred in; the label itself is only as wide as its words. */
const SLOT = 160

/**
 * «رحلة في عالم المعرفة»: the five islands on one picture, each a world of
 * eight stages, its name laid over it on a see-through tag — and nothing
 * else, so the picture is the page.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const stars = useGames((s) => s.stars)

  const W = width - 32
  const H = W * RATIO
  const totalStars = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).earned, 0)

  return (
    <EmberScreen right={<EmberChip label={`${toArabicNum(totalStars)} نجمة`} icon="trophy" tone="gold" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View style={s.head}>
          <Text style={[s.title, { color: EMBER.text }]}>رحلة في عالم المعرفة</Text>
          <Text style={[s.lead, { color: EMBER.muted }]}>اختار جزيرة وابدأ. كل مرحلة تنجح فيها تفتح اللي بعدها.</Text>
        </View>

        <View style={[s.mapBox, { width: W, height: H }]}>
          <Image source={ISLANDS} style={{ width: W, height: H }} resizeMode="cover" accessibilityIgnoresInvertColors />
          {WORLDS.map((w) => {
            const p = worldProgress(stars, w.id)
            // Placed from the start edge, which is the right in this RTL app:
            // the picture's x is measured from its left, so it is mirrored.
            return (
              <View
                key={w.id}
                pointerEvents="box-none"
                style={[s.slot, { start: (1 - w.at.x) * W - SLOT / 2, top: w.at.y * H - 24 }]}
              >
                <PressableScale onPress={() => router.push(`/games/${w.id}` as never)} haptic="Light" scaleTo={0.94} accessibilityLabel={w.name}>
                  <View style={[s.tag, p.done && s.tagDone]}>
                    <Text style={s.tagName}>{w.name}</Text>
                    <Text style={s.tagMeta}>
                      {p.done ? 'تمّت ✓' : `${toArabicNum(p.passed)} من ${toArabicNum(p.total)}`}
                    </Text>
                  </View>
                </PressableScale>
              </View>
            )
          })}
        </View>
      </ScrollView>
    </EmberScreen>
  )
}

/** Over a photograph, in either theme: white words, a faint dark glass, a shadow to hold them. */
const s = emberSheet(() => StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 48, gap: 16 },
  head: { gap: 4, paddingTop: 4 },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 28, textAlign: 'left' },
  lead: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, lineHeight: 22, textAlign: 'left' },
  mapBox: { borderRadius: 24, overflow: 'hidden' },
  slot: { position: 'absolute', width: SLOT, alignItems: 'center' },
  tag: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  tagDone: { borderColor: '#E8C46E', borderWidth: 1.5 },
  tagName: {
    fontFamily: 'IBMPlexSansArabic-SemiBold',
    fontSize: 14,
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  tagMeta: {
    fontFamily: 'IBMPlexSansArabic-SemiBold',
    fontSize: 11,
    color: '#FFE3A0',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
}))
