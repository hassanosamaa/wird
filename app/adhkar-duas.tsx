import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { Stagger } from '@/components/ui'
import { CoverListPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const PAGE_COVER = require('../assets/bgSounds/azkarDuasBg.jpg')
const DUAS_ART = require('../assets/duas-cover.jpg')
const ADHKAR_ART = require('../assets/scenes/sceneFajr.jpg')

interface Door {
  key: string
  title: string
  subtitle: string
  art: ImageSourcePropType
  route: string
  /**
   * Where in the picture the card looks, for a tall picture: its natural
   * aspect (height ÷ width) and the share of its height to centre on.
   */
  focus?: { aspect: number; y: number }
}

const DOORS: Door[] = [
  { key: 'adhkar', title: 'الأذكار', subtitle: 'أذكار الصباح والمساء وكل الأذكار المكتوبة', art: ADHKAR_ART, route: '/azkar' },
  { key: 'duas', title: 'الأدعية', subtitle: 'أدعية من السنة وأوقات الإجابة', art: DUAS_ART, route: '/sunnah-duas', focus: { aspect: 2048 / 1142, y: 0.38 } },
]

/** Two doors from the home page's wird heading: the adhkar and the duas. */
export default function AdhkarDuasScreen() {
  const router = useRouter()
  return (
    <CoverListPage
      cover={PAGE_COVER}
      title="الأذكار والأدعية"
      meta="اختار اللي تحبه"
      data={DOORS}
      keyExtractor={(d) => d.key}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <DoorCard door={item} onPress={() => router.push(item.route as never)} />
        </Stagger>
      )}
    />
  )
}

function DoorCard({ door, onPress }: { door: Door; onPress: () => void }) {
  const { colors } = useTokens()
  const win = useWindowDimensions()
  const w = win.width - 32
  const h = Math.round(w * 0.52)
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97}>
      <View style={[s.card, { width: w, height: h, borderColor: alpha('#FFFFFF', 0.14) }]}>
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        {door.focus ? (
          // The whole picture at its own shape, moved so the verse written on
          // it sits in the card instead of being cut at the top.
          <Image
            source={door.art}
            style={{
              position: 'absolute',
              left: 0,
              width: w,
              height: w * door.focus.aspect,
              top: Math.min(0, Math.max(h - w * door.focus.aspect, h / 2 - door.focus.y * w * door.focus.aspect)),
            }}
            resizeMode="cover"
          />
        ) : (
          <Image source={door.art} style={{ width: w, height: h }} resizeMode="cover" />
        )}
        <LinearGradient
          colors={['transparent', alpha('#000000', 0.5), alpha('#000000', 0.85)]}
          locations={[0.35, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={s.text}>
          <Text style={[s.title, { color: '#FFFFFF' }]}>{door.title}</Text>
          <Text style={[s.sub, { color: colors.primary }]}>{door.subtitle}</Text>
        </View>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  sep: { height: 14 },
  card: { borderRadius: 22, overflow: 'hidden', borderWidth: 1 },
  text: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingBottom: 14, gap: 3 },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 12, fontWeight: '700', textAlign: 'left' },
})
