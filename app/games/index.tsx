import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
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
 * «رحلة في عالم المعرفة»: the five islands across the whole screen, each
 * world a gold medallion on its island — a clear window onto it, its name
 * and three stars — joined in order by a glowing path.
 *
 * The picture is wider than a phone is, so it is drawn as large as it can
 * be with every island still on screen, and the same picture, blurred,
 * fills the rest: one scene from edge to edge.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW, height: SH } = useWindowDimensions()
  const stars = useGames((s) => s.stars)

  const D = Math.round(SW * 0.23)
  const xs = WORLDS.map((w) => SPOT[w.id].x)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  // As tall as the screen, unless that would push an island off its side.
  const iw = Math.max(SW, Math.min(SH / RATIO, (SW - D - 12) / (maxX - minX)))
  const ih = iw * RATIO
  // Centred on the islands, never leaving a bare strip at either side.
  const ox = Math.min(0, Math.max(SW - iw, SW / 2 - ((minX + maxX) / 2) * iw))
  const oy = Math.max(insets.top + 40, (SH - ih) / 2 + 30)

  const totalStars = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).earned, 0)
  const maxStars = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).max, 0)

  // The path, world to world in their order: a gentle curve from one
  // medallion's rim to the next, so it never crosses the clear windows.
  // Screen coordinates, left to right, as SVG always lays them out.
  const pts = WORLDS.map((w) => ({ x: ox + SPOT[w.id].x * iw, y: oy + SPOT[w.id].y * ih }))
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
    <View style={s.screen}>
      <StatusBar style="light" />

      {/* The scene: the picture blurred to the screen's edges, the sharp one over it. */}
      <Image source={ISLANDS} style={{ position: 'absolute', top: 0, start: 0, width: SW, height: SH }} resizeMode="cover" blurRadius={18} />
      <View style={[StyleSheet.absoluteFill, s.dim]} />
      {/* Placed from the start edge, the right in this RTL app, so every x is mirrored. */}
      <Image
        source={ISLANDS}
        style={{ position: 'absolute', top: oy, start: SW - ox - iw, width: iw, height: ih }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      {/* Soft seams where the sharp picture meets the blurred one. */}
      <LinearGradient pointerEvents="none" colors={SEAM} style={[s.seam, { top: oy - 30 }]} />
      <LinearGradient pointerEvents="none" colors={SEAM} style={[s.seam, { top: oy + ih - 30 }]} />
      {/* A shade under the header, so it reads over the sky. */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0)']}
        style={[s.topShade, { height: insets.top + 130 }]}
      />

      <Svg width={SW} height={SH} style={StyleSheet.absoluteFill} pointerEvents="none">
        {legs.map((l, i) => (
          <React.Fragment key={i}>
            <Path d={l.d} stroke={GOLD} strokeOpacity={0.35} strokeWidth={10} fill="none" strokeLinecap="round" />
            <Path d={l.d} stroke="#FFF1C4" strokeWidth={3} fill="none" strokeLinecap="round" />
            <Circle cx={l.from.x} cy={l.from.y} r={4} fill="#FFF1C4" />
            <Circle cx={l.to.x} cy={l.to.y} r={4} fill="#FFF1C4" />
          </React.Fragment>
        ))}
      </Svg>

      {WORLDS.map((w, i) => {
        const p = worldProgress(stars, w.id)
        // Three stars for the world as a whole: a third of its stars lights each one.
        const lit = p.max ? Math.round((p.earned / p.max) * 3) : 0
        return (
          <View
            key={w.id}
            style={[s.medal, { width: D, height: D, borderRadius: D / 2, start: SW - pts[i].x - D / 2, top: pts[i].y - D / 2 }]}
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
                    {[0, 1, 2].map((k) => (
                      <Text key={k} style={{ color: k < lit ? GOLD_DEEP : 'rgba(42,33,22,0.28)' }}>★</Text>
                    ))}
                  </Text>
                </View>
              </View>
            </PressableScale>
          </View>
        )
      })}

      {/* The header, floating over the scene. */}
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <View style={s.headRow}>
          <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
            <View style={s.back}>
              <Icon name="arrow" size={18} color="#FFFFFF" />
            </View>
          </PressableScale>
          <View style={s.flex} />
          <View style={s.chip}>
            <Icon name="trophy" size={14} color={GOLD} />
            <Text style={s.chipTxt}>{toArabicNum(totalStars)}/{toArabicNum(maxStars)}</Text>
          </View>
        </View>
        <Text style={s.title}>رحلة في عالم المعرفة</Text>
      </View>
    </View>
  )
}

const SEAM = ['rgba(0,0,0,0)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0)'] as const

/** Over a photograph, in either theme: white words on shade, black on the cream bands. */
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E0B08', overflow: 'hidden' },
  dim: { backgroundColor: 'rgba(0,0,0,0.22)' },
  seam: { position: 'absolute', start: 0, end: 0, height: 60 },
  topShade: { position: 'absolute', top: 0, start: 0, end: 0 },
  header: { position: 'absolute', top: 0, start: 0, end: 0, paddingHorizontal: 16, gap: 6 },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  back: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.6)',
  },
  chipTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: GOLD },
  title: {
    fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 24, color: '#FFFFFF', textAlign: 'left',
    textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6,
  },
  // No shadow: under a clear window Android draws it as a grey smudge.
  medal: { position: 'absolute' },
  ring: { borderWidth: 3, overflow: 'hidden', backgroundColor: 'transparent' },
  face: { flex: 1.1 },
  band: { flex: 1, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: GOLD },
  name: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: INK, textAlign: 'center' },
  stars: { letterSpacing: 1, marginTop: -2 },
})
