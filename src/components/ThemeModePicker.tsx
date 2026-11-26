import React, { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTheme, useTokens } from '@/theme/ThemeProvider'
import type { ThemeMode } from '@/theme/tokens'

const LIGHT = { bg: '#F2F2F5', card: '#FFFFFF', bar: '#E4E4EA', notch: '#16161A' }
const DARK = { bg: '#1C1C1F', card: '#2A2A2E', bar: '#3A3A40', notch: '#050506' }

const OPTIONS: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'تلقائي' },
  { mode: 'light', label: 'فاتح' },
  { mode: 'dark', label: 'داكن' },
]

/** A phone drawn in a few blocks, in one palette. */
function Phone({ p, width }: { p: typeof LIGHT; width: number }) {
  return (
    <View style={[s.phone, { width, backgroundColor: p.bg }]}>
      <View style={[s.notch, { backgroundColor: p.notch }]} />
      <View style={[s.pill, { backgroundColor: p.bar }]} />
      <View style={[s.line, { backgroundColor: p.bar }]} />
      <View style={[s.block, { backgroundColor: p.card }]} />
    </View>
  )
}

/** The look of the app — following the phone, always light, or always dark — as three little phones. */
export function ThemeModePicker() {
  const { colors } = useTokens()
  const { mode, setMode } = useTheme()

  return (
    <View style={s.row}>
      {OPTIONS.map((o) => (
        <Tile key={o.mode} mode={o.mode} label={o.label} on={mode === o.mode} onPress={() => setMode(o.mode)} accent={colors.primary} onAccent={colors.textOnPrimary} text={colors.textPrimary} />
      ))}
    </View>
  )
}

function Tile({ mode, label, on, onPress, accent, onAccent, text }: {
  mode: ThemeMode; label: string; on: boolean; onPress: () => void
  accent: string; onAccent: string; text: string
}) {
  const [w, setW] = useState(0)
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.95} style={s.flex}>
      <View style={s.tileWrap}>
        <View
          style={[s.frame, { borderColor: on ? accent : 'transparent' }]}
          onLayout={(e) => setW(e.nativeEvent.layout.width - 8)}
        >
          {w > 0 ? (
            mode === 'system' ? (
              <View style={[s.split, { width: w }]}>
                <Phone p={LIGHT} width={w} />
                {/* The dark phone over the far half only. */}
                <View style={[s.half, { width: w / 2 }]}>
                  <View style={[s.endPinned, { width: w }]}>
                    <Phone p={DARK} width={w} />
                  </View>
                </View>
              </View>
            ) : (
              <Phone p={mode === 'dark' ? DARK : LIGHT} width={w} />
            )
          ) : <View style={s.placeholder} />}
          {on ? (
            <View style={[s.badge, { backgroundColor: accent }]}>
              <Icon name="check" size={12} color={onAccent} />
            </View>
          ) : null}
        </View>
        <Text style={[s.label, { color: text }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 10, padding: 14 },
  tileWrap: { alignItems: 'center', gap: 10 },
  frame: { alignSelf: 'stretch', borderWidth: 2.5, borderRadius: 18, padding: 2 },
  placeholder: { aspectRatio: 0.95 },
  phone: { aspectRatio: 0.95, borderRadius: 13, overflow: 'hidden', alignItems: 'center', paddingTop: 10 },
  notch: { width: '30%', height: 6, borderRadius: 3 },
  pill: { width: '52%', height: 9, borderRadius: 5, marginTop: 12 },
  line: { width: '72%', height: 5, borderRadius: 3, marginTop: 10, alignSelf: 'flex-start', marginStart: '10%' },
  block: { position: 'absolute', left: '10%', right: '10%', bottom: 0, height: '32%', borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  split: { overflow: 'hidden', borderRadius: 13 },
  half: { position: 'absolute', top: 0, bottom: 0, end: 0, overflow: 'hidden' },
  // Pinned to the same edge as the half, so the half shows that edge of the phone.
  endPinned: { position: 'absolute', top: 0, end: 0 },
  badge: { position: 'absolute', bottom: 6, start: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '600' },
})
