import React, { useEffect, useMemo, useRef } from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { GATES, TIERS, isChallenge, levelOpen, tierOf } from '@/games/road'
import { MAP_H, MAP_PLACES, MAP_W } from '@/games/mapPlaces'
import { useGames } from '@/store/games'
import { toArabicNum } from '@/achievements/tracks'

const MAP = require('../../assets/games/road-map.jpg')
const PLACES = require('../../assets/games/game-map.jpg')
/** The picture's own proportions (704 × 1504), less the wooden frame along its foot. */
const MAP_RATIO = 1504 / 704
const MAP_KEEP = 0.93

const GOLD = '#E8C46E'
const CREAM = '#FBF3DC'
const INK = '#2A2116'
/** Each disc's colour by its best medal: none, bronze, silver, gold. */
const METAL = [CREAM, '#C98A55', '#D5DADF', GOLD]

/** Four levels to a row, the rows winding back and forth up the map. */
const PER_ROW = 4
const ROW_H = 92
/** The room a band's banner takes before its first row. */
const BAND_GAP = 74
const D = 48
const D_BIG = 58

/**
 * One gate of the islands map, inside: its levels winding up the map from
 * its foot, the first at the bottom. Where a harder band begins its banner
 * stands under it; every tenth level is a challenge, drawn larger. A level
 * opens when the one before it is passed, and takes the colour of its best
 * medal.
 */
export default function GateScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW, height: SH } = useWindowDimensions()
  const path = useGames((s) => s.path) ?? {}
  const scroll = useRef<ScrollViewInstance>(null)
  const { g } = useLocalSearchParams<{ g: string }>()
  const gi = Math.max(0, Math.min(GATES.length - 1, Number(g) || 0))
  const gate = GATES[gi]
  // The gate's own place on «خريطة ورد», enlarged to fill the screen behind its levels.
  const place = MAP_PLACES[gi].band
  const zoom = place ? Math.max(SH / (place.bottom - place.top), SW / MAP_W) : 1
  const zoomLeft = place ? Math.min(0, Math.max(SW - MAP_W * zoom, SW / 2 - place.cx * zoom)) : 0
  const zoomTop = place ? -place.top * zoom + (SH - (place.bottom - place.top) * zoom) / 2 : 0
  const FROM = gate.from
  const COUNT = gate.to - gate.from + 1
  // The gate's three steps of ten, each under its own banner.
  const bands = TIERS.map((tier, i) => ({ ...tier, at: FROM + i * 10 })).filter((b) => b.at <= gate.to)

  const mine = Array.from({ length: COUNT }, (_, i) => path[FROM + i] ?? 0)
  const passed = mine.filter((t) => t > 0).length
  const count = (tier: number) => mine.filter((t) => t === tier).length
  const current = Array.from({ length: COUNT }, (_, i) => FROM + i).find((n) => !(path[n] > 0)) ?? gate.to

  const topPad = insets.top + 150
  const bottomPad = insets.bottom + 130
  const rows = Math.ceil(COUNT / PER_ROW)
  const total = topPad + rows * ROW_H + bands.length * BAND_GAP + bottomPad

  // Every level's place, in left-to-right numbers as the SVG draws them.
  const spots = useMemo(() => {
    const margin = 52
    const span = SW - margin * 2
    return Array.from({ length: COUNT }, (_, i) => {
      const n = FROM + i
      const row = Math.floor(i / PER_ROW)
      const col = i % PER_ROW
      // The first row runs from the right, the reading side; the next comes back.
      const k = row % 2 === 0 ? PER_ROW - 1 - col : col
      const bandsIn = bands.filter((b) => b.at <= n).length
      const x = margin + (span * k) / (PER_ROW - 1)
      const y = total - bottomPad - row * ROW_H - bandsIn * BAND_GAP + BAND_GAP - Math.sin((col / (PER_ROW - 1)) * Math.PI) * 14
      return { n, x, y }
    })
  }, [SW, total, bottomPad, FROM, COUNT])

  // One smooth line through them all.
  const line = useMemo(() => {
    let d = `M ${spots[0].x} ${spots[0].y}`
    for (let i = 1; i < spots.length; i++) {
      const p0 = spots[Math.max(0, i - 2)]
      const p1 = spots[i - 1]
      const p2 = spots[i]
      const p3 = spots[Math.min(spots.length - 1, i + 1)]
      const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }
      const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }
      d += ` C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p2.x} ${p2.y}`
    }
    return d
  }, [spots])

  // The map laid end to end up the road, every other copy turned about.
  const mapH = SW * MAP_RATIO * MAP_KEEP
  const copies = Math.ceil(total / mapH)

  // Open on the level to play next.
  useEffect(() => {
    const t = setTimeout(() => {
      scroll.current?.scrollTo({ y: Math.max(0, spots[current - FROM].y - SH * 0.55), animated: false })
    }, 30)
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
      {place ? (
        <>
          {/* Placed from the start edge, the right in this RTL app, so x is mirrored. */}
          <Image
            source={PLACES}
            style={{ position: 'absolute', top: zoomTop, start: SW - zoomLeft - MAP_W * zoom, width: MAP_W * zoom, height: MAP_W * zoom * (MAP_H / MAP_W) }}
            resizeMode="cover"
          />
          <View style={[StyleSheet.absoluteFill, s.placeDim]} pointerEvents="none" />
        </>
      ) : null}
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ height: total }}>
        {!place && Array.from({ length: copies }, (_, i) => (
          <View key={i} style={[s.mapCopy, { top: total - (i + 1) * mapH, height: mapH, width: SW }]}>
            <Image
              source={MAP}
              style={{ width: SW, height: SW * MAP_RATIO, transform: i % 2 ? [{ scaleX: -1 }] : undefined }}
              resizeMode="cover"
            />
          </View>
        ))}
        {!place && Array.from({ length: copies - 1 }, (_, i) => (
          <LinearGradient
            key={i}
            pointerEvents="none"
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)', 'rgba(0,0,0,0)']}
            style={[s.seam, { top: total - (i + 1) * mapH - 40 }]}
          />
        ))}

        <Svg width={SW} height={total} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={line} stroke="rgba(42,33,22,0.55)" strokeWidth={12} fill="none" strokeLinecap="round" />
          <Path d={line} stroke={GOLD} strokeWidth={4} strokeDasharray="10 8" fill="none" strokeLinecap="round" />
        </Svg>

        {/* Each band's banner, just under its first level: the road climbs. */}
        {bands.map((b) => {
          const first = spots[b.at - FROM]
          return (
            <View key={b.name} style={[s.banner, { top: first.y + D_BIG / 2 + 18 }]} pointerEvents="none">
              <Text style={s.bannerName}>المستويات {toArabicNum(b.at - FROM + 1)}–{toArabicNum(b.at - FROM + 10)}</Text>
              <Text style={s.bannerRule}>
                {b.name} · {toArabicNum(b.slips)} {b.slips > 2 ? 'غلطات' : 'غلطتين'} مسموح
              </Text>
            </View>
          )
        })}

        {spots.map(({ n, x, y }) => {
          const tier = path[n] ?? 0
          const unlocked = levelOpen(path, n)
          const big = isChallenge(n)
          const size = big ? D_BIG : D
          const here = n === current && !tier
          return (
            // Placed from the start edge, the right in this RTL app, so every x is mirrored.
            <View key={n} style={[s.spot, { start: SW - x - size / 2 - 6, top: y - size / 2 - 6, width: size + 12 }]}>
              <PressableScale onPress={() => open(n)} haptic="Light" scaleTo={0.9} accessibilityLabel={`المستوى ${n}`}>
                {/* Every level a gold medal: a ring round a face, dimmed while locked, a white halo on the one to play. */}
                <View style={[s.halo, { width: size + 12, height: size + 12, borderRadius: (size + 12) / 2, borderColor: here ? '#FFFFFF' : 'transparent' }]}>
                  <View style={[s.medal, { width: size, height: size, borderRadius: size / 2, opacity: unlocked ? 1 : 0.55 }]}>
                    <View style={[s.face, { width: size - 10, height: size - 10, borderRadius: (size - 10) / 2 }]}>
                      {!unlocked ? (
                        <Icon name="lock" size={15} color={INK} />
                      ) : big ? (
                        <Icon name="trophy" size={20} color={INK} />
                      ) : (
                        <Text style={s.num}>{toArabicNum(n - FROM + 1)}</Text>
                      )}
                    </View>
                  </View>
                </View>
              </PressableScale>
              {/* The medal won here, as stars: one bronze, two silver, three gold. */}
              {tier ? <Text style={s.stars}>{'★'.repeat(tier)}</Text> : null}
            </View>
          )
        })}
      </ScrollView>

      {/* The header, over a shade so it reads on the map. */}
      <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0.7)', 'rgba(0,0,0,0)']} style={[s.topShade, { height: insets.top + 150 }]} />
      <View style={[s.header, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <View style={s.headRow}>
          <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
            <View style={s.back}><Icon name="arrow" size={18} color="#FFFFFF" /></View>
          </PressableScale>
          <View style={s.flex} />
          <View style={s.chip}>
            <Text style={s.chipTxt}>{toArabicNum(passed)} من {toArabicNum(COUNT)}</Text>
          </View>
        </View>
        <Text style={s.title}>{gate.name}</Text>
        <View style={s.metals}>
          {[['برونزي', 1], ['فضي', 2], ['ذهبي', 3]].map(([name, tier]) => (
            <View key={name} style={s.metal}>
              <View style={[s.metalDot, { backgroundColor: METAL[tier as number] }]} />
              <Text style={s.metalTxt}>{toArabicNum(count(tier as number))} {name}</Text>
            </View>
          ))}
          <Text style={s.metalTxt}>· {TIERS[tierOf(current)].name}</Text>
        </View>
      </View>
    </View>
  )
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 }

