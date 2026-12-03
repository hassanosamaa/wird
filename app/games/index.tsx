import React from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import Svg, { Circle, Path } from 'react-native-svg'
import { EMBER, EmberChip, EmberScreen, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { WORLDS, type WorldId } from '@/games/worlds'
import { useGames, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'

const ISLANDS = require('../../assets/games/islands.jpg')
/** The picture's own proportions (assets/games/islands.jpg). */
const RATIO = 1152 / 1080

/** Where each world's medallion sits on the picture (0–1 from its top left), on its island. */
const SPOT: Record<WorldId, { x: number; y: number; icon: IconName }> = {
  quran: { x: 0.3, y: 0.25, icon: 'mushaf' },
  prophets: { x: 0.72, y: 0.27, icon: 'scroll' },
  seerah: { x: 0.52, y: 0.44, icon: 'mosque' },
  hadith: { x: 0.24, y: 0.62, icon: 'read' },
  worship: { x: 0.74, y: 0.71, icon: 'prayers' },
}

const GOLD = '#E8C46E'
const GOLD_DEEP = '#B8892B'
const CREAM = '#FBF3DC'
const INK = '#2A2116'

/**
 * «رحلة في عالم المعرفة»: the five islands on one picture, each world a gold
 * medallion on its island — its sign, its name, three stars for how far it
 * has come — joined in order by a glowing path.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const stars = useGames((s) => s.stars)

  const W = width - 32
  const H = W * RATIO
  const D = Math.round(W * 0.25)
  const totalStars = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).earned, 0)
  const maxStars = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).max, 0)

  // The path, world to world in their order, a gentle curve between each pair.
  const pts = WORLDS.map((w) => ({ x: SPOT[w.id].x * W, y: SPOT[w.id].y * H }))
  const d = pts
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`
      const a = pts[i - 1]
      const mx = (a.x + p.x) / 2
      const my = (a.y + p.y) / 2 + (i % 2 ? -18 : 18)
      return `Q ${mx} ${my} ${p.x} ${p.y}`
    })
    .join(' ')

  return (
    <EmberScreen right={<EmberChip label={`${toArabicNum(totalStars)}/${toArabicNum(maxStars)}`} icon="trophy" tone="gold" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View style={s.head}>
          <Text style={[s.title, { color: EMBER.text }]}>رحلة في عالم المعرفة</Text>
          <Text style={[s.lead, { color: EMBER.muted }]}>اختار جزيرتك وابدأ. كل مرحلة تنجح فيها تفتح اللي بعدها.</Text>
        </View>

        <View style={[s.mapBox, { width: W, height: H }]}>
          <Image source={ISLANDS} style={{ width: W, height: H }} resizeMode="cover" accessibilityIgnoresInvertColors />

          {/* The glowing path: a wide soft stroke under a fine bright one. SVG is laid out left to right whatever the app's direction. */}
          <Svg width={W} height={H} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path d={d} stroke={GOLD} strokeOpacity={0.35} strokeWidth={10} fill="none" strokeLinecap="round" />
            <Path d={d} stroke="#FFF1C4" strokeWidth={3} fill="none" strokeLinecap="round" />
            {pts.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={5} fill="#FFF1C4" />)}
          </Svg>

          {WORLDS.map((w) => {
            const p = worldProgress(stars, w.id)
            const spot = SPOT[w.id]
            // Three stars for the world as a whole: a third of its stars lights each one.
            const lit = p.max ? Math.round((p.earned / p.max) * 3) : 0
            return (
              // Placed from the start edge, the right in this RTL app, so the x is mirrored.
              <View
                key={w.id}
                style={[s.medal, { width: D, height: D, borderRadius: D / 2, start: (1 - spot.x) * W - D / 2, top: spot.y * H - D / 2 }]}
              >
                <PressableScale onPress={() => router.push(`/games/${w.id}` as never)} haptic="Light" scaleTo={0.93} accessibilityLabel={w.name}>
                  <View style={[s.ring, { width: D, height: D, borderRadius: D / 2, borderColor: p.done ? '#FFF1C4' : GOLD }]}>
                    <View style={s.face}>
                      <Icon name={spot.icon} size={Math.round(D * 0.3)} color={GOLD_DEEP} />
                    </View>
                    <View style={s.band}>
                      <Text style={[s.name, { fontSize: Math.max(11, Math.round(D * 0.14)) }]} numberOfLines={1} adjustsFontSizeToFit>
                        {w.name}
                      </Text>
                      <Text style={[s.stars, { fontSize: Math.max(9, Math.round(D * 0.11)) }]}>
                        {[0, 1, 2].map((i) => (
                          <Text key={i} style={{ color: i < lit ? GOLD_DEEP : 'rgba(42,33,22,0.28)' }}>★</Text>
                        ))}
                      </Text>
                    </View>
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

const s = emberSheet(() => StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 48, gap: 16 },
  head: { gap: 4, paddingTop: 4 },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 28, textAlign: 'left' },
  lead: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, lineHeight: 22, textAlign: 'left' },
  mapBox: { borderRadius: 24, overflow: 'hidden' },
  medal: {
    position: 'absolute',
    shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  ring: { borderWidth: 3, overflow: 'hidden', backgroundColor: 'rgba(251,243,220,0.55)' },
  face: { flex: 1.1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 },
  band: { flex: 1, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: GOLD },
  name: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: INK, textAlign: 'center' },
  stars: { letterSpacing: 1, marginTop: -2 },
}))
