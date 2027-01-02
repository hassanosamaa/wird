import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { PressableScale } from '@/components/PressableScale'
import { FOG_GOLD } from '@/components/ui/FogScope'
import { alpha } from '@/theme/tokens'

/** The page's side margin and the space between two cards, which the card's width is worked out from. */
export const SHELF_PAD = 16
export const SHELF_GAP = 12

/**
 * One picture card, two to a row: the picture whole, its name over the foot of it.
 * On the picture's dark foot, so its gold is the bright one in every theme.
 */
export function ShelfCard({ title, subtitle, art, tag, active = false, onPress }: {
  title: string
  subtitle: string
  art: ImageSourcePropType
  /** A word at the top corner, such as «جديد». */
  tag?: string
  /** Being listened to now: a gold edge. */
  active?: boolean
  onPress: () => void
}) {
  const win = useWindowDimensions()
  const w = Math.floor((win.width - SHELF_PAD * 2 - SHELF_GAP) / 2)
  // A little under square: smaller than the old tall cards, the picture still whole enough to read.
  const h = Math.round(w * 1.12)
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97}>
      <View style={[s.card, { width: w, height: h, borderColor: active ? FOG_GOLD.mid : alpha('#FFFFFF', 0.14) }]}>
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        <Image source={art} style={{ width: w, height: h }} resizeMode="cover" />
        <LinearGradient
          colors={['transparent', alpha('#000000', 0.55), alpha('#000000', 0.88)]}
          locations={[0.45, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
        {tag ? (
          <View style={[s.tag, { borderColor: FOG_GOLD.mid }]}>
            <Text style={[s.tagTxt, { color: FOG_GOLD.mid }]}>{tag}</Text>
          </View>
        ) : null}
        <View style={s.text}>
          <Text style={[s.title, { color: '#FFFFFF' }]}>{title}</Text>
          <Text style={[s.sub, { color: FOG_GOLD.mid }]}>{subtitle}</Text>
        </View>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  text: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 12, paddingBottom: 12, gap: 2 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 11, fontWeight: '700', textAlign: 'left' },
  tag: {
    position: 'absolute', top: 10, start: 10, borderWidth: 1, borderRadius: 999,
    paddingHorizontal: 9, paddingVertical: 2, backgroundColor: alpha('#000000', 0.6),
  },
  tagTxt: { fontSize: 11, fontWeight: '800' },
})
