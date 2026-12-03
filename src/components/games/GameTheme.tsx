import React from 'react'
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import type { EmberPalette } from '@/components/EmberTheme'

/**
 * The games' own look: cream paper, deep green and gold — a page of an old
 * book under a mosque at dusk. The same in the app's light and dark modes,
 * like a board game is, and shaped like the Ember palette so each game can
 * take it by changing one import.
 */
export const GREEN = '#24452F'
export const GREEN_DEEP = '#18311F'
export const CREAM = '#FBF4E2'
export const PAPER = '#F1E4C3'
export const GOLD = '#B8892B'
export const GOLD_LIGHT = '#E8C46E'

export const G: EmberPalette = {
  bg: PAPER,
  card: CREAM,
  card2: '#FFF9EC',
  border: 'rgba(154,117,38,0.5)',
  shine: 'rgba(255,255,255,0.7)',
  text: '#1F2A1B',
  muted: 'rgba(31,42,27,0.66)',
  faint: 'rgba(31,42,27,0.38)',
  gold: GOLD,
  goldDeep: '#8A6A1E',
  goldSoft: 'rgba(184,137,43,0.2)',
  good: '#2E7D4F',
  bad: '#B3261E',
  wash: 'rgba(31,42,27,0.06)',
  wash2: 'rgba(31,42,27,0.1)',
  rule: 'rgba(31,42,27,0.1)',
  onGold: '#FFFFFF',
  field: '#FFFFFF',
  scrim: 'rgba(24,49,31,0.55)',
  sheet: CREAM,
  knob: GREEN,
  onKnob: CREAM,
  statusBar: 'light',
  dark: false,
}

/** The same shape as `emberSheet`, for a palette that does not change. */
export function gameSheet<T extends object>(make: (E: EmberPalette) => T): T {
  return make(G)
}

/** A cream card with a gold hairline. */
export function GameCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>
}

/**
 * A button: `white` is cream with dark words (the way on), `dark` is green
 * with cream words (everything else), `gold` is the prize.
 */
export function GameButton({ label, icon, onPress, kind = 'white', style }: {
  label: string
  icon?: IconName
  onPress: () => void
  kind?: 'white' | 'gold' | 'dark'
  style?: StyleProp<ViewStyle>
}) {
  const fg = kind === 'dark' ? CREAM : '#1F2A1B'
  const bg = kind === 'dark' ? GREEN : kind === 'gold' ? GOLD_LIGHT : CREAM
  return (
    <PressableScale onPress={onPress} haptic={kind === 'dark' ? 'Light' : 'Medium'} scaleTo={0.96} style={style}>
      <View style={[s.btn, { backgroundColor: bg }]}>
        {icon ? <Icon name={icon} size={17} color={fg} /> : null}
        <Text style={[s.btnTxt, { color: fg }]} numberOfLines={1}>{label}</Text>
      </View>
    </PressableScale>
  )
}

export function GameChip({ label, icon }: { label: string; icon?: IconName; tone?: 'dim' | 'gold' }) {
  return (
    <View style={s.chip}>
      {icon ? <Icon name={icon} size={14} color={GOLD_LIGHT} /> : null}
      <Text style={s.chipTxt}>{label}</Text>
    </View>
  )
}

const SCENE = require('../../../assets/games/islands.jpg')

/**
 * The page: the mosque on its island at the top, fading into the paper,
 * with back and `right` floating over it.
 */
export function GameScreen({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  return (
    <View style={[s.fill, { backgroundColor: PAPER }]}>
      <StatusBar style="light" />
      <View style={[s.scene, { height: insets.top + 210 }]} pointerEvents="none">
        <Image source={SCENE} style={s.sceneImg} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(24,49,31,0.35)', 'rgba(241,228,195,0)', PAPER]}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={[s.top, { paddingTop: insets.top + 6 }]}>
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
          <View style={s.back}>
            <Icon name="arrow" size={18} color={CREAM} />
          </View>
        </PressableScale>
        <View style={s.fill} />
        {right}
      </View>
      {children}
    </View>
  )
}

/** The stage's name and what to do, on a cream plaque with a gold edge. */
export function GamePlaque({ title, how }: { title: string; how?: string }) {
  return (
    <View style={s.plaque}>
      <Text style={s.plaqueTitle}>{title}</Text>
      {how ? <Text style={s.plaqueHow}>{how}</Text> : null}
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scene: { position: 'absolute', top: 0, start: 0, end: 0, overflow: 'hidden' },
  sceneImg: { width: '100%', height: '160%' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  back: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: GREEN, borderWidth: 1.5, borderColor: GOLD_LIGHT,
  },
  card: { backgroundColor: CREAM, borderRadius: 22, borderWidth: 1.5, borderColor: 'rgba(154,117,38,0.5)' },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 52, borderRadius: 26, paddingHorizontal: 18, borderWidth: 1.5, borderColor: GOLD,
  },
  btnTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17,
    backgroundColor: GREEN, borderWidth: 1, borderColor: GOLD_LIGHT,
  },
  chipTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: GOLD_LIGHT },
  plaque: {
    alignSelf: 'center', alignItems: 'center', gap: 2, paddingVertical: 12, paddingHorizontal: 26,
    backgroundColor: CREAM, borderRadius: 22, borderWidth: 2, borderColor: GOLD,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4,
  },
  plaqueTitle: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 24, color: GREEN_DEEP, textAlign: 'center' },
  plaqueHow: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 13, color: 'rgba(31,42,27,0.7)', textAlign: 'center' },
})
