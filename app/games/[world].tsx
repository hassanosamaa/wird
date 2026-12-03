import React from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Path } from 'react-native-svg'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { LEVEL_NAME, worldOf, type GameKind } from '@/games/worlds'
import { isOpen, useGames, worldOpen, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'

const SCENE = require('../../assets/games/islands.jpg')

/** The Quran world's own pictures, one per stage, in order. */
const ART = [
  require('../../assets/games/stages/01_letters.png'),
  require('../../assets/games/stages/02_complete_ayah.png'),
  require('../../assets/games/stages/03_surah_hunter.png'),
  require('../../assets/games/stages/04_surah_map.png'),
  require('../../assets/games/stages/05_quran_quiz.png'),
  require('../../assets/games/stages/06_crossword.png'),
  require('../../assets/games/stages/07_ayah_challenge.png'),
  require('../../assets/games/stages/08_final_challenge.png'),
] as const

/** The other worlds borrow them by the kind of game. */
const ART_BY_KIND: Record<GameKind, ImageSourcePropType> = {
  scramble: ART[0], fillblank: ART[1], wordsearch: ART[2], order: ART[3],
  map: ART[3], quiz: ART[4], crossword: ART[5], match: ART[6],
}

const KIND_LABEL: Record<GameKind, string> = {
  scramble: 'حروف', wordsearch: 'شبكة', fillblank: 'أكمل', crossword: 'متقاطعة',
  order: 'ترتيب', map: 'خريطة', match: 'توصيل', quiz: 'أسئلة',
}

const GOLD = '#E8C46E'
const GOLD_DEEP = '#B8892B'
const CREAM = '#FBF3DC'
const INK = '#2A2116'

/** Each stone's step to the side, as a share of the screen's width. */
const SWAY = [0, -0.07, 0.04, 0.08, 0.02, -0.06, 0.04, 0]
const CARD_H = 68
const GAP = 20

/**
 * One island: its eight stages as cream tags down a glowing path over the
 * scene, each with its picture, the next one open and the rest locked
 * until it is passed.
 */
export default function WorldScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW } = useWindowDimensions()
  const { world: id } = useLocalSearchParams<{ world: string }>()
  const world = worldOf(id ?? '')
  const stars = useGames((s) => s.stars)
  const level = useGames((s) => s.level)
  if (!world) return <View style={s.screen} />
  // Reached before the world before it is finished (an old link): back to the map.
  if (!worldOpen(stars, world.id)) {
    return (
      <View style={[s.screen, s.closed]}>
        <Icon name="lock" size={36} color={GOLD} />
        <Text style={s.closedTxt}>{world.name} بتتفتح لما تخلّص الجزيرة اللي قبلها</Text>
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.95}>
          <View style={s.cert}>
            <Text style={s.certTxt}>ارجع للخريطة</Text>
          </View>
        </PressableScale>
      </View>
    )
  }

  const p = worldProgress(stars, world.id)
  const CW = Math.min(300, SW * 0.72)
  const top = insets.top + 120
  // Each stage's centre, left to right as SVG lays it out.
  const pts = world.stages.map((_, i) => ({
    x: SW / 2 + SWAY[i % SWAY.length] * SW,
    y: top + i * (CARD_H + GAP) + CARD_H / 2,
  }))
  const pathH = top + world.stages.length * (CARD_H + GAP)
  // One smooth line through every centre; the tags cover it, the gaps show it glowing.
  const d = pts
    .map((pt, i) => {
      if (i === 0) return `M ${pt.x} ${pt.y}`
      const a = pts[i - 1]
      const h = (pt.y - a.y) / 2
      return `C ${a.x} ${a.y + h} ${pt.x} ${pt.y - h} ${pt.x} ${pt.y}`
    })
    .join(' ')

  return (
    <View style={s.screen}>
      <StatusBar style="light" />
      <Image source={SCENE} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={3} />
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.1)', 'rgba(0,0,0,0.35)']}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView contentContainerStyle={{ height: pathH + insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        <Svg width={SW} height={pathH} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path d={d} stroke={GOLD} strokeOpacity={0.4} strokeWidth={12} fill="none" strokeLinecap="round" />
          <Path d={d} stroke="#FFF1C4" strokeWidth={3} fill="none" strokeLinecap="round" />
        </Svg>

        {world.stages.map((stage, i) => {
          const open = isOpen(stars, world.id, i)
          const passed = stars[stage.id] != null
          const current = open && !passed
          const art = world.id === 'quran' ? ART[i] : i === world.stages.length - 1 ? ART[7] : ART_BY_KIND[stage.kind]
          return (
            // Placed from the start edge, the right in this RTL app, so the x is mirrored.
            <View key={stage.id} style={[s.slot, { width: CW, height: CARD_H, top: pts[i].y - CARD_H / 2, start: SW - pts[i].x - CW / 2 }]}>
              <PressableScale
                onPress={() => open && router.push({ pathname: '/games/play', params: { stage: stage.id } } as never)}
                disabled={!open}
                haptic="Light"
                scaleTo={0.95}
                accessibilityLabel={`${stage.title}${open ? '' : '، مقفولة'}`}
              >
                <View style={[s.card, { height: CARD_H, borderColor: current ? GOLD : 'rgba(184,137,43,0.55)', borderWidth: current ? 2.5 : 1.5 }]}>
                  <View style={[s.disc, open ? s.discOpen : s.discLocked]}>
                    {open ? (
                      <Text style={s.discTxt}>{toArabicNum(i + 1)}</Text>
                    ) : (
                      <Icon name="lock" size={16} color="#FFFFFF" />
                    )}
                  </View>
                  <View style={s.flex}>
                    <Text style={s.stageTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{stage.title}</Text>
                    <Text style={s.stageKind} numberOfLines={1}>
                      {passed ? 'تمّت ✓' : KIND_LABEL[stage.kind]}
                    </Text>
                  </View>
                  <Image source={art} style={s.art} resizeMode="contain" />
                </View>
              </PressableScale>
            </View>
          )
        })}

        {p.done ? (
          <View style={[s.certWrap, { top: pathH + 8 }]}>
            <PressableScale onPress={() => router.push({ pathname: '/games/certificate', params: { world: world.id } } as never)} haptic="Medium" scaleTo={0.95}>
              <View style={s.cert}>
                <Icon name="trophy" size={18} color={INK} />
                <Text style={s.certTxt}>شهادة الإنجاز</Text>
              </View>
            </PressableScale>
          </View>
        ) : null}
      </ScrollView>

      {/* The header: back, the world's name on a plaque, and its stars. */}
      <View style={[s.header, { paddingTop: insets.top + 6 }]} pointerEvents="box-none">
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
          <View style={s.round}>
            <Icon name="arrow" size={18} color="#FFFFFF" />
          </View>
        </PressableScale>
        <View style={s.plaque}>
          <Text style={s.plaqueTitle} numberOfLines={1}>{world.name}</Text>
          <Text style={s.plaqueSub}>
            {p.done ? 'خلّصت كل المراحل' : `${toArabicNum(p.passed)} من ${toArabicNum(p.total)} مراحل`} · {LEVEL_NAME[level - 1]}
          </Text>
        </View>
        <View style={s.chip}>
          <Text style={s.chipTxt}>{toArabicNum(p.passed)}/{toArabicNum(p.total)}</Text>
        </View>
      </View>
    </View>
  )
}

