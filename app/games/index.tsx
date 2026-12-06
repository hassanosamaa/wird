import React, { useEffect, useMemo, useRef } from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { GATE_SIZE, ROAD_LENGTH, isChallenge, levelOpen } from '@/games/road'
import { MAP_BANDS, MAP_H, MAP_W, ROAD_SAND, ROAD_SEA, type MapBand } from '@/games/mapPlaces'
import { useGames } from '@/store/games'
import { toArabicNum } from '@/achievements/tracks'

const MAP = require('../../assets/games/game-map.jpg')

const GOLD = '#E8C46E'
const INK = '#2A2116'

/** A road of thirty: six to a row, five rows winding up. */
const PER_ROW = 6
const ROWS = GATE_SIZE / PER_ROW
const D = 38
const ROW_GAP = 60
const PAD = 26
const ROAD_H = (ROWS - 1) * ROW_GAP + D + PAD * 2
const MARGIN = 36
/** How far a road fades into the picture above and below it. */
const FADE = 28

/** Where level j (0–29) of a road stands in it, from its left and top. */
function spotOf(j: number, SW: number) {
  const row = Math.floor(j / PER_ROW)
  const col = j % PER_ROW
  // The first row runs from the right, the reading side; the next comes back.
  const c = row % 2 === 0 ? col : PER_ROW - 1 - col
  return {
    x: SW - (MARGIN + ((SW - 2 * MARGIN) * c) / (PER_ROW - 1)),
    y: ROAD_H - PAD - D / 2 - row * ROW_GAP + Math.sin(col * 1.1 + row) * 4,
  }
}

