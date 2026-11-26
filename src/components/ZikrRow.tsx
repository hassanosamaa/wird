import React, { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import * as Haptics from 'expo-haptics'
import type { AzkarItem } from '@/api'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const RING = 46
const STROKE = 3

interface Props {
  item: AzkarItem
  index: number
  /** The one being read: lit on the rail, full strength on the page. */
  active: boolean
  total: number
  left: number
  /** Outside its hour: the words stay, the counting does not. */
  closed: boolean
  first: boolean
  last: boolean
  onCount: () => void
  /** Present when the dhikr has a recording. */
  listen?: { playing: boolean; onPress: () => void }
}

/**
 * One dhikr on the rail.
 *
 * The azkar are read down a line, the way the settings turn past a curve: a
 * thin gold rail runs down the right with a numbered mark for each, the one
 * in hand lit gold and the rest dimmed, and a tick where one is finished.
 * Beside its mark, the words; under them the counter, a ring that fills a
 * step at each tap and answers it — a spring, a ripple out from it, and a
 * flare when the last one lands.
 */
export function ZikrRow({
  item, index, active, total, left, closed, first, last, onCount, listen,
}: Props) {
  const { colors, typography, shadows } = useTokens()
  const complete = left === 0
  const doneCount = total - left

  // ── The counter's answer to a tap ─────────────────────────────────
  const bounce = useRef(new Animated.Value(1)).current
  const ripple = useRef(new Animated.Value(0)).current
  const flare = useRef(new Animated.Value(0)).current
  const shownLeft = useRef(left)

  useEffect(() => {
    // Only a step down is a count; a reset coming back up is not.
    if (left < shownLeft.current) {
      bounce.setValue(0.86)
      Animated.spring(bounce, { toValue: 1, friction: 3.5, tension: 180, useNativeDriver: true }).start()
      ripple.setValue(0)
      Animated.timing(ripple, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true }).start()
      if (left === 0) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
        flare.setValue(0)
        Animated.sequence([
          Animated.timing(flare, { toValue: 1, duration: 220, useNativeDriver: true }),
          Animated.timing(flare, { toValue: 0, duration: 700, useNativeDriver: true }),
        ]).start()
      }
    }
    shownLeft.current = left
  }, [left, bounce, ripple, flare])

  // ── The row's own weight as it comes into and out of hand ─────────
  const focus = useRef(new Animated.Value(active ? 1 : 0)).current
  useEffect(() => {
    Animated.timing(focus, { toValue: active ? 1 : 0, duration: 260, useNativeDriver: true }).start()
  }, [active, focus])

  const r = (RING - STROKE) / 2
  const circ = 2 * Math.PI * r
  const ringTint = complete ? colors.success : colors.primary

  const tap = () => { if (!complete && !closed) onCount() }

  return (
    <View style={s.row}>
      {/* ── The rail, with this dhikr's mark on it ── */}
      <View style={s.rail}>
        <View
          style={[
            s.line,
            {
              top: first ? 22 : 0,
              bottom: last ? undefined : 0,
              height: last ? 22 : undefined,
              backgroundColor: alpha(colors.primary, 0.35),
            },
          ]}
        />
        <View
          style={[
            s.node,
            active
              ? { backgroundColor: colors.primary, borderColor: colors.primary, ...shadows.primary }
              : complete
                ? { backgroundColor: alpha(colors.success, 0.18), borderColor: alpha(colors.success, 0.6) }
                : { backgroundColor: colors.bgFrom, borderColor: alpha(colors.primary, 0.5) },
          ]}
        >
          {complete && !active ? (
            <Icon name="check" size={13} color={colors.success} />
          ) : (
            <Text style={[s.nodeText, { color: active ? colors.textOnPrimary : colors.primary }]}>
              {toArabicNum(index + 1)}
            </Text>
          )}
        </View>
      </View>

      {/* ── The words, and what to do with them ── */}
      <Animated.View
        style={[
          s.body,
          {
            opacity: focus.interpolate({ inputRange: [0, 1], outputRange: [complete ? 0.4 : 0.55, 1] }),
          },
        ]}
      >
        <PressableScale onPress={tap} haptic="Light" scaleTo={0.99} disabled={complete || closed}>
          <Text
            style={[
              s.arabic,
              {
                color: colors.textPrimary,
                fontSize: Math.round(typography.quranDefault * 0.8),
                lineHeight: Math.round(typography.quranDefault * 0.8) * typography.lineHeightArabic,
              },
            ]}
          >
            {item.ARABIC_TEXT}
          </Text>
        </PressableScale>

        <View style={s.controls}>
          {/* The counter: a ring that fills, tapped as well as the words. */}
          <PressableScale onPress={tap} haptic="Light" scaleTo={0.92} disabled={complete || closed}>
            <View style={s.ringBox}>
              <Animated.View
                pointerEvents="none"
                style={[
                  s.ripple,
                  {
                    borderColor: ringTint,
                    opacity: ripple.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                    transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
                  },
                ]}
              />
              <Animated.View
                pointerEvents="none"
                style={[
                  s.flare,
                  {
                    backgroundColor: alpha(colors.success, 0.35),
                    opacity: flare,
                    transform: [{ scale: flare.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.6] }) }],
                  },
                ]}
              />
              <Animated.View style={{ transform: [{ scale: bounce }] }}>
                <Svg width={RING} height={RING}>
                  <Circle cx={RING / 2} cy={RING / 2} r={r} stroke={alpha(colors.textPrimary, 0.12)} strokeWidth={STROKE} fill={alpha(colors.bgFrom, 0.6)} />
                  <Circle
                    cx={RING / 2}
                    cy={RING / 2}
                    r={r}
                    stroke={ringTint}
                    strokeWidth={STROKE}
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${circ} ${circ}`}
                    strokeDashoffset={circ * (1 - doneCount / total)}
                    transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
                  />
                </Svg>
                <View style={s.ringLabel} pointerEvents="none">
                  {complete ? (
                    <Icon name="check" size={20} color={colors.success} />
                  ) : (
                    <>
                      <Text style={[s.ringNum, { color: colors.textPrimary }]}>{toArabicNum(doneCount)}</Text>
                      <Text style={[s.ringOf, { color: colors.textSecondary }]}>من {toArabicNum(total)}</Text>
                    </>
                  )}
                </View>
              </Animated.View>
            </View>
          </PressableScale>

          <View style={s.flex} />

          {listen ? (
            <PressableScale onPress={listen.onPress} haptic="Medium" scaleTo={0.94}>
              <View
                style={[
                  s.listen,
                  listen.playing
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: alpha(colors.textPrimary, 0.06), borderColor: alpha(colors.primary, 0.45) },
                ]}
              >
                <Icon name={listen.playing ? 'pause' : 'play'} size={14} color={listen.playing ? colors.textOnPrimary : colors.primary} />
                <Text style={[s.listenTxt, { color: listen.playing ? colors.textOnPrimary : colors.primary }]}>
                  {listen.playing ? 'إيقاف' : 'استمع'}
                </Text>
              </View>
            </PressableScale>
          ) : null}
        </View>

        {item.FADL ? (
          <Text style={[s.fadl, { color: colors.textSecondary }]}>{item.FADL}</Text>
        ) : null}
      </Animated.View>
    </View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  // In the forced right-to-left layout the first child is on the right: the rail.
  row: { flexDirection: 'row', gap: 12 },
  rail: { width: 36, alignItems: 'center' },
  line: { position: 'absolute', width: 2, borderRadius: 1 },
  node: {
    marginTop: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeText: { fontSize: 12, fontWeight: '800' },

  body: { flex: 1, paddingTop: 6, paddingBottom: 22 },
  arabic: { textAlign: 'left', writingDirection: 'rtl' },
  controls: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 10 },

  ringBox: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ripple: { position: 'absolute', width: RING, height: RING, borderRadius: RING / 2, borderWidth: 2 },
  flare: { position: 'absolute', width: RING, height: RING, borderRadius: RING / 2 },
  ringLabel: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringNum: { fontSize: 14, fontWeight: '800', lineHeight: 17 },
  ringOf: { fontSize: 9, fontWeight: '600', lineHeight: 12 },

  listen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  listenTxt: { fontSize: 12, fontWeight: '700' },
  fadl: { fontSize: 11, lineHeight: 19, marginTop: 10, textAlign: 'left' },
})
