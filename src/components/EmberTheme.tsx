import React from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { alpha, darkTheme, lightTheme } from '@/theme/tokens'
import { emberIsDark } from '@/theme/emberMode'

const gold = darkTheme.colors.primary
const goldLight = darkTheme.colors.secondary
const goldDeep = lightTheme.colors.primary

/**
 * "Ember" — the game screens' own look: the beads and the quiz.
 *
 * Dark (the app's dark mode): near-black ground, a gold glow pooling at the
 * top, see-through dark cards, white type, gold for what matters now.
 * Light (light or sepia): warm cream ground, the same glow softened, frosted
 * white cards, near-black type, a deeper gold that holds on cream.
 */
export interface EmberPalette {
  bg: string
  card: string
  card2: string
  border: string
  shine: string
  text: string
  muted: string
  faint: string
  gold: string
  goldDeep: string
  goldSoft: string
  good: string
  bad: string
  /** A barely-there fill: tracks, idle chips. */
  wash: string
  /** A little more: badges, the back button. */
  wash2: string
  /** Hairlines between rows. */
  rule: string
  /** Text set on the gold. */
  onGold: string
  /** Text inputs. */
  field: string
  /** Behind a dialog. */
  scrim: string
  /** A dialog's own card. */
  sheet: string
  /** The arc's knob and the main white button. */
  knob: string
  /** Text on the main button. */
  onKnob: string
  statusBar: 'light' | 'dark'
  dark: boolean
}

const DARK: EmberPalette = {
  bg: '#0C0907',
  // Glass: see-through, so the glow shows through, with a pale edge.
  card: 'rgba(255,255,255,0.055)',
  card2: 'rgba(255,255,255,0.09)',
  border: 'rgba(255,255,255,0.14)',
  shine: 'rgba(255,255,255,0.09)',
  text: '#FFFFFF',
  muted: 'rgba(255,255,255,0.58)',
  faint: 'rgba(255,255,255,0.28)',
  gold,
  goldDeep,
  goldSoft: alpha(gold, 0.16),
  good: '#7BD88F',
  bad: '#FF6157',
  wash: 'rgba(255,255,255,0.08)',
  wash2: 'rgba(255,255,255,0.12)',
  rule: 'rgba(255,255,255,0.1)',
  onGold: '#140E0A',
  field: 'rgba(0,0,0,0.25)',
  scrim: 'rgba(0,0,0,0.72)',
  sheet: 'rgba(40,28,20,0.72)',
  knob: '#FFFFFF',
  onKnob: '#140E0A',
  statusBar: 'light',
  dark: true,
}

const LIGHT: EmberPalette = {
  bg: '#FBF5EA',
  // Frosted white over the cream and the glow.
  card: 'rgba(255,255,255,0.62)',
  card2: 'rgba(255,255,255,0.85)',
  border: 'rgba(138,106,30,0.2)',
  shine: 'rgba(255,255,255,0.8)',
  text: '#1A1510',
  muted: 'rgba(26,21,16,0.62)',
  faint: 'rgba(26,21,16,0.36)',
  gold: goldDeep,
  goldDeep,
  goldSoft: alpha(goldDeep, 0.13),
  good: '#2E7D4F',
  bad: '#C0392B',
  wash: 'rgba(26,21,16,0.06)',
  wash2: 'rgba(26,21,16,0.08)',
  rule: 'rgba(26,21,16,0.1)',
  onGold: '#FFFFFF',
  field: 'rgba(255,255,255,0.8)',
  scrim: 'rgba(26,21,16,0.45)',
  sheet: 'rgba(255,250,240,0.96)',
  knob: '#1A1510',
  onKnob: '#FFFFFF',
  statusBar: 'dark',
  dark: false,
}

const current = (): EmberPalette => (emberIsDark() ? DARK : LIGHT)

/** The palette for the app's current look. Read it during render. */
export const EMBER: EmberPalette = new Proxy({} as EmberPalette, {
  get: (_t, key) => current()[key as keyof EmberPalette],
})

/**
 * A StyleSheet made once for each look, handing back whichever matches the
 * app at the moment a style is read — so a page's static styles can use the
 * palette and still follow light and dark.
 */
export function emberSheet<T extends object>(make: (E: EmberPalette) => T): T {
  const dark = make(DARK)
  const light = make(LIGHT)
  return new Proxy({} as T, {
    get: (_t, key) => (emberIsDark() ? dark : light)[key as keyof T],
  })
}

/** The page: the dark ground, the glow, light status bar text, and a back button. */
export function EmberScreen({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  return (
    <View style={[s.fill, { backgroundColor: EMBER.bg }]}>
      <StatusBar style={EMBER.statusBar} />
      {/* The glow: a gold pool at the top that fades out into the ground. */}
      <LinearGradient
        pointerEvents="none"
        colors={EMBER.dark
          ? [alpha(goldLight, 0.55), alpha(gold, 0.22), alpha(gold, 0)]
          : [alpha(goldLight, 0.38), alpha(goldLight, 0.14), alpha(goldLight, 0)]}
        locations={[0, 0.28, 0.6]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[alpha(goldLight, EMBER.dark ? 0.35 : 0.22), alpha(goldLight, 0)]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.25 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[s.top, { paddingTop: insets.top + 6 }]}>
        <PressableScale onPress={() => router.back()} haptic="Light" scaleTo={0.9}>
          <View style={s.back}>
            <Icon name="arrow" size={18} color={EMBER.text} />
          </View>
        </PressableScale>
        <View style={s.fill} />
        {right}
      </View>
      {children}
    </View>
  )
}

/** The light along a glass card's top edge. Put first inside anything glass. */
export function EmberShine({ radius = 26 }: { radius?: number }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[EMBER.shine, alpha(EMBER.shine, 0)]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={[StyleSheet.absoluteFill, { height: 60, borderTopLeftRadius: radius, borderTopRightRadius: radius }]}
    />
  )
}

