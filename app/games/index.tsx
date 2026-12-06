import React, { useEffect, useRef } from 'react'
import { Image, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { GATES, ROAD_LENGTH, gateOpen, gateProgress } from '@/games/road'
import { MAP_H, MAP_PLACES, MAP_W } from '@/games/mapPlaces'
import { useGames } from '@/store/games'
import { toArabicNum } from '@/achievements/tracks'

const MAP = require('../../assets/games/game-map.jpg')

const GOLD = '#E8C46E'
const CREAM = '#FBF3DC'
const INK = '#2A2116'

/**
 * «خريطة ورد»: the whole map, from the Quran island at its foot to the
 * final challenge at its top, each gate a gold medallion on its place,
 * opening one after another. It opens on the gate in play, and a gate
 * opens onto its own thirty levels over its place.
 */
export default function GamesMapScreen() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { width: SW, height: SH } = useWindowDimensions()
  const path = useGames((s) => s.path) ?? {}
  const scroll = useRef<ScrollViewInstance>(null)

  const H = SW * (MAP_H / MAP_W)
  const D = Math.round(SW * 0.2)
  const passedAll = Object.values(path).filter((t) => t > 0).length

  const playing = Math.max(0, GATES.findIndex((_, i) => !gateProgress(path, i).done))
  useEffect(() => {
    const t = setTimeout(() => {
      const y = MAP_PLACES[playing].spot.y * H
      scroll.current?.scrollTo({ y: Math.max(0, Math.min(H - SH, y - SH * 0.55)), animated: false })
    }, 30)
    return () => clearTimeout(t)
  }, [])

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
      <ScrollView ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ height: Math.max(H, SH) }}>
        <Image source={MAP} style={{ width: SW, height: H }} resizeMode="cover" />

        {GATES.map((g, i) => {
          const p = gateProgress(path, i)
          const unlocked = gateOpen(path, i)
          const at = MAP_PLACES[i].spot
          return (
            // Placed from the start edge, the right in this RTL app, so every x is mirrored.
            <View key={g.name} style={[s.medal, { width: D, height: D, borderRadius: D / 2, start: SW - at.x * SW - D / 2, top: at.y * H - D / 2 }]}>
              <PressableScale onPress={() => open(i)} haptic="Light" scaleTo={0.93} accessibilityLabel={`${g.name}${unlocked ? '' : '، مقفولة'}`}>
                <View style={[s.ring, { width: D, height: D, borderRadius: D / 2, borderColor: p.done ? '#FFF1C4' : GOLD }]}>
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

/** Over a picture, in either theme: white words on shade, black on the cream bands. */
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0E0B08' },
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
