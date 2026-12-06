import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { GATES, ROAD_LENGTH, gateOpen, gateProgress } from '@/games/road'
import { useGames } from '@/store/games'
import { toArabicNum } from '@/achievements/tracks'

const ISLANDS = require('../../assets/games/islands-map.jpg')
/** The picture's own proportions (1214 × 1295). */
const RATIO = 1295 / 1214

/**
 * Where each gate sits on the picture (0–1 from its top left): the five
 * islands by what stands on them — the open mushaf, the ark, the Kaaba, the
 * books, the mosque — the bridge at the foot, and the boat by it for
 * tajweed, last.
 */
const SPOT = [
  { x: 0.3, y: 0.25 },
  { x: 0.76, y: 0.28 },
  { x: 0.54, y: 0.42 },
  { x: 0.27, y: 0.66 },
  { x: 0.77, y: 0.7 },
  { x: 0.52, y: 0.88 },
  { x: 0.87, y: 0.9 },
]

const GOLD = '#E8C46E'
const CREAM = '#FBF3DC'
const INK = '#2A2116'
/** Stepping stones on the way from one gate to the next. */
const STONES = 6

const along = (a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }, t: number) => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
})

/**
 * «خريطة ورد»: the seven gates of the levels — the five islands, the
 * bridge and the tajweed boat — each a gold medallion on its place in the picture, opening one
 * after another. A gate opens onto its own levels on the map.
 *
 * The stones between two gates turn gold as the first one's levels are
 * passed, so the way to the next is paved by finishing this one.
 */
export default function IslandsScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW, height: SH } = useWindowDimensions()
  const path = useGames((s) => s.path) ?? {}

  const D = Math.round(SW * 0.2)
  const xs = SPOT.map((p) => p.x)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  // As tall as the screen, unless that would push a gate off its side.
  const iw = Math.max(SW, Math.min(SH / RATIO, (SW - D - 12) / (maxX - minX)))
  const ih = iw * RATIO
  const ox = Math.min(0, Math.max(SW - iw, SW / 2 - ((minX + maxX) / 2) * iw))
  const oy = Math.max(insets.top + 40, (SH - ih) / 2 + 30)

  const passedAll = Object.values(path).filter((t) => t > 0).length
  const pts = SPOT.map((p) => ({ x: ox + p.x * iw, y: oy + p.y * ih }))
  const R = D / 2 + 4

  const roads = pts.slice(0, -1).map((a, i) => {
    const b = pts[i + 1]
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const ux = (b.x - a.x) / len
    const uy = (b.y - a.y) / len
    const from = { x: a.x + ux * R, y: a.y + uy * R }
    const to = { x: b.x - ux * R, y: b.y - uy * R }
    const bend = i % 2 ? -16 : 16
    const ctl = { x: (from.x + to.x) / 2 - uy * bend, y: (from.y + to.y) / 2 + ux * bend }
    const p = gateProgress(path, i)
    const lit = Math.floor((p.passed / p.total) * STONES)
    const stones = Array.from({ length: STONES }, (_, k) => ({ ...along(from, ctl, to, (k + 1) / (STONES + 1)), done: k < lit }))
    return { d: `M ${from.x} ${from.y} Q ${ctl.x} ${ctl.y} ${to.x} ${to.y}`, stones }
  })

  const open = (i: number) => {
    if (!gateOpen(path, i)) {
      showAlert('الباب ده لسه مقفول', `خلّص ${GATES[i - 1].name} الأول، وبعدها يتفتحلك ${GATES[i].name}.`)
      return
    }
    router.push({ pathname: '/games/gate', params: { g: String(i) } } as never)
  }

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
      />
      <LinearGradient pointerEvents="none" colors={SEAM} style={[s.seam, { top: oy - 30 }]} />
      <LinearGradient pointerEvents="none" colors={SEAM} style={[s.seam, { top: oy + ih - 30 }]} />
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0)']} style={[s.topShade, { height: insets.top + 130 }]} />

      <Svg width={SW} height={SH} style={StyleSheet.absoluteFill} pointerEvents="none">
        {roads.map((road, i) => (
          <React.Fragment key={i}>
            <Path d={road.d} stroke={GOLD} strokeOpacity={0.3} strokeWidth={8} fill="none" strokeLinecap="round" />
            <Path d={road.d} stroke="#FFF1C4" strokeOpacity={0.7} strokeWidth={1.5} fill="none" strokeLinecap="round" />
            {road.stones.map((st, k) => (
              <Circle
                key={k}
                cx={st.x} cy={st.y} r={6}
                fill={st.done ? GOLD : 'rgba(251,243,220,0.85)'}
                stroke={st.done ? '#FFF1C4' : 'rgba(154,117,38,0.8)'}
                strokeWidth={st.done ? 2 : 1.2}
              />
            ))}
          </React.Fragment>
        ))}
      </Svg>

      {GATES.map((g, i) => {
        const p = gateProgress(path, i)
        const unlocked = gateOpen(path, i)
        return (
          <View key={g.name} style={[s.medal, { width: D, height: D, borderRadius: D / 2, start: SW - pts[i].x - D / 2, top: pts[i].y - D / 2 }]}>
            <PressableScale onPress={() => open(i)} haptic="Light" scaleTo={0.93} accessibilityLabel={`${g.name}${unlocked ? '' : '، مقفولة'}`}>
              <View style={[s.ring, { width: D, height: D, borderRadius: D / 2, borderColor: p.done ? '#FFF1C4' : GOLD }]}>
                {/* A clear window onto the island; a lock over it while the gate is closed. */}
                <View style={[s.face, !unlocked && s.faceLocked]}>
                  {!unlocked ? (
                    <View style={s.lock}><Icon name="lock" size={Math.round(D * 0.18)} color={INK} /></View>
                  ) : p.done ? (
                    <View style={s.lock}><Icon name="check" size={Math.round(D * 0.18)} color={INK} /></View>
                  ) : null}
                </View>
                <View style={s.band}>
                  <Text style={[s.name, { fontSize: Math.max(10, Math.round(D * 0.12)) }]} numberOfLines={1} adjustsFontSizeToFit>
                    {g.name}
                  </Text>
                  <Text style={[s.count, { fontSize: Math.max(9, Math.round(D * 0.105)) }]}>
                    {p.done ? 'تمّت' : `${toArabicNum(p.passed)} من ${toArabicNum(p.total)}`}
                  </Text>
                </View>
              </View>
            </PressableScale>
          </View>
        )
      })}

      <View style={[s.header, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <View style={s.headRow}>
          <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
            <View style={s.back}><Icon name="arrow" size={18} color="#FFFFFF" /></View>
          </PressableScale>
          <View style={s.flex} />
          <View style={s.chip}>
            <Text style={s.chipTxt}>{toArabicNum(passedAll)} من {toArabicNum(ROAD_LENGTH)} مستوى</Text>
          </View>
        </View>
        <Text style={s.title}>خريطة ورد</Text>
        <Text style={s.sub}>٧ أبواب · {toArabicNum(ROAD_LENGTH)} مستوى · كل باب بيفتح اللي بعده</Text>
      </View>
    </View>
  )
}

