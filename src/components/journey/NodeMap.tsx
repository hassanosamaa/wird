import React, { useState } from 'react'
import { I18nManager, StyleSheet, Text, View } from 'react-native'
import Svg, { Line } from 'react-native-svg'
import { useGiltInk } from '@/components/GoldFrame'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { ButtonGlass } from '@/components/journey/kit'
import { useTokens } from '@/theme/ThemeProvider'

export interface MapNode { label: string; icon?: IconName; seen?: boolean; links?: number[] }

const W = 92
const H = 64

/**
 * A subject in the middle and its parts round it, joined by lines: to the
 * middle, and from the chosen one to those it leads to.
 */
export function NodeMap({ center, nodes, active, onPick }: {
  center: string; nodes: MapNode[]; active?: number; onPick: (i: number) => void
}) {
  const { colors, radius, typography } = useTokens()
  const ink = useGiltInk()
  const [w, setW] = useState(0)
  const h = Math.max(320, Math.min(420, w * 1.12))
  const cx = w / 2
  const cy = h / 2
  const at = nodes.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / nodes.length
    return { x: cx + Math.cos(a) * (w / 2 - W / 2), y: cy + Math.sin(a) * (h / 2 - H / 2) }
  })
  // A drawing keeps its own left and right; a box laid by its start does not.
  const start = (x: number, size: number) => (I18nManager.isRTL ? w - x : x) - size / 2
  const links = active == null ? [] : nodes[active].links ?? []

  return (
    <View style={{ height: h }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w ? (
        <>
          <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
            {at.map((p, i) => <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={ink.line} strokeWidth={1} />)}
            {links.map((i) => (
              <Line key={`l${i}`} x1={at[active!].x} y1={at[active!].y} x2={at[i].x} y2={at[i].y} stroke={ink.lit} strokeWidth={2} strokeDasharray="5 5" />
            ))}
          </Svg>
          <View style={[s.mid, { start: start(cx, 84), top: cy - 42, borderColor: ink.rim, borderRadius: radius.full, backgroundColor: colors.surfaceSolid }]}>
            <Text style={[s.midTxt, { color: colors.primary, fontFamily: typography.arabicBookBold, fontSize: typography.subtitle }]}>{center}</Text>
          </View>
          {nodes.map((n, i) => {
            const on = i === active
            return (
              <PressableScale
                key={i}
                onPress={() => onPick(i)}
                style={[s.node, { start: start(at[i].x, W), top: at[i].y - H / 2 }]}
                accessibilityLabel={`${n.label}${n.seen ? '، اتفتحت' : ''}`}
                accessibilityState={{ selected: on }}
              >
                <View style={[s.nodeIn, { borderRadius: radius.lg, borderWidth: on ? 2 : 1, borderColor: on || n.seen ? ink.lit : colors.borderControl, backgroundColor: colors.surfaceSolid }]}>
                  {/* Over solid ground, so the map's lines do not run through the words. */}
                  <ButtonGlass tint={on ? colors.primary : undefined} r={radius.lg} />
                  {n.icon ? <Icon name={n.icon} size={16} color={colors.primary} /> : n.seen ? <Icon name="check" size={13} color={colors.primary} /> : null}
                  <Text numberOfLines={2} style={[s.nodeTxt, { color: colors.textPrimary, fontSize: typography.caption }]}>{n.label}</Text>
                </View>
              </PressableScale>
            )
          })}
        </>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  mid: { position: 'absolute', width: 84, height: 84, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', padding: 6 },
  midTxt: { textAlign: 'center', lineHeight: 26 },
  node: { position: 'absolute', width: W, height: H },
  nodeIn: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 2, padding: 5 },
  nodeTxt: { textAlign: 'center', fontWeight: '700', lineHeight: 17 },
})
