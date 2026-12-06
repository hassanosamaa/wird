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
import { MAP_H, MAP_LEVELS, MAP_TRAILS, MAP_W } from '@/games/mapPlaces'
import { useGames } from '@/store/games'
import { toArabicNum } from '@/achievements/tracks'

const MAP = require('../../assets/games/game-map.jpg')

const GOLD = '#E8C46E'
const INK = '#2A2116'

/**
 * Points on screen to a pixel of the picture. The levels sit about
 * seventeen pixels apart on its trails, so it is shown large enough for a
 * finger: the map is panned up, down and across.
 */
const ZOOM = 1.55
/** A medal's size, and a locked level's dot. */
const D = 22
const DOT = 12
const BOX = D + 10

/**
 * «خريطة ورد»: the one picture, large, every level on its trails — from
 * the Quran island at its foot to the Haram at its top. The levels passed
 * and the one to play are gold medals with their number, every tenth a
 * cup; those still ahead are small dots, each opening when the one before
 * it is passed. It opens on the level to play.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW, height: SH } = useWindowDimensions()
  const path = useGames((s) => s.path) ?? {}
  const down = useRef<ScrollViewInstance>(null)
  const across = useRef<ScrollViewInstance>(null)

  const W = MAP_W * ZOOM
  const H = MAP_H * ZOOM
  const passedAll = Object.values(path).filter((t) => t > 0).length
  const current = Array.from({ length: ROAD_LENGTH }, (_, i) => i + 1).find((n) => !(path[n] > 0)) ?? ROAD_LENGTH

  const trails = useMemo(
    () => MAP_TRAILS.map((run) => run.map(([x, y], i) => `${i ? 'L' : 'M'} ${x * ZOOM} ${y * ZOOM}`).join(' ')),
    [],
  )

  // Open with the level to play a little under the middle of the screen.
  useEffect(() => {
    const [x, y] = MAP_LEVELS[current - 1]
    const t = setTimeout(() => {
      down.current?.scrollTo({ y: Math.max(0, Math.min(H - SH, y * ZOOM - SH * 0.55)), animated: false })
      across.current?.scrollTo({ x: Math.max(0, Math.min(W - SW, x * ZOOM - SW / 2)), animated: false })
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
      <ScrollView ref={down} showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never">
        {/* Laid out left to right like the picture itself: the app's RTL would mirror every level. */}
        <ScrollView
          ref={across}
          horizontal
          style={s.ltr}
          contentContainerStyle={s.ltr}
          showsHorizontalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
        >
          <View style={[s.ltr, { width: W, height: H }]}>
            <Image source={MAP} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} resizeMode="cover" />

            <Svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
              {trails.map((d, i) => (
                <React.Fragment key={i}>
                  <Path d={d} stroke="rgba(42,33,22,0.5)" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  <Path d={d} stroke={GOLD} strokeOpacity={0.85} strokeWidth={1.4} strokeDasharray="4 4" fill="none" strokeLinecap="round" />
                </React.Fragment>
              ))}
            </Svg>

            {MAP_LEVELS.map(([x, y], i) => {
              const n = i + 1
              const tier = path[n] ?? 0
              const unlocked = levelOpen(path, n)
              const here = n === current && !tier
              return (
                <View key={n} style={[s.spot, { left: x * ZOOM - BOX / 2, top: y * ZOOM - BOX / 2 }]}>
                  <PressableScale onPress={() => open(n)} haptic="Light" scaleTo={0.88} accessibilityLabel={`المستوى ${n}${unlocked ? '' : '، مقفول'}`}>
                    <View style={s.hit}>
                      {unlocked ? (
                        <View style={[s.halo, { borderColor: here ? '#FFFFFF' : 'transparent' }]}>
                          <View style={s.medal}>
                            {isChallenge(n) ? (
                              <Icon name="trophy" size={12} color={INK} />
                            ) : (
                              <Text style={s.num} numberOfLines={1} adjustsFontSizeToFit>{toArabicNum(n)}</Text>
                            )}
                          </View>
                        </View>
                      ) : (
                        <View style={s.dot} />
                      )}
                    </View>
                  </PressableScale>
                  {/* The medal won here, as stars: one bronze, two silver, three gold. */}
                  {tier ? <Text style={s.stars} pointerEvents="none">{'★'.repeat(tier)}</Text> : null}
                </View>
              )
            })}
          </View>
        </ScrollView>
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
  spot: { position: 'absolute', width: BOX, height: BOX, alignItems: 'center' },
  hit: { width: BOX, height: BOX, alignItems: 'center', justifyContent: 'center' },
  halo: { width: D + 6, height: D + 6, borderRadius: (D + 6) / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  medal: {
    width: D, height: D, borderRadius: D / 2, backgroundColor: GOLD, borderWidth: 1.5, borderColor: '#FFF1C4',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2,
  },
  num: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 10, color: INK, includeFontPadding: false },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: 'rgba(251,243,220,0.8)', borderWidth: 1.5, borderColor: 'rgba(120,88,28,0.95)' },
  stars: { position: 'absolute', bottom: -3, fontSize: 7, color: '#FFE08A', letterSpacing: -1, ...shadow },
})