const SEAM = ['rgba(0,0,0,0)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0)'] as const
const shadow = { textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 }

/** Over a photograph, in either theme: white words on shade, black on the cream bands. */
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E0B08', overflow: 'hidden' },
  dim: { backgroundColor: 'rgba(0,0,0,0.22)' },
  seam: { position: 'absolute', start: 0, end: 0, height: 60 },
  topShade: { position: 'absolute', top: 0, start: 0, end: 0 },
  header: { position: 'absolute', top: 0, start: 0, end: 0, paddingHorizontal: 16, gap: 4 },
  headRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  back: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)',
  },
  chip: {
    paddingHorizontal: 12, height: 34, borderRadius: 17, justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.6)',
  },
  chipTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: GOLD },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 24, color: '#FFFFFF', textAlign: 'left', ...shadow },
  sub: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: GOLD, textAlign: 'left', marginTop: -2, ...shadow },
  // No shadow: under a clear window Android draws it as a grey smudge.
  medal: { position: 'absolute' },
  ring: { borderWidth: 3, overflow: 'hidden', backgroundColor: 'transparent' },
  face: { flex: 1.1, alignItems: 'center', justifyContent: 'center' },
  faceLocked: { backgroundColor: 'rgba(20,14,8,0.5)' },
  lock: {
    width: '34%', aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(232,196,110,0.85)',
  },
  band: { flex: 1, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderTopWidth: 1, borderTopColor: GOLD },
  name: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: INK, textAlign: 'center' },
  count: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: '#8A6A1E', marginTop: -2 },
})
