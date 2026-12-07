import React from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import * as Haptics from 'expo-haptics'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { G as EMBER, gameSheet as emberSheet } from './GameTheme'
import { alpha } from '@/theme/tokens'

/** What a game reports when it is over. */
export type { Outcome } from '@/games/worlds'

export type Mark = 'idle' | 'good' | 'bad' | 'dim' | 'picked'

/**
 * Told of every slip as it happens — a wrong answer, a question left to run
 * out, a hint — so the level can take a try off at once. `n`: how many it costs.
 */
export const SlipContext = React.createContext<(n?: number) => void>(() => {})
export const useSlip = () => React.useContext(SlipContext)

/** A tap that was right, or wrong: felt as well as seen. */
export function buzz(ok: boolean) {
  Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {})
}

/**
 * A choice: one of the answers, a card to order, a side of a pair — a white
 * key standing up off the page, its letter or number in a beige round at
 * the start; gold while picked, green when right, red when wrong.
 */
export function Choice({
  label, onPress, mark = 'idle', sub, disabled, style,
}: {
  label: string
  onPress?: () => void
  mark?: Mark
  sub?: string
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const good = mark === 'good'
  const bad = mark === 'bad'
  const picked = mark === 'picked'
  const edge = good ? EMBER.good : bad ? EMBER.bad : picked ? EMBER.gold : 'rgba(150,120,70,0.3)'
  const foot = good ? alpha(EMBER.good, 0.55) : bad ? alpha(EMBER.bad, 0.55) : picked ? EMBER.gold : '#E2D3B5'
  return (
    <PressableScale onPress={onPress ?? (() => {})} disabled={disabled || !onPress} haptic="Light" scaleTo={0.97} style={style}>
      <View
        style={[
          s.choice,
          {
            backgroundColor: good ? alpha(EMBER.good, 0.08) : bad ? alpha(EMBER.bad, 0.07) : picked ? EMBER.goldSoft : EMBER.card,
            borderColor: edge,
            borderBottomColor: foot,
            opacity: mark === 'dim' ? 0.45 : 1,
          },
        ]}
      >
        {sub ? (
          <View style={[s.badge, { backgroundColor: good ? EMBER.good : bad ? EMBER.bad : picked ? EMBER.gold : EMBER.wash2 }]}>
            <Text style={[s.badgeTxt, { color: good || bad || picked ? '#FFFFFF' : '#7A5E22' }]}>{sub}</Text>
          </View>
        ) : null}
        <Text style={[s.choiceTxt, { color: EMBER.text }]}>{label}</Text>
        {good ? <Icon name="check" size={16} color={EMBER.good} /> : bad ? <Icon name="x" size={16} color={EMBER.bad} /> : null}
      </View>
    </PressableScale>
  )
}

/** The letters a choice is called by, in order. */
export const CHOICE_MARKS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و']

/** One letter, to tap. */
export function Tile({ letter, onPress, used, size = 48 }: { letter: string; onPress?: () => void; used?: boolean; size?: number }) {
  return (
    <PressableScale onPress={onPress ?? (() => {})} disabled={used || !onPress} haptic="Light" scaleTo={0.9}>
      <View
        style={[
          s.tile,
          { width: size, height: size + 4, backgroundColor: EMBER.card2, opacity: used ? 0.3 : 1 },
        ]}
      >
        <Text style={[s.tileTxt, { color: EMBER.text, fontSize: size * 0.48 }]}>{letter}</Text>
      </View>
    </PressableScale>
  )
}

/**
 * Where the level shows a game's place and its clock, when it does: in its
 * own header card rather than inside the game. A game says where it is with
 * <Steps> and its seconds with <QuestionClock>; inside a level those report
 * here and draw nothing.
 */
export const StepReport = React.createContext<((at: number, of: number) => void) | null>(null)
/** Holds the page still while a finger draws across a board (the word search). */
export const ScrollLock = React.createContext<((locked: boolean) => void) | null>(null)
export const ClockReport = React.createContext<((left: number, of: number) => void) | null>(null)

/** «٢ من ٥»: where the player is in a game made of several. */
export function Steps({ at, of }: { at: number; of: number }) {
  const report = React.useContext(StepReport)
  React.useEffect(() => { report?.(at, of) }, [report, at, of])
  if (report) return null
  return (
    <View style={s.steps}>
      {Array.from({ length: of }, (_, i) => (
        <View key={i} style={[s.step, { backgroundColor: i < at ? EMBER.gold : i === at ? EMBER.text : EMBER.wash2 }]} />
      ))}
    </View>
  )
}

/** A short line under the board: what just happened, or what to do. */
export function Note({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'good' | 'bad' }) {
  const color = tone === 'good' ? EMBER.good : tone === 'bad' ? EMBER.bad : EMBER.muted
  return <Text style={[s.note, { color }]}>{text}</Text>
}

export function toArabicNum(n: number | string): string {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const s = emberSheet((E) => StyleSheet.create({
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderBottomWidth: 4,
  },
  badge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, includeFontPadding: false },
  choiceTxt: { flex: 1, fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 15, textAlign: 'left', lineHeight: 24 },
  // A key: a hairline round it and a thicker foot, so it stands up off the page.
  tile: { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(150,120,70,0.3)', borderBottomWidth: 4, borderBottomColor: '#E2D3B5', alignItems: 'center', justifyContent: 'center' },
  tileTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold' },
  steps: { flexDirection: 'row', gap: 6, alignSelf: 'center' },
  step: { width: 22, height: 5, borderRadius: 3 },
  note: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 13, textAlign: 'center', lineHeight: 22, color: E.muted },
}))

/** «١:٠٥» from seconds. */
export function clockOf(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  return toArabicNum(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
}

/**
 * A countdown: the seconds left, ticking while `running`, and `onEnd` once
 * when they run out. Starts again whenever `restart` changes.
 */
export function useCountdown(seconds: number | null | undefined, running: boolean, restart: unknown, onEnd: () => void): number | null {
  const [left, setLeft] = React.useState(seconds ?? 0)
  const end = React.useRef(onEnd)
  end.current = onEnd
  React.useEffect(() => { setLeft(seconds ?? 0) }, [restart, seconds])
  React.useEffect(() => {
    if (!seconds || !running) return
    const t = setInterval(() => setLeft((l) => {
      if (l <= 1) { clearInterval(t); setTimeout(() => end.current(), 0); return 0 }
      return l - 1
    }), 1000)
    return () => clearInterval(t)
  }, [restart, seconds, running])
  return seconds ? left : null
}

/** The seconds left on a question, as a draining bar with the number beside it; red in the last five. */
export function QuestionClock({ left, of }: { left: number; of: number }) {
  const report = React.useContext(ClockReport)
  React.useEffect(() => { report?.(left, of) }, [report, left, of])
  const low = left <= 5
  if (report) return null
  return (
    <View style={k.clock}>
      <View style={[k.track, { backgroundColor: EMBER.wash2 }]}>
        <View style={[k.fill, { width: `${Math.max(0, Math.min(100, (left / of) * 100))}%`, backgroundColor: low ? EMBER.bad : EMBER.gold }]} />
      </View>
      <Text style={[k.clockTxt, { color: low ? EMBER.bad : EMBER.text }]}>{toArabicNum(left)} ث</Text>
    </View>
  )
}

const k = StyleSheet.create({
  clock: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  clockTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 14, minWidth: 40, textAlign: 'center' },
})
