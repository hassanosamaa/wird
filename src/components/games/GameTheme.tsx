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
 * The games' own look: a warm cream page under the island picture, white
 * cards with a soft shadow, ink for the main button and the step in play,
 * gold for what is done. The same in the app's light and dark modes, like a
 * board game is, and shaped like the Ember palette so each game takes it by
 * changing one import.
 */
export const INK = '#1C1A17'
export const PAGE = '#F7F1E6'
export const BEIGE = '#EFE4D0'
export const GOLD = '#C9A24C'
export const GOLD_LIGHT = '#E3C26F'
// Kept for the few that still name them.
export const GREEN = INK
export const GREEN_DEEP = INK
export const CREAM = '#FFFDF8'
export const PAPER = PAGE

export const G: EmberPalette = {
  bg: PAGE,
  card: '#FFFFFF',
  card2: '#FFFDF8',
  border: 'rgba(150,120,70,0.22)',
  shine: 'rgba(255,255,255,0.7)',
  text: INK,
  muted: '#7A6F62',
  faint: 'rgba(28,26,23,0.32)',
  gold: GOLD,
  goldDeep: '#9A7A2E',
  goldSoft: 'rgba(201,162,76,0.16)',
  good: '#2E7D4F',
  bad: '#D64534',
  wash: 'rgba(28,26,23,0.05)',
  wash2: BEIGE,
  rule: 'rgba(28,26,23,0.08)',
  onGold: '#FFFFFF',
  field: '#FFFFFF',
  scrim: 'rgba(20,18,15,0.5)',
  sheet: '#FFFFFF',
  knob: INK,
  onKnob: CREAM,
  statusBar: 'light',
  dark: false,
}

/** The same shape as `emberSheet`, for a palette that does not change. */
export function gameSheet<T extends object>(make: (E: EmberPalette) => T): T {
  return make(G)
}

/** A white card with a hairline and a soft shadow. */
export function GameCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>
}

/**
 * A button: `white` is the main one — ink with cream words — `dark` the
 * quiet one, white with a hairline, and `gold` the prize. `badge`: a small
 * count at its end, as on «حرف مساعد».
 */
export function GameButton({ label, icon, onPress, kind = 'white', badge, style }: {
  label: string
  icon?: IconName
  onPress: () => void
  kind?: 'white' | 'gold' | 'dark'
  badge?: string
  style?: StyleProp<ViewStyle>
}) {
  const main = kind === 'white'
  const fg = main ? CREAM : INK
  const bg = main ? INK : kind === 'gold' ? GOLD_LIGHT : '#FFFFFF'
  return (
    <PressableScale onPress={onPress} haptic={main ? 'Medium' : 'Light'} scaleTo={0.96} style={style}>
      <View style={[s.btn, { backgroundColor: bg, borderColor: main ? INK : kind === 'gold' ? GOLD : 'rgba(150,120,70,0.35)' }]}>
        {icon ? <Icon name={icon} size={17} color={main ? GOLD_LIGHT : fg} /> : null}
        <Text style={[s.btnTxt, { color: fg }]} numberOfLines={1}>{label}</Text>
        {badge != null ? (
          <View style={[s.badge, { backgroundColor: main ? 'rgba(255,255,255,0.16)' : BEIGE }]}>
            <Text style={[s.badgeTxt, { color: fg }]}>{badge}</Text>
          </View>
        ) : null}
      </View>
    </PressableScale>
  )
}

/** A white pill over the picture: where the level is. */
export function GameChip({ label, icon }: { label: string; icon?: IconName; tone?: 'dim' | 'gold' }) {
  return (
    <View style={s.chip}>
      {icon ? <Icon name={icon} size={14} color={INK} /> : null}
      <Text style={s.chipTxt}>{label}</Text>
    </View>
  )
}

const SCENE = require('../../../assets/games/islands.jpg')

/**
 * The page: the island picture across the top, fading into the cream page,
 * with back and `right` floating over it as white pills.
 */
export function GameScreen({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  return (
    <View style={[s.fill, { backgroundColor: PAGE }]}>
      <StatusBar style="light" />
      <View style={[s.scene, { height: insets.top + 220 }]} pointerEvents="none">
        <Image source={SCENE} style={s.sceneImg} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(0,0,0,0.28)', 'rgba(0,0,0,0)', 'rgba(247,241,230,0)', PAGE]}
          locations={[0, 0.3, 0.62, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={[s.top, { paddingTop: insets.top + 6 }]}>
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9} accessibilityLabel="رجوع">
          <View style={s.back}>
            <Icon name="arrow" size={18} color={INK} />
          </View>
        </PressableScale>
        <View style={s.fill} />
        {right}
      </View>
      {children}
    </View>
  )
}

/**
 * The card riding the picture's foot: the level as a pill, where the player
 * is in it, the game's name large, what to do, and a bar per question —
 * gold for done, ink for the one in play.
 */
export function GameHeader({ badge, title, how, step }: {
  badge: string
  title: string
  how?: string
  step?: { at: number; of: number } | null
}) {
  return (
    <View style={[s.card, s.header]}>
      <View style={s.headRow}>
        <View style={s.pill}><Text style={s.pillTxt}>{badge}</Text></View>
        {step ? <Text style={s.where}>سؤال {toArabic(Math.min(step.at + 1, step.of))} من {toArabic(step.of)}</Text> : null}
      </View>
      <Text style={s.headTitle}>{title}</Text>
      {how ? <Text style={s.headHow}>{how}</Text> : null}
      {step && step.of > 1 ? (
        <View style={s.bars}>
          {Array.from({ length: step.of }, (_, i) => (
            <View key={i} style={[s.bar, { backgroundColor: i < step.at ? GOLD : i === step.at ? INK : BEIGE }]} />
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** The stage's name and what to do, on a white card. */
export function GamePlaque({ title, how }: { title: string; how?: string }) {
  return (
    <View style={[s.card, s.plaque]}>
      <Text style={s.headTitle}>{title}</Text>
      {how ? <Text style={s.headHow}>{how}</Text> : null}
    </View>
  )
}

const toArabic = (n: number) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

const shadow = { shadowColor: '#5A4520', shadowOpacity: 0.08, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3 }

const s = StyleSheet.create({
  fill: { flex: 1 },
  scene: { position: 'absolute', top: 0, start: 0, end: 0, overflow: 'hidden' },
  sceneImg: { width: '100%', height: '100%' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  back: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)', ...shadow,
  },
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(150,120,70,0.28)', ...shadow },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    height: 54, borderRadius: 27, paddingHorizontal: 18, borderWidth: 1,
  },
  btnTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 12 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)', ...shadow,
  },
  chipTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: INK },
  header: { padding: 18, gap: 6 },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { backgroundColor: BEIGE, borderRadius: 14, paddingHorizontal: 12, height: 28, justifyContent: 'center' },
  pillTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 12.5, color: '#7A5E22' },
  where: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 13, color: '#7A6F62' },
  headTitle: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 27, color: INK, textAlign: 'left', marginTop: 6 },
  headHow: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 13.5, color: '#7A6F62', textAlign: 'left', lineHeight: 22 },
  bars: { flexDirection: 'row', gap: 6, marginTop: 10 },
  bar: { flex: 1, height: 5, borderRadius: 3 },
  plaque: { padding: 16, gap: 4 },
})