const s = StyleSheet.create({
  placeDim: { backgroundColor: 'rgba(0,0,0,0.18)' },
  screen: { flex: 1, backgroundColor: '#0E0B08' },
  flex: { flex: 1 },
  mapCopy: { position: 'absolute', start: 0, overflow: 'hidden' },
  seam: { position: 'absolute', start: 0, end: 0, height: 80 },
  spot: { position: 'absolute', alignItems: 'center' },
  disc: { alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, color: INK },
  halo: { alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  medal: { alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD, borderWidth: 2, borderColor: '#9A7526' },
  face: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3D98E', borderWidth: 1.5, borderColor: '#B8892B' },
  stars: { fontSize: 11, color: '#FFE08A', marginTop: -4, letterSpacing: 1, ...shadow },
  banner: {
    position: 'absolute', alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 6, borderRadius: 16,
    backgroundColor: 'rgba(251,243,220,0.94)', borderWidth: 2, borderColor: GOLD, alignItems: 'center',
  },
  bannerName: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, color: INK },
  bannerRule: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 11, color: '#8A6A1E' },
  topShade: { position: 'absolute', top: 0, start: 0, end: 0 },
  header: { position: 'absolute', top: 0, start: 0, end: 0, paddingHorizontal: 16, gap: 4 },
  headRow: { flexDirection: 'row', alignItems: 'center' },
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
  metals: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metal: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metalDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: GOLD },
  metalTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 12.5, color: CREAM, ...shadow },
})
