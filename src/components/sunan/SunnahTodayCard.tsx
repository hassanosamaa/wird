import React, { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated'
import type { PrayerDay } from '@/api'
import { clockText, SUNAN, toArabicNum, whenOf } from '@/sunan'
import { remindMinute, slotState } from '@/sunnahDay'
import { stageOf, useDoneToday, useGrown, useSunan, useTodaySunnah } from '@/store/sunan'
import { GlassLayers, useGilt, useGlass } from '@/components/CoverPage'
import { GiltEdge, useGiltInk } from '@/components/GoldFrame'
import { Icon } from '@/components/Icons'
import { SUNNAH_CARD_ART } from '@/libraryArt'
import { ON_FOG } from '@/components/ui/FogScope'
import { PressableScale } from '@/components/PressableScale'
import { Plant } from '@/components/sunan/Plant'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { duration } from '@/animations/motion'

/** How much of the card's width the picture takes, and how much of it the words keep clear of. */
const ART = 0.62
const CLEAR = 0.4

/**
 * «سنة اليوم»: one sunnah, its hour, and one line on doing it. A tap opens
 * the sunnah's own page, where its hadith is read, it is marked done and its
 * reminder set. The picture stands at the far end and
 * fades toward the words. Done, its plant shows beside the button.
 */
export function SunnahTodayCard({ day }: { day: PrayerDay | null }) {
  const today = useTodaySunnah(day)
  if (!today) return null
  return <Card {...today} />
}

function Card({ sunnah, eve, times, minute }: NonNullable<ReturnType<typeof useTodaySunnah>>) {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const glass = useGlass()
  const gilt = useGilt()
  const ink = useGiltInk()
  const reduced = useReducedMotion()
  const [box, setBox] = useState({ w: 0, h: 0 })
  const done = useDoneToday(sunnah.n)
  const count = useSunan((s) => s.counts[sunnah.n])
  const grown = useGrown()

  const slot = sunnah.meta.slot ?? 'any'
  const st = slotState(slot, times, minute)
  const own = remindMinute(slot, times, minute)
  const when = eve
    ? 'بكرة — استعد من النهارده'
    : st.state === 'later' && own != null
      ? `${whenOf(sunnah)} · ${clockText(own)}`
      : slot !== 'any' && st.state === 'now' ? `${whenOf(sunnah)} · دلوقتي وقتها` : whenOf(sunnah)

  return (
    <View style={[s.card, { borderRadius: radius.xl, borderColor: colors.borderStrong, padding: spacing.md }, gilt && s.gilt]}>
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
      <View
        style={[s.head, { margin: -spacing.md, padding: spacing.md }]}
        onLayout={(ev) => setBox({ w: Math.round(ev.nativeEvent.layout.width), h: Math.round(ev.nativeEvent.layout.height) })}
      >
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        {box.w ? (
          <Image source={SUNNAH_CARD_ART} style={[s.art, { width: Math.round(box.w * ART), height: box.h }]} resizeMode="cover" />
        ) : null}
        <View style={s.top}>
          <Icon name="leaf" size={15} color={colors.primary} />
          <Text style={[s.kicker, { color: colors.primary, fontSize: typography.caption }]} numberOfLines={1}>
            سنة اليوم · {when}
          </Text>
          <PressableScale onPress={() => router.push('/sunan/garden' as never)} haptic="Light" scaleTo={0.94} accessibilityLabel="حديقة السنن">
            <View style={[s.garden, { borderColor: ink.rim, borderRadius: radius.full }]}>
              <Text style={[s.gardenTxt, { color: ON_FOG.text, fontSize: typography.caption }]}>
                حديقتك {toArabicNum(grown)}/{toArabicNum(SUNAN.length)}
              </Text>
            </View>
          </PressableScale>
        </View>

        <PressableScale
          onPress={() => router.push(`/sunan/${sunnah.n}` as never)}
          haptic="Light"
          scaleTo={0.99}
          accessibilityLabel={`${sunnah.name}. اقرا الحديث`}
        >
          <View style={{ paddingEnd: box.w * CLEAR }}>
            <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.bodyLarge }]}>{sunnah.name}</Text>
            <Text style={[s.how, { color: colors.textSecondary }]}>{sunnah.meta.how}</Text>
            <View style={s.foot}>
              <View style={[s.more, { borderColor: ink.rim, borderRadius: radius.full }]}>
                <Text style={[s.moreTxt, { color: colors.primary, fontSize: typography.caption }]}>
                  اقرا الحديث
                </Text>
              </View>
              {done ? (
                <Animated.View
                  entering={reduced ? undefined : ZoomIn.duration(duration.verySlow).springify().damping(13)}
                  style={[s.plant, { backgroundColor: colors.surfaceSolid, borderColor: colors.primary, borderRadius: radius.full }]}
                >
                  <Plant kind={sunnah.section} stage={stageOf(count)} size={26} />
                </Animated.View>
              ) : null}
            </View>
          </View>
        </PressableScale>
      </View>

      {/* Over the picture, so the frame runs whole round the card. */}
      {gilt ? <GiltEdge radius={radius.xl} /> : null}
    </View>
  )
}

const s = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, gap: 12 },
  gilt: { borderWidth: 0 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kicker: { flex: 1, fontWeight: '700', textAlign: 'left' },
  // On the picture, so it brings its own ground.
  garden: { backgroundColor: alpha('#000000', 0.5), borderWidth: 1, paddingHorizontal: 10, minHeight: 32, justifyContent: 'center' },
  gardenTxt: { fontWeight: '700' },
  head: { gap: 12, overflow: 'hidden' },
  art: { position: 'absolute', top: 0, end: 0 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  plant: { width: 38, height: 38, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', textAlign: 'left', lineHeight: 26 },
  how: { fontSize: 13.5, lineHeight: 21, textAlign: 'left', writingDirection: 'rtl', marginTop: 2 },
  more: { borderWidth: 1, paddingHorizontal: 14, minHeight: 34, justifyContent: 'center' },
  moreTxt: { fontWeight: '700' },
})
