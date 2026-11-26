import React, { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SURAH_NAMES } from '@/api'
import { getQuranSurah, getAyahTafsir } from '@/quranApi'
import { ayahOfDay } from '@/dailyAyah'
import { useApi } from '@/hooks/useApi'
import { useDaily } from '@/store/daily'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import {
  Screen, ScreenHeader, SurfaceCard, SkeletonList, ErrorState,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * One ayah a day out of the whole Quran, with its tafsir — unrelated to the
 * reading wird or the memorization plan. Text and tafsir are read from the
 * downloaded mushaf first, so it works offline once that download is done.
 */
export default function AyahOfDayScreen() {
  const router = useRouter()
  const { colors, radius, typography } = useTokens()
  const { surahId, ayahNum } = useMemo(() => ayahOfDay(), [])

  const { data, loading, error } = useApi(async () => {
    const [surah, tafsir] = await Promise.all([
      getQuranSurah(surahId),
      getAyahTafsir(surahId, ayahNum),
    ])
    const ayah = surah.ayahs.find((x) => x.numberInSurah === ayahNum) ?? null
    return { ayah, tafsir }
  }, [surahId, ayahNum])

  const marked = useDaily((s) => (s.todayProgress()['tafsir-ayah'] ?? 0) > 0)
  const toggle = useDaily((s) => s.toggle)

  const surahName = SURAH_NAMES[surahId] ?? `سورة ${surahId}`

  return (
    <Screen>
      <ScreenHeader title="تفسير آية" subtitle={`${surahName} · آية ${toArabicNum(ayahNum)}`} />

      {loading ? <SkeletonList count={3} /> : null}
      {error && !loading ? (
        <ErrorState message="حمّل المصحف من الإعدادات (القراءة بدون إنترنت) لتظهر الآية وتفسيرها بدون نت." />
      ) : null}

      {data?.ayah ? (
        <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
          <PressableScale
            onPress={() => router.push(`/quran/${surahId}?ayah=${ayahNum}` as never)}
            haptic="Light"
            scaleTo={0.99}
          >
            <View
              style={[
                s.sheet,
                {
                  backgroundColor: colors.quranPaper,
                  borderColor: colors.quranPaperBorder,
                  borderRadius: radius.lg,
                },
              ]}
            >
              <Text
                style={[
                  s.ayah,
                  { color: colors.quranText, fontFamily: typography.arabicQuran },
                ]}
              >
                {data.ayah.text}
              </Text>
              <View style={s.refRow}>
                <Text style={[s.ref, { color: colors.quranOrnament }]}>
                  {surahName} · {toArabicNum(ayahNum)}
                </Text>
                <View style={s.flex} />
                <Text style={[s.open, { color: colors.primary }]}>اقرأها في المصحف</Text>
                <View style={s.chevron}>
                  <Icon name="chevron" size={13} color={colors.primary} />
                </View>
              </View>
            </View>
          </PressableScale>

          <View style={s.descWrap}>
            <Text style={[s.descLabel, { color: colors.secondary }]}>التفسير الميسّر</Text>
            <SurfaceCard padding={16}>
              <Text style={[s.desc, { color: colors.textSecondary }]}>
                {data.tafsir || 'لا يتوفر تفسير لهذه الآية بهذه الرواية.'}
              </Text>
            </SurfaceCard>
          </View>

          <PressableScale onPress={() => toggle('tafsir-ayah')} haptic="Medium" scaleTo={0.97}>
            <View
              style={[
                s.markBtn,
                {
                  borderRadius: radius.md,
                  backgroundColor: marked ? alpha(colors.success, 0.12) : colors.primary,
                  borderColor: marked ? colors.success : 'transparent',
                  borderWidth: marked ? 1 : 0,
                },
              ]}
            >
              <Icon name="check" size={16} color={marked ? colors.success : colors.textOnPrimary} />
              <Text style={[s.markTxt, { color: marked ? colors.success : colors.textOnPrimary }]}>
                {marked ? 'تمّ تعليمها في وردك' : 'قرأتها — علّمها في وردك'}
              </Text>
            </View>
          </PressableScale>
        </ScrollView>
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 16 },
  flex: { flex: 1 },
  sheet: { borderWidth: 1, padding: 18, gap: 10 },
  ayah: { fontSize: 23, lineHeight: 46, textAlign: 'center' },
  refRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ref: { fontSize: 12, fontWeight: '700' },
  open: { fontSize: 12, fontWeight: '700' },
  chevron: { transform: [{ rotate: '90deg' }] },
  descWrap: { gap: 8 },
  descLabel: { fontSize: 13, fontWeight: '800', textAlign: 'left' },
  desc: { fontSize: 14, lineHeight: 26, textAlign: 'left', writingDirection: 'rtl' },
  markBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  markTxt: { fontSize: 14, fontWeight: '700' },
})
