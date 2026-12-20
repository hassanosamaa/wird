import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated, Easing, I18nManager, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native'
import Svg, { Line } from 'react-native-svg'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { SAHABA } from '@/sahaba'
import {
  groupsOf, indexOf, KIND_NAMES, KIND_ORDER, neighboursOf, shortName,
  type LinkKind, type Neighbour,
} from '@/sahabaLinks'
import { CoverScrollPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { SAHABA_ART } from '@/libraryArt'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, type Theme } from '@/theme/tokens'

/** A neighbour's card on the map (its height grows for a two-line tie). */
const NODE_W = 92
const NODE_H = 58
/** The room each card wants along the ring, so no two touch. */
const PITCH = NODE_W + 18

/**
 * A label wide enough for its words. Android measures some Arabic runs a hair
 * narrower than it draws them; a label sized to its own text then breaks its
 * last word onto a line it has no room for, and «أبو بكر» shows as «أبو».
 * Giving it a width with room to spare keeps every word on the line.
 */
const roomFor = (text: string, size: number) => Math.ceil(text.length * size * 0.62) + 8
/** The one in the middle. */
const HUB = 104

/** Each kind of tie in its own ink; none of them the gold, which is the middle's. */
function kindColor(kind: LinkKind, colors: Theme['colors']): string {
  switch (kind) {
    case 'family': return colors.secondary
    case 'islam': return colors.success
    case 'together': return colors.warning
    default: return colors.primaryLight
  }
}

/**
 * The Companions' map, drawn round one of them.
 *
 * The one chosen sits in the middle; everyone tied to them sits on a ring
 * around, joined by a line in the colour of the tie, with what they are to
 * the one in the middle under their name («بنته», «أسلم على يده»). Tapping
 * one moves them to the middle and opens their own ties, so a child walks
 * from Companion to Companion; the card under the map says why the two are
 * tied, and opens the story.
 *
 * Positions are worked out on screen and set from the start edge, so they
 * land where the lines are drawn whichever way the page runs.
 */
