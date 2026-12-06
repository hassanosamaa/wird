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
import { ROAD_LENGTH, isChallenge, levelOpen } from '@/games/road'
import { MAP_FOOT, MAP_H, MAP_LEVELS, MAP_W } from '@/games/mapPlaces'
import { useGames } from '@/store/games'
import { toArabicNum } from '@/achievements/tracks'

/** The map in six strips from top to bottom: one picture this tall is past what Android draws. */
const MAP = [
  require('../../assets/games/game-map-1.jpg'),
  require('../../assets/games/game-map-2.jpg'),
  require('../../assets/games/game-map-3.jpg'),
  require('../../assets/games/game-map-4.jpg'),
  require('../../assets/games/game-map-5.jpg'),
  require('../../assets/games/game-map-6.jpg'),
]

const GOLD = '#E8C46E'
const INK = '#2A2116'

/**
 * «خريطة ورد»: the one long picture the width of the phone, scrolled up and
 * down, every level on its winding road — from the stepping stones by the
 * Quran island at its foot to the Haram at its top. The levels passed and
 * the one to play are gold with their number, every tenth a cup; those
 * ahead are locked, each opening when the one before it is passed.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW, height: SH } = useWindowDimensions()
  const path = useGames((s) => s.path) ?? {}
  const scroll = useRef<ScrollViewInstance>(null)

  const k = SW / MAP_W
  const H = MAP_H * k
  // Room under the picture, so the first level clears the phone's own buttons.
  const FOOT = insets.bottom + 72
  // As large as the room between levels on the road lets them be.
  const D = Math.round(22 * k)
  const BOX = D + 10

  const passedAll = Object.values(path).filter((t) => t > 0).length
  const current = Array.from({ length: ROAD_LENGTH }, (_, i) => i + 1).find((n) => !(path[n] > 0)) ?? ROAD_LENGTH

  // A line from each level to the next, under them.
  const line = useMemo(
    () => MAP_LEVELS.map(([x, y], i) => `${i ? 'L' : 'M'} ${x * k} ${y * k}`).join(' '),
    [k],
  )

  // Open on the level to play, a little under the middle of the screen.
  useEffect(() => {
    const y = MAP_LEVELS[current - 1][1] * k
    const t = setTimeout(() => {
      scroll.current?.scrollTo({ y: Math.max(0, Math.min(H + FOOT - SH, y - SH * 0.55)), animated: false })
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

  return (
    <View style={s.screen}>
      <StatusBar style="light" />
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} overScrollMode="never" contentContainerStyle={{ paddingBottom: FOOT, backgroundColor: MAP_FOOT }}>
        {/* Laid out left to right like the picture itself: the app's RTL would mirror every level. */}
        <View style={[s.ltr, { width: SW, height: H }]}>
          {MAP.map((src, i) => {
            const top = Math.round((i * H) / MAP.length)
            const next = Math.round(((i + 1) * H) / MAP.length)
            // A point of overlap so no hairline shows between the strips.
            return (
              <Image key={i} source={src} style={{ position: 'absolute', left: 0, top, width: SW, height: next - top + (i < MAP.length - 1 ? 1 : 0) }} resizeMode="stretch" />
            )
          })}

          <Svg width={SW} height={H} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
            <Path d={line} stroke="rgba(42,33,22,0.45)" strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Path d={line} stroke={GOLD} strokeOpacity={0.9} strokeWidth={2} strokeDasharray="6 5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </Svg>

          {MAP_LEVELS.map(([x, y], i) => {
            const n = i + 1
            const tier = path[n] ?? 0
            const unlocked = levelOpen(path, n)
            const here = n === current && !tier
            return (
              <View key={n} style={[s.spot, { left: x * k - BOX / 2, top: y * k - BOX / 2, width: BOX, height: BOX }]}>
                <PressableScale onPress={() => open(n)} haptic="Light" scaleTo={0.88} accessibilityLabel={`المستوى ${n}${unlocked ? '' : '، مقفول'}`}>
                  <View style={[s.halo, { width: BOX, height: BOX, borderRadius: BOX / 2, borderColor: here ? '#FFFFFF' : 'transparent' }]}>
                    <View style={[s.medal, { width: D, height: D, borderRadius: D / 2 }, !unlocked && s.locked]}>
                      {!unlocked ? (
                        <Icon name="lock" size={Math.round(D * 0.45)} color="#FFFFFF" />
                      ) : isChallenge(n) ? (
                        <Icon name="trophy" size={Math.round(D * 0.55)} color={INK} />
                      ) : (
                        <Text style={[s.num, { fontSize: Math.round(D * 0.42) }]} numberOfLines={1} adjustsFontSizeToFit>{toArabicNum(n)}</Text>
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
  ltr: { direction: 'ltr' },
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
  spot: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  halo: { borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  medal: {
    backgroundColor: GOLD, borderWidth: 2, borderColor: '#FFF1C4',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2,
  },
  // Glass: the picture showing through a pale pane, a bright rim, a white lock.
  locked: { backgroundColor: 'rgba(255,255,255,0.28)', borderColor: 'rgba(255,255,255,0.85)', borderWidth: 1.5 },
  num: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: INK, includeFontPadding: false },
  stars: { position: 'absolute', bottom: -5, fontSize: 8, color: '#FFE08A', letterSpacing: -1, ...shadow },
})