/**
 * «خريطة ورد»: the picture cut into its seven places, each the width of
 * the phone, and under each a road of its thirty levels leading up to it —
 * from the sea under the Quran island to the final challenge under the two
 * mosques. One scroll, up and down. The levels passed and the one to play
 * are gold with their number; those ahead are locked, each opening when the
 * one before it is passed.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW, height: SH } = useWindowDimensions()
  const path = useGames((s) => s.path) ?? {}
  const scroll = useRef<ScrollViewInstance>(null)

  const k = SW / MAP_W
  const passedAll = Object.values(path).filter((t) => t > 0).length
  const current = Array.from({ length: ROAD_LENGTH }, (_, i) => i + 1).find((n) => !(path[n] > 0)) ?? ROAD_LENGTH

  // Where each road starts down the page, for opening on the level to play.
  const roadTop = useMemo(() => {
    const out: Record<number, number> = {}
    let y = 0
    for (const b of MAP_BANDS) {
      y += (b.bottom - b.top) * k
      out[b.gate] = y
      y += ROAD_H
    }
    return out
  }, [k])
  const total = MAP_BANDS.reduce((h, b) => h + (b.bottom - b.top) * k + ROAD_H, 0)

  const line = useMemo(() => {
    const pts = Array.from({ length: GATE_SIZE }, (_, j) => spotOf(j, SW))
    return pts.map((p, i) => `${i ? 'L' : 'M'} ${p.x} ${p.y}`).join(' ')
  }, [SW])

  useEffect(() => {
    const gate = Math.floor((current - 1) / GATE_SIZE)
    const y = roadTop[gate] + spotOf((current - 1) % GATE_SIZE, SW).y
    const t = setTimeout(() => {
      scroll.current?.scrollTo({ y: Math.max(0, Math.min(total - SH, y - SH * 0.55)), animated: false })
    }, 40)
    return () => clearTimeout(t)
  }, [])

  const open = (n: number) => {
    if (!levelOpen(path, n)) {
      showAlert('المستوى مقفول', `عدّي المستوى ${toArabicNum(n - 1)} الأول`)
      return
    }
    router.push({ pathname: '/games/level', params: { n: String(n) } } as never)
  }

  const road = (b: MapBand, below: MapBand | undefined) => (
    <View style={[s.ltr, { width: SW, height: ROAD_H, overflow: 'hidden' }]}>
      <Image
        source={b.road === 'sea' ? ROAD_SEA : ROAD_SAND}
        style={{ position: 'absolute', left: 0, top: 0, width: SW, height: ROAD_H, transform: b.gate % 2 ? [{ scaleX: -1 }] : undefined }}
        resizeMode="cover"
        blurRadius={3}
      />
      {/* Fading into the picture over it and under it, so the road runs on from the place. */}
      <LinearGradient pointerEvents="none" colors={[b.bottomEdge, `${b.bottomEdge}00`]} style={[s.fade, { top: 0 }]} />
      {below ? <LinearGradient pointerEvents="none" colors={[`${below.topEdge}00`, below.topEdge]} style={[s.fade, { bottom: 0 }]} /> : null}

      <Svg width={SW} height={ROAD_H} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Path d={line} stroke="rgba(42,33,22,0.55)" strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={line} stroke={GOLD} strokeWidth={3} strokeDasharray="8 6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>

      {Array.from({ length: GATE_SIZE }, (_, j) => {
        const n = b.gate * GATE_SIZE + j + 1
        const { x, y } = spotOf(j, SW)
        const tier = path[n] ?? 0
        const unlocked = levelOpen(path, n)
        const here = n === current && !tier
        return (
          <View key={n} style={[s.spot, { left: x - (D + 10) / 2, top: y - (D + 10) / 2 }]}>
            <PressableScale onPress={() => open(n)} haptic="Light" scaleTo={0.9} accessibilityLabel={`المستوى ${n}${unlocked ? '' : '، مقفول'}`}>
              <View style={[s.halo, { borderColor: here ? '#FFFFFF' : 'transparent' }]}>
                <View style={[s.medal, !unlocked && s.locked]}>
                  {!unlocked ? (
                    <Icon name="lock" size={15} color="rgba(42,33,22,0.7)" />
                  ) : isChallenge(n) ? (
                    <Icon name="trophy" size={18} color={INK} />
                  ) : (
                    <Text style={s.num} numberOfLines={1} adjustsFontSizeToFit>{toArabicNum(n)}</Text>
                  )}
                </View>
              </View>
            </PressableScale>
            {/* The medal won here, as stars: one bronze, two silver, three gold. */}
            {tier ? <Text style={s.stars} pointerEvents="none">{'★'.repeat(tier)}</Text> : null}
          </View>
        )
      })}
    </View>
  )

  return (
    <View style={s.screen}>
      <StatusBar style="light" />
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} overScrollMode="never">
        {MAP_BANDS.map((b, i) => (
          <React.Fragment key={b.gate}>
            {/* The place, cut from the picture the width of the phone. */}
            <View style={[s.ltr, { width: SW, height: (b.bottom - b.top) * k, overflow: 'hidden' }]}>
              <Image source={MAP} style={{ position: 'absolute', left: 0, top: -b.top * k, width: SW, height: MAP_H * k }} resizeMode="cover" />
            </View>
            {road(b, MAP_BANDS[i + 1])}
          </React.Fragment>
        ))}
      </ScrollView>

      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0)']} style={[s.topShade, { height: insets.top + 120 }]} />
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
      </View>
    </View>
  )
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 }

/** Over a picture, in either theme: white words on shade, ink on the gold. */
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E0B08' },
  // Laid out left to right like the picture itself: the app's RTL would mirror every level.
  ltr: { direction: 'ltr' },
  fade: { position: 'absolute', left: 0, right: 0, height: FADE },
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
  spot: { position: 'absolute', width: D + 10, height: D + 10, alignItems: 'center', justifyContent: 'center' },
  halo: { width: D + 10, height: D + 10, borderRadius: (D + 10) / 2, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  medal: {
    width: D, height: D, borderRadius: D / 2, backgroundColor: GOLD, borderWidth: 2.5, borderColor: '#FFF1C4',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3,
  },
  locked: { backgroundColor: 'rgba(251,243,220,0.85)', borderColor: 'rgba(120,88,28,0.9)' },
  num: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 14, color: INK, includeFontPadding: false },
  stars: { position: 'absolute', bottom: -6, fontSize: 10, color: '#FFE08A', letterSpacing: -1, ...shadow },
})
