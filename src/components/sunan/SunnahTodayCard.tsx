import React, { useState } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import Animated, { ZoomIn, useReducedMotion } from 'react-native-reanimated'
import type { PrayerDay } from '@/api'
import { clockText, SUNAN, SUNAN_TITLE, toArabicNum, whenOf } from '@/sunan'
import { applySunnah } from '@/sunnahRemind'
import { isEveryday, remindMinute, slotState } from '@/sunnahDay'
import { stageOf, useDoneToday, useRoundDone, useSunan, useTodaySunnah } from '@/store/sunan'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { useGiltInk } from '@/components/GoldFrame'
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
 * the sunnah's own page, where its hadith is read and its reminder set. Under
 * it, «طبّقتها» marks it done, and «مش متاحة ليا» puts another in its place;
 * left alone, it is here again tomorrow. The picture stands at the far end and
 * fades toward the words. Done, its plant shows beside the button. The line
 * along the foot is how many of the hundred are done; all of them done, a
 * button starts them over. `named` heads it with «أحيِ سنة», for the home page.
 */
export function SunnahTodayCard({ day, named = false }: { day: PrayerDay | null; named?: boolean }) {
  const today = useTodaySunnah(day)
  if (!today) return null
  return <Card {...today} named={named} />
}

function Card({ sunnah, eve, times, minute, skip, named }: NonNullable<ReturnType<typeof useTodaySunnah>> & { named: boolean }) {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const glass = useGlass()
  const ink = useGiltInk()
  const reduced = useReducedMotion()
  const [box, setBox] = useState({ w: 0, h: 0 })
  const done = useDoneToday(sunnah.n)
  const count = useSunan((s) => s.counts[sunnah.n])
  const round = useSunan((s) => s.round)
  const roundDone = useRoundDone()
  const all = roundDone >= SUNAN.length

  const restart = useSunan((s) => s.restart)

  const slot = sunnah.meta.slot ?? 'any'
  const st = slotState(slot, times, minute)
  const own = remindMinute(slot, times, minute)
  const when = eve
    ? 'بكرة — استعد من النهارده'
    : st.state === 'later' && own != null
      ? `${whenOf(sunnah)} · ${clockText(own)}`
      : slot !== 'any' && st.state === 'now' ? `${whenOf(sunnah)} · دلوقتي وقتها` : whenOf(sunnah)

  const kicker = (
    <>
      <Icon name="leaf" size={15} color={colors.primary} />
      <Text style={[s.kicker, { color: colors.primary, fontSize: typography.caption }]} numberOfLines={1}>
        سنة اليوم · {when}
      </Text>
    </>
  )

  return (
    <View style={[s.card, { borderRadius: radius.xl, borderColor: colors.borderStrong, padding: spacing.md }]}>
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
          {named ? (
            <Text
              style={[s.name, { color: colors.primary, fontFamily: typography.arabicBookBold, fontSize: typography.title }]}
              numberOfLines={1}
            >
              {SUNAN_TITLE}
            </Text>
          ) : kicker}
          <PressableScale onPress={() => router.push('/sunan/garden' as never)} haptic="Light" scaleTo={0.94} accessibilityLabel="حديقة السنن">
            <View style={[s.garden, { borderColor: ink.rim, borderRadius: radius.full }]}>
              <Text style={[s.gardenTxt, { color: ON_FOG.text, fontSize: typography.caption }]}>
                {round > 1 ? `الجولة ${toArabicNum(round)} ·` : 'حديقتك'} {toArabicNum(roundDone)}/{toArabicNum(SUNAN.length)}
              </Text>
            </View>
          </PressableScale>
        </View>
        {named ? <View style={s.top}>{kicker}</View> : null}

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

        {all ? (
          <View style={{ gap: spacing.sm, paddingEnd: box.w * CLEAR }}>
            <Text style={[s.how, { color: colors.textPrimary }]}>
              خلّصت السنن كلها، ما شاء الله. نعيدها عشان العبادة تبقى عادة.
            </Text>
            <PressableScale onPress={restart} haptic="Medium" scaleTo={0.96} style={s.again} accessibilityLabel="نعيد السنن من الأول">
              <View style={[s.againBtn, { backgroundColor: colors.surface, borderColor: colors.borderControl, borderRadius: radius.full }]}>
                <Icon name="repeat" size={16} color={colors.primary} />
                <Text style={[s.moreTxt, { color: colors.primary, fontSize: typography.body }]}>نعيد السنن</Text>
              </View>
            </PressableScale>
          </View>
        ) : null}
      </View>
      {/* Under the picture, which keeps its shape. On the eve there is nothing to have done yet. */}
      {eve ? null : (
        <View style={{ gap: spacing.sm, paddingTop: spacing.md }}>
          <Text style={[s.how, { color: colors.textSecondary }]}>
            {done ? 'تقبّل الله. بكرة معاك سنة جديدة.' : isEveryday(sunnah.meta) ? 'طبّقتها؟ هتفضل تظهرلك كل يوم لحد ما تطبّقها.' : 'طبّقتها ولا لسه؟'}
          </Text>
          <View style={s.answers}>
            <PressableScale
              onPress={() => applySunnah(sunnah.n)}
              haptic="Medium"
              scaleTo={0.96}
              accessibilityState={{ checked: done }}
              accessibilityLabel={done ? 'طبّقتها النهارده — اضغط لو عايز تشيل العلامة' : 'طبّقتها'}
            >
              <View style={[s.againBtn, { backgroundColor: colors.surface, borderColor: done ? colors.success : colors.borderControl, borderRadius: radius.full }]}>
                <Icon name="check" size={16} color={done ? colors.success : colors.primary} />
                <Text style={[s.moreTxt, { color: done ? colors.success : colors.primary, fontSize: typography.body }]}>طبّقتها</Text>
              </View>
            </PressableScale>
            {done ? null : (
              <PressableScale onPress={skip} haptic="Light" scaleTo={0.96} accessibilityLabel="مش متاحة ليا دلوقتي — هات سنة غيرها">
                <View style={[s.againBtn, { borderColor: colors.borderControl, borderRadius: radius.full }]}>
                  <Text style={[s.moreTxt, { color: colors.textSecondary, fontSize: typography.body }]}>مش متاحة ليا</Text>
                </View>
              </PressableScale>
            )}
          </View>
        </View>
      )}
      <View style={[s.track, { backgroundColor: colors.border }]}>
        <View style={[s.fill, { width: `${(roundDone / SUNAN.length) * 100}%`, backgroundColor: colors.primary }]} />
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1, lineHeight: 40, textAlign: 'left' },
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
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  again: { alignSelf: 'flex-start' },
  againBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, paddingHorizontal: 16, minHeight: 44 },
  track: { position: 'absolute', start: 0, end: 0, bottom: 0, height: 3 },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0 },
})
