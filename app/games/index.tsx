import React from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import Svg, { Circle, Path } from 'react-native-svg'
import { EMBER, EmberChip, EmberScreen, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { WORLDS, type WorldId } from '@/games/worlds'
import { useGames, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'

const ISLANDS = require('../../assets/games/islands.jpg')
/** The picture's own proportions (assets/games/islands.jpg). */
const RATIO = 1152 / 1080

/** Where each world's medallion sits on the picture (0–1 from its top left), on its island. */
const SPOT: Record<WorldId, { x: number; y: number }> = {
  quran: { x: 0.3, y: 0.25 },
  prophets: { x: 0.72, y: 0.27 },
  seerah: { x: 0.52, y: 0.44 },
  hadith: { x: 0.24, y: 0.62 },
  worship: { x: 0.74, y: 0.71 },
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

  // The path, world to world in their order: a gentle curve from one
  // medallion's rim to the next, so it never crosses the clear windows.
  const pts = WORLDS.map((w) => ({ x: SPOT[w.id].x * W, y: SPOT[w.id].y * H }))
  const R = D / 2 + 2
  const legs = pts.slice(1).map((b, i) => {
    const a = pts[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const ux = (b.x - a.x) / len
    const uy = (b.y - a.y) / len
    const from = { x: a.x + ux * R, y: a.y + uy * R }
    const to = { x: b.x - ux * R, y: b.y - uy * R }
    const bend = i % 2 ? -14 : 14
    const c = { x: (from.x + to.x) / 2 - uy * bend, y: (from.y + to.y) / 2 + ux * bend }
    return { d: `M ${from.x} ${from.y} Q ${c.x} ${c.y} ${to.x} ${to.y}`, from, to }
  })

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
            {legs.map((l, i) => (
              <React.Fragment key={i}>
                <Path d={l.d} stroke={GOLD} strokeOpacity={0.35} strokeWidth={10} fill="none" strokeLinecap="round" />
                <Path d={l.d} stroke="#FFF1C4" strokeWidth={3} fill="none" strokeLinecap="round" />
                <Circle cx={l.from.x} cy={l.from.y} r={4} fill="#FFF1C4" />
                <Circle cx={l.to.x} cy={l.to.y} r={4} fill="#FFF1C4" />
              </React.Fragment>
            ))}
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
                    {/* A clear window: the island itself shows through. */}
                    <View style={s.face} />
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
  // No shadow: under a clear window Android draws it as a grey smudge.
  medal: { position: 'absolute' },
  ring: { borderWidth: 3, overflow: 'hidden', backgroundColor: 'transparent' },
  face: { flex: 1.1 },
  band: { flex: 1, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: GOLD },
  name: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: INK, textAlign: 'center' },
  stars: { letterSpacing: 1, marginTop: -2 },
}))