/** Over a photograph, in either theme: fixed paper, ink and gold. */
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E0B08' },
  closed: { alignItems: 'center', justifyContent: 'center', gap: 18, padding: 32 },
  closedTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17, color: CREAM, textAlign: 'center', lineHeight: 28 },
  flex: { flex: 1, gap: 1 },
  slot: { position: 'absolute' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingStart: 8, paddingEnd: 4, borderRadius: CARD_H / 2,
    backgroundColor: CREAM,
    shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 5,
  },
  disc: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  discOpen: { backgroundColor: GOLD, borderColor: '#FFF1C4' },
  discLocked: { backgroundColor: 'rgba(42,33,22,0.45)', borderColor: 'rgba(184,137,43,0.6)' },
  discTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17, color: INK },
  stageTitle: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 15, color: INK, textAlign: 'left' },
  stageKind: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, color: GOLD_DEEP, textAlign: 'left' },
  art: { width: 58, height: 58 },
  certWrap: { position: 'absolute', start: 0, end: 0, alignItems: 'center' },
  cert: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, height: 48, borderRadius: 24,
    backgroundColor: GOLD, borderWidth: 2, borderColor: '#FFF1C4',
  },
  certTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, color: INK },
  header: { position: 'absolute', top: 0, start: 0, end: 0, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.6)',
  },
  plaque: {
    flex: 1, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16,
    backgroundColor: 'rgba(30,22,12,0.85)', borderWidth: 2, borderColor: GOLD,
  },
  plaqueTitle: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 20, color: '#FFF1C4' },
  plaqueSub: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, color: GOLD },
  chip: {
    paddingHorizontal: 12, height: 34, borderRadius: 17, justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)', borderWidth: 1, borderColor: 'rgba(232,196,110,0.6)',
  },
  chipTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: GOLD },
})