export default function SahabaMapScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const router = useRouter()
  const { colors, typography, radius, spacing } = useTokens()
  const glass = useGlass()
  const hubGlass = useGlass(colors.primary)
  const { width } = useWindowDimensions()

  const [center, setCenter] = useState(() =>
    id && SAHABA.some((x) => x.id === id) ? id : SAHABA[0].id)
  /** The tie last tapped, to say why; null shows who the one in the middle is. */
  const [picked, setPicked] = useState<Neighbour | null>(null)

  const around = useMemo(() => neighboursOf(center), [center])

  /*
   * Everyone on one ellipse round the middle, spaced evenly along its edge
   * rather than by angle, so the cards at the top and bottom are as far apart
   * as those at the sides. The ellipse grows taller with the number of
   * Companions until each card has its room, and the map with it.
   */
  const W = width - spacing.md * 2
  const n = around.length
  const rx = W / 2 - NODE_W / 2 - 4
  const ry = useMemo(() => {
    const perimeter = (b: number) => Math.PI * (3 * (rx + b) - Math.sqrt((3 * rx + b) * (rx + 3 * b)))
    let b = Math.max(HUB / 2 + NODE_H, rx * 0.85)
    while (perimeter(b) < n * PITCH && b < W * 1.2) b += 4
    return b
  }, [n, rx, W])
  const H = Math.round(ry * 2 + NODE_H + 12)
  const cx = W / 2
  const cy = H / 2

  const spots = useMemo(() => {
    if (!n) return []
    // The edge in small steps, then a card at every n-th part of its length.
    const STEPS = 720
    const pts: { x: number; y: number; at: number }[] = []
    let at = 0
    for (let i = 0; i <= STEPS; i++) {
      const t = -Math.PI / 2 + (2 * Math.PI * i) / STEPS
      const x = cx + rx * Math.cos(t)
      const y = cy + ry * Math.sin(t)
      if (i) at += Math.hypot(x - pts[i - 1].x, y - pts[i - 1].y)
      pts.push({ x, y, at })
    }
    const total = at
    return around.map((_, k) => {
      const want = (total * k) / n
      const p = pts.find((q) => q.at >= want) ?? pts[0]
      return { x: p.x, y: p.y }
    })
  }, [around, n, cx, cy, rx, ry])

  // Everyone grows out of the middle each time it changes.
  const grow = useRef(new Animated.Value(0)).current
  useEffect(() => {
    grow.setValue(0)
    Animated.timing(grow, {
      toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start()
  }, [center, grow])

  /** From the start edge, whichever side that is. */
  const startOf = (x: number, w: number) => (I18nManager.isRTL ? W - x - w / 2 : x - w / 2)

  const move = (n: Neighbour) => {
    setPicked({ ...n, id: center })
    setCenter(n.id)
  }

  const sahabi = SAHABA[indexOf(center)]
  const groups = groupsOf(center)

  return (
    <CoverScrollPage
      cover={SAHABA_ART}
      title="خريطة الصحابة"
      meta="اضغط على أي صحابي يروح في النص وتظهر علاقاته"
    >
      {/* Who to start from: every Companion, one tap away. */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[s.chips, { gap: spacing.xs + 2 }]}
        style={{ marginHorizontal: -spacing.md, marginBottom: spacing.sm }}
      >
        {SAHABA.map((x) => {
          const on = x.id === center
          return (
            <Pressable
              key={x.id}
              onPress={() => { setPicked(null); setCenter(x.id) }}
              style={({ pressed }) => [
                s.chip,
                {
                  borderRadius: radius.full,
                  borderColor: on ? colors.primary : colors.borderControl,
                  backgroundColor: on ? alpha(colors.primary, 0.16) : 'transparent',
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text
                style={[
                  s.chipTxt,
                  { minWidth: roomFor(shortName(x.id), 13), color: on ? colors.primary : colors.textPrimary, fontFamily: typography.arabicUI },
                ]}
              >
                {shortName(x.id)}
              </Text>
            </Pressable>
          )
        })}
      </ScrollView>

      {/* ── The map ─────────────────────────────────────────────── */}
      <View style={{ width: W, height: H }}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: grow }]}>
          <Svg width={W} height={H}>
            {around.map((n, i) => (
              <Line
                key={n.id}
                x1={cx}
                y1={cy}
                x2={spots[i].x}
                y2={spots[i].y}
                stroke={kindColor(n.kind, colors)}
                strokeOpacity={0.75}
                strokeWidth={2}
              />
            ))}
          </Svg>
        </Animated.View>

        {around.map((n, i) => {
          const p = spots[i]
          const ink = kindColor(n.kind, colors)
          // From the middle out to its place (a transform is never mirrored).
          const dx = cx - p.x
          const dy = cy - p.y
          return (
            <Animated.View
              key={n.id}
              style={[
                s.node,
                {
                  top: p.y - NODE_H / 2,
                  zIndex: 2,
                  start: startOf(p.x, NODE_W),
                  opacity: grow,
                  transform: [
                    { translateX: grow.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) },
                    { translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) },
                    { scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                  ],
                },
              ]}
            >
              <PressableScale onPress={() => move(n)} haptic="Light" scaleTo={0.92}>
                <View
                  style={[
                    s.nodeCard,
                    // Opaque, so the lines that run to it end under it.
                    { borderRadius: radius.md, borderColor: alpha(ink, 0.8), backgroundColor: colors.surfaceSolid },
                  ]}
                >
                  <Text style={[s.nodeName, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
                    {shortName(n.id)}
                  </Text>
                  <Text style={[s.nodeLabel, { color: ink, fontFamily: typography.arabicUI }]}>
                    {n.label}
                  </Text>
                </View>
              </PressableScale>
            </Animated.View>
          )
        })}

        {/* The one in the middle, last so it sits over the lines. */}
        <View
          style={[
            s.hub,
            {
              top: cy - HUB / 2,
              zIndex: 3,
              backgroundColor: colors.surfaceSolid,
              start: startOf(cx, HUB),
              borderRadius: HUB / 2,
              borderColor: colors.primary,
            },
          ]}
        >
          <GlassLayers fill={hubGlass.fill} shine={hubGlass.shine} r={HUB / 2} />
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
            style={[s.hubName, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}
          >
            {sahabi?.name ?? shortName(center)}
          </Text>
        </View>
      </View>

      {/* ── Why: the tie last walked, or who this is ──────────────── */}
      <View
        style={[
          s.card,
          { borderRadius: radius.xl, borderColor: glass.border, padding: spacing.md, gap: spacing.sm },
        ]}
      >
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
        {picked ? (
          <>
            <View style={s.cardHead}>
              <View style={[s.dot, { backgroundColor: kindColor(picked.kind, colors) }]} />
              <Text style={[s.cardTitle, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
                {shortName(picked.id)} و{shortName(center)}
              </Text>
              <Text style={[s.kind, { color: kindColor(picked.kind, colors), fontFamily: typography.arabicUI }]}>
                {KIND_NAMES[picked.kind]}
              </Text>
            </View>
            <Text style={[s.why, { color: colors.textPrimary, fontFamily: typography.arabicUI }]}>{picked.why}</Text>
          </>
        ) : (
          <>
            <Text style={[s.cardTitle, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
              {sahabi?.name}
            </Text>
            <Text style={[s.why, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
              {sahabi?.title}
            </Text>
          </>
        )}
        {groups.length ? (
          <View style={s.groups}>
            {groups.map((g) => (
              <View key={g} style={[s.group, { borderRadius: radius.full, borderColor: colors.border }]}>
                <Text style={[s.groupTxt, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>{g}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <PressableScale onPress={() => router.push(`/sahaba/${indexOf(center)}` as never)} haptic="Light" scaleTo={0.97}>
          <View style={[s.read, { borderRadius: radius.lg, backgroundColor: colors.primary }]}>
            <Icon name="book" size={16} color={colors.textOnPrimary} />
            <Text style={[s.readTxt, { color: colors.textOnPrimary, fontFamily: typography.arabicUIBold }]}>
              اقرأ قصة {shortName(center)}
            </Text>
          </View>
        </PressableScale>
      </View>

      {/* ── What the colours mean ────────────────────────────────── */}
      <View style={[s.legend, { marginTop: spacing.md }]}>
        {KIND_ORDER.map((k) => (
          <View key={k} style={s.legendItem}>
            <View style={[s.line, { backgroundColor: kindColor(k, colors) }]} />
            <Text style={[s.legendTxt, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
              {KIND_NAMES[k]}
            </Text>
          </View>
        ))}
      </View>
    </CoverScrollPage>
  )
}

const s = StyleSheet.create({
  chips: { paddingHorizontal: 16 },
  chip: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  chipTxt: { fontSize: 13, textAlign: 'center' },

  node: { position: 'absolute', width: NODE_W, height: NODE_H, justifyContent: 'center' },
  nodeCard: {
    width: NODE_W,
    minHeight: NODE_H - 8,
    borderWidth: 1.5,
    alignItems: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 5,
  },
  // The card's full width, never the words' own (see roomFor).
  nodeName: { width: NODE_W - 11, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  nodeLabel: { width: NODE_W - 11, fontSize: 10.5, lineHeight: 15, textAlign: 'center', marginTop: 1 },

  hub: {
    position: 'absolute',
    width: HUB,
    height: HUB,
    overflow: 'hidden',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  hubName: { fontSize: 15, lineHeight: 22, textAlign: 'center' },

  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, marginTop: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  cardTitle: { flex: 1, fontSize: 16, textAlign: 'left' },
  kind: { fontSize: 12 },
  why: { fontSize: 14, lineHeight: 24, textAlign: 'left' },
  groups: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  group: { borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  groupTxt: { fontSize: 11.5 },
  read: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, marginTop: 4 },
  readTxt: { fontSize: 14 },

  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { width: 18, height: 3, borderRadius: 2 },
  legendTxt: { fontSize: 12 },
})
