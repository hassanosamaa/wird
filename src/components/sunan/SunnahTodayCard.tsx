import React, { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, { FadeIn, ZoomIn, useReducedMotion } from 'react-native-reanimated'
import type { PrayerDay } from '@/api'
import { clockText, refText, SUNAN, toArabicNum, whenOf } from '@/sunan'
import { remindMinute, slotState } from '@/sunnahDay'
import { stageOf, useDoneToday, useGrown, useSunan, useTodaySunnah } from '@/store/sunan'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { SUNNAH_ICON } from '@/libraryArt'
import { PressableScale } from '@/components/PressableScale'
import { Plant } from '@/components/sunan/Plant'
import { useTokens } from '@/theme/ThemeProvider'
import { duration } from '@/animations/motion'

/**
 * «سنة اليوم»: one sunnah, its hour, and one line on doing it. A tap opens
 * the hadith under it, with the way to the sunnah's own page, where it is
 * marked done and its reminder set. Done, its plant shows on the picture.
 */
export function SunnahTodayCard({ day }: { day: PrayerDay | null }) {
  const today = useTodaySunnah(day)
  if (!today) return null
  // A new sunnah is a new card: its hadith closed again.
  return <Card key={today.sunnah.n} {...today} />
}

function Card({ sunnah, eve, times, minute }: NonNullable<ReturnType<typeof useTodaySunnah>>) {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const glass = useGlass()
  const reduced = useReducedMotion()
  const [open, setOpen] = useState(false)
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
    <View style={[s.card, { borderRadius: radius.xl, borderColor: colors.borderStrong, padding: spacing.md }]}>
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />

      <View style={s.top}>
        <Icon name="leaf" size={15} color={colors.primary} />
        <Text style={[s.kicker, { color: colors.primary, fontSize: typography.caption }]} numberOfLines={1}>
          سنة اليوم · {when}
        </Text>
        <PressableScale onPress={() => router.push('/sunan/garden' as never)} haptic="Light" scaleTo={0.94} accessibilityLabel="حديقة السنن">
          <View style={[s.garden, { borderColor: colors.borderControl, borderRadius: radius.full }]}>
            <Text style={[s.gardenTxt, { color: colors.textPrimary, fontSize: typography.caption }]}>
              حديقتك {toArabicNum(grown)}/{toArabicNum(SUNAN.length)}
            </Text>
          </View>
        </PressableScale>
      </View>

      <PressableScale
        onPress={() => setOpen((v) => !v)}
        haptic="Light"
        scaleTo={0.99}
        accessibilityLabel={`${sunnah.name}. ${open ? 'اقفل الحديث' : 'افتح الحديث'}`}
        accessibilityState={{ expanded: open }}
      >
        <View style={s.main}>
          <View>
            <Image source={SUNNAH_ICON} style={s.art} resizeMode="contain" />
            {/* Done: its plant comes up at the picture's corner. */}
            {done ? (
              <Animated.View
                entering={reduced ? undefined : ZoomIn.duration(duration.verySlow).springify().damping(13)}
                style={[s.plant, { backgroundColor: colors.surfaceSolid, borderColor: colors.primary, borderRadius: radius.full }]}
              >
                <Plant kind={sunnah.section} stage={stageOf(count)} size={26} />
              </Animated.View>
            ) : null}
          </View>
          <View style={s.flex}>
            <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.bodyLarge }]}>{sunnah.name}</Text>
            <Text style={[s.how, { color: colors.textSecondary }]}>{sunnah.meta.how}</Text>
            <Text style={[s.more, { color: colors.primary, fontSize: typography.caption }]}>
              {open ? 'اقفل الحديث' : 'اقرا الحديث'}
            </Text>
          </View>
        </View>
      </PressableScale>

      {open ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(duration.normal)} style={[s.hadith, { borderTopColor: colors.border }]}>
          <Text style={[s.text, { color: colors.textPrimary, fontFamily: typography.arabicBook, fontSize: typography.bodyLarge }]}>
            {sunnah.text}
          </Text>
          <Text style={[s.ref, { color: colors.textSecondary, fontSize: typography.caption }]}>{refText(sunnah)}</Text>
          <PressableScale onPress={() => router.push(`/sunan/${sunnah.n}` as never)} haptic="Light" scaleTo={0.98}>
            <View style={s.page}>
              <Text style={[s.pageTxt, { color: colors.primary, fontSize: typography.caption }]}>افتح صفحة السنة</Text>
            </View>
          </PressableScale>
        </Animated.View>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kicker: { flex: 1, fontWeight: '700', textAlign: 'left' },
  garden: { borderWidth: 1, paddingHorizontal: 10, minHeight: 32, justifyContent: 'center' },
  gardenTxt: { fontWeight: '700' },
  main: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  art: { width: 84, height: 84 },
  plant: {
    position: 'absolute', bottom: -6, end: -6, width: 38, height: 38, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  title: { fontWeight: '800', textAlign: 'left', lineHeight: 26 },
  how: { fontSize: 13.5, lineHeight: 21, textAlign: 'left', writingDirection: 'rtl', marginTop: 2 },
  more: { fontWeight: '700', textAlign: 'left', marginTop: 4 },
  hadith: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, gap: 6 },
  text: { lineHeight: 31, textAlign: 'left', writingDirection: 'rtl' },
  ref: { textAlign: 'left', writingDirection: 'rtl' },
  page: { minHeight: 44, justifyContent: 'center' },
  pageTxt: { fontWeight: '700', textAlign: 'left' },
})