/** A glass card: see-through over the glow, a pale edge, a shine along the top. */
export function EmberCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.card, style]}>
      <EmberShine />
      {children}
    </View>
  )
}

/** A small rounded label: "• السيرة". */
export function EmberChip({ label, icon, tone = 'dim' }: { label: string; icon?: IconName; tone?: 'dim' | 'gold' }) {
  const isGold = tone === 'gold'
  return (
    <View style={[s.chip, { backgroundColor: isGold ? EMBER.goldSoft : EMBER.wash }]}>
      {icon ? <Icon name={icon} size={12} color={isGold ? EMBER.gold : EMBER.muted} /> : (
        <View style={[s.dot, { backgroundColor: isGold ? EMBER.gold : EMBER.muted }]} />
      )}
      <Text style={[s.chipTxt, { color: isGold ? EMBER.gold : EMBER.muted }]}>{label}</Text>
    </View>
  )
}

/** The pill buttons: white (the main call), gold, or dark. */
export function EmberButton({ label, icon, onPress, kind = 'white', style }: {
  label: string
  icon?: IconName
  onPress: () => void
  kind?: 'white' | 'gold' | 'dark'
  style?: StyleProp<ViewStyle>
}) {
  const fg = kind === 'white' ? EMBER.onKnob : kind === 'gold' ? '#FFFFFF' : EMBER.text
  const inner = (
    <>
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text style={[s.btnTxt, { color: fg }]}>{label}</Text>
    </>
  )
  return (
    <PressableScale onPress={onPress} haptic={kind === 'dark' ? 'Light' : 'Medium'} scaleTo={0.96} style={style}>
      {kind === 'gold' ? (
        <LinearGradient
          colors={[goldLight, goldDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={s.btn}
        >
          {inner}
        </LinearGradient>
      ) : (
        <View
          style={[
            s.btn,
            kind === 'white'
              ? { backgroundColor: EMBER.knob }
              : { backgroundColor: EMBER.card2, borderWidth: 1, borderColor: EMBER.border },
          ]}
        >
          {inner}
        </View>
      )}
    </PressableScale>
  )
}

/**
 * The big open arc: a dim track, a gold sweep for how far, and a white
 * knob where it reaches. Open at the bottom, like a gauge.
 */
export function EmberArc({ pct, size = 240, children }: { pct: number; size?: number; children?: React.ReactNode }) {
  const stroke = 22
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const SWEEP = 0.62 // of the full circle
  const arc = c * SWEEP
  // Rotated so the gap sits centred at the bottom.
  const rotate = 90 + (360 * (1 - SWEEP)) / 2
  const p = Math.max(0, Math.min(1, pct))
  // Where the knob sits, in the same rotated frame.
  const angle = ((rotate + 360 * SWEEP * p) * Math.PI) / 180
  const kx = size / 2 + r * Math.cos(angle)
  const ky = size / 2 + r * Math.sin(angle)
  return (
    <View style={{ width: size, height: size * 0.78, alignItems: 'center' }}>
      <Svg width={size} height={size} style={s.arcSvg}>
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={EMBER.wash} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${arc} ${c}`}
          transform={`rotate(${rotate} ${size / 2} ${size / 2})`}
        />
        {p > 0 ? (
          <Circle
            cx={size / 2} cy={size / 2} r={r}
            stroke={EMBER.gold} strokeWidth={stroke} fill="none" strokeLinecap="round"
            strokeDasharray={`${arc * p} ${c}`}
            transform={`rotate(${rotate} ${size / 2} ${size / 2})`}
          />
        ) : null}
        <Circle cx={kx} cy={ky} r={stroke / 2 + 3} fill={EMBER.knob} />
      </Svg>
      <View style={[s.arcCenter, { top: size * 0.3 }]}>{children}</View>
    </View>
  )
}

const s = emberSheet((E) => StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 6 },
  back: {
    width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: E.dark ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: E.dark ? 'rgba(255,255,255,0.12)' : E.border,
  },
  card: {
    backgroundColor: E.card,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: E.border,
    padding: 18,
    overflow: 'hidden',
  },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
  },
  dot: { width: 5, height: 5, borderRadius: 3 },
  chipTxt: { fontSize: 12, fontWeight: '700' },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 15, paddingHorizontal: 26, borderRadius: 999,
  },
  btnTxt: { fontSize: 15, fontWeight: '800' },
  arcSvg: { position: 'absolute', top: 0 },
  arcCenter: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
}))
