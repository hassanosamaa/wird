import React from 'react'
import { startNextLevel } from '@/games/levelUp'
import { LEVEL_NAME, MAX_LEVEL } from '@/games/worlds'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { WORLDS, type WorldId } from '@/games/worlds'
import { useGames, worldOpen, worldProgress } from '@/store/games'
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
/** The journey's end, past the last world: the trophy on the bridge. */
const END = { x: 0.46, y: 0.87 }

const GOLD = '#E8C46E'
const CREAM = '#FBF3DC'
const INK = '#2A2116'

/** A point along a quadratic curve. */
const along = (a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }, t: number) => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
})

/**
 * «رحلة في عالم المعرفة»: the five islands across the whole screen, each
 * world a gold medallion on its island, opening one after another.
 *
 * From each world to the next run eight stepping stones, one for each of its
 * stages, turning gold as they are passed — so the way to the next island
 * is paved by finishing this one. The last world's stones lead to the
 * trophy at the journey's end.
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
  const level = useGames((s) => s.level)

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

  const passedAll = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).passed, 0)
  const totalAll = WORLDS.reduce((sum, w) => sum + worldProgress(stars, w.id).total, 0)
  const allDone = passedAll === totalAll

  // Screen coordinates, left to right, as SVG always lays them out.
  const pts = WORLDS.map((w) => ({ x: ox + SPOT[w.id].x * iw, y: oy + SPOT[w.id].y * ih }))
  const end = { x: ox + END.x * iw, y: oy + END.y * ih }
  const R = D / 2 + 4
  const TROPHY = 26

  // Each world's road: from its rim to the next one's (the trophy's, for the last), with its stages as stones along it.
  const roads = WORLDS.map((w, i) => {
    const a = pts[i]
    const b = i + 1 < pts.length ? pts[i + 1] : end
    const rb = i + 1 < pts.length ? R : TROPHY + 4
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const ux = (b.x - a.x) / len
    const uy = (b.y - a.y) / len
    const from = { x: a.x + ux * R, y: a.y + uy * R }
    const to = { x: b.x - ux * rb, y: b.y - uy * rb }
    const bend = i % 2 ? -16 : 16
    const ctl = { x: (from.x + to.x) / 2 - uy * bend, y: (from.y + to.y) / 2 + ux * bend }
    const n = w.stages.length
    const stones = w.stages.map((st, k) => ({ ...along(from, ctl, to, (k + 1) / (n + 1)), done: stars[st.id] != null }))
    return { d: `M ${from.x} ${from.y} Q ${ctl.x} ${ctl.y} ${to.x} ${to.y}`, stones }
  })

  const open = (i: number) => {
    const w = WORLDS[i]
    if (!worldOpen(stars, w.id)) {
      showAlert('الجزيرة دي لسه مقفولة', `خلّص ${WORLDS[i - 1].name} الأول، وبعدها تتفتحلك ${w.name}.`)
      return
    }
    router.push(`/games/${w.id}` as never)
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

      {/* The roads and their stones: gold for a stage passed, cream for one ahead. */}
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

      {/* The journey's end: once all five are done, the way into the next, harder level. */}
      <View style={[s.trophyWrap, { start: SW - end.x - TROPHY, top: end.y - TROPHY }]}>
        <PressableScale
          onPress={() => allDone
            ? startNextLevel(level, () => {})
            : showAlert('آخر الرحلة', `خلّص العوالم الخمسة في ${LEVEL_NAME[level - 1]}، وبعدها يتفتح ${level < MAX_LEVEL ? LEVEL_NAME[level] : 'اللعب من الأول'}.`)}
          haptic="Medium"
          scaleTo={0.9}
          accessibilityLabel="آخر الرحلة"
        >
          <View style={[s.trophy, { width: TROPHY * 2, height: TROPHY * 2, borderRadius: TROPHY, borderColor: allDone ? '#FFF1C4' : GOLD, backgroundColor: allDone ? GOLD : 'rgba(42,33,22,0.55)' }]}>
            <Icon name="trophy" size={24} color={allDone ? INK : GOLD} />
          </View>
        </PressableScale>
      </View>

      {WORLDS.map((w, i) => {
        const p = worldProgress(stars, w.id)
        const unlocked = worldOpen(stars, w.id)
        return (
          <View
            key={w.id}
            style={[s.medal, { width: D, height: D, borderRadius: D / 2, start: SW - pts[i].x - D / 2, top: pts[i].y - D / 2 }]}
          >
            <PressableScale onPress={() => open(i)} haptic="Light" scaleTo={0.93} accessibilityLabel={`${w.name}${unlocked ? '' : '، مقفولة'}`}>
              <View style={[s.ring, { width: D, height: D, borderRadius: D / 2, borderColor: p.done ? '#FFF1C4' : GOLD }]}>
                {/* A clear window onto the island; a lock over it while the world is closed. */}
                <View style={[s.face, !unlocked && s.faceLocked]}>
                  {!unlocked ? (
                    <View style={s.lock}>
                      <Icon name="lock" size={Math.round(D * 0.18)} color={INK} />
                    </View>
                  ) : p.done ? (
                    <View style={s.lock}>
                      <Icon name="check" size={Math.round(D * 0.18)} color={INK} />
                    </View>
                  ) : null}
                </View>
                <View style={s.band}>
                  <Text style={[s.name, { fontSize: Math.max(11, Math.round(D * 0.14)) }]} numberOfLines={1} adjustsFontSizeToFit>
                    {w.name}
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

      {/* The header, floating over the scene. */}
      <View style={[s.header, { paddingTop: insets.top + 6 }]}>
        <View style={s.headRow}>
          <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
            <View style={s.back}>
              <Icon name="arrow" size={18} color="#FFFFFF" />
            </View>
          </PressableScale>
          <View style={s.flex} />
          <PressableScale onPress={() => router.push('/games/road' as never)} haptic="Light" scaleTo={0.94} accessibilityLabel="طريق المئة">
            <View style={[s.chip, s.roadChip]}>
              <Icon name="trophy" size={13} color={INK} />
              <Text style={[s.chipTxt, { color: INK }]}>طريق المئة</Text>
            </View>
          </PressableScale>
          <View style={s.chip}>
            <Text style={s.chipTxt}>{toArabicNum(passedAll)} من {toArabicNum(totalAll)} مرحلة</Text>
          </View>
        </View>
        <Text style={s.title}>رحلة في عالم المعرفة</Text>
        <Text style={s.level}>{LEVEL_NAME[level - 1]}{level > 1 ? ' · أصعب' : ''}</Text>
      </View>

      {allDone ? (
        <View style={[s.doneCard, { bottom: insets.bottom + 18 }]}>
          <Text style={s.doneTxt}>
            {level < MAX_LEVEL ? `خلّصت ${LEVEL_NAME[level - 1]}! ${LEVEL_NAME[level]} مستنيك بأسئلة أصعب` : 'خلّصت أصعب مستوى!'}
          </Text>
          <PressableScale onPress={() => startNextLevel(level, () => {})} haptic="Medium" scaleTo={0.95}>
            <View style={s.doneBtn}>
              <Icon name="trophy" size={16} color={INK} />
              <Text style={s.doneBtnTxt}>{level < MAX_LEVEL ? `ابدأ ${LEVEL_NAME[level]}` : 'العب الرحلة تاني'}</Text>
            </View>
          </PressableScale>
        </View>
      ) : null}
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
    paddingHorizontal: 12, height: 34, borderRadius: 17, justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.6)',
  },
  chipTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: GOLD },
  title: {
    fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 24, color: '#FFFFFF', textAlign: 'left',
    textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6,
  },
  trophyWrap: { position: 'absolute' },
  roadChip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: GOLD, borderColor: '#FFF1C4' },
  trophy: { alignItems: 'center', justifyContent: 'center', borderWidth: 2.5 },
  level: {
    fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 14, color: GOLD, textAlign: 'left', marginTop: -4,
    textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4,
  },
  doneCard: {
    position: 'absolute', start: 16, end: 16, padding: 14, gap: 10, borderRadius: 20, alignItems: 'center',
    backgroundColor: CREAM, borderWidth: 2, borderColor: GOLD,
  },
  doneTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 15, color: INK, textAlign: 'center' },
  doneBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, height: 46, borderRadius: 23,
    backgroundColor: GOLD, borderWidth: 2, borderColor: '#FFF1C4',
  },
  doneBtnTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, color: INK },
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
