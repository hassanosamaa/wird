import React, { useCallback, useMemo, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useTokens } from '@/theme/ThemeProvider'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { SectionHeading, SurfaceCard } from '@/components/ui'
import { SettingsPage, SettingsGroup, SettingsRow, useSettingsCard } from '@/components/SettingsGroup'
import { MOODS, versesOf, verseOfDay, type Mood } from '@/reflect'

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * تأمّل — one question, then an ayah.
 *
 * The whole feature is the shortness of the path: two taps from opening the
 * app to a verse that answers the state the reader is actually in. So there is
 * one question, eight words, no text field, and nothing after the answer — no
 * rating, no "try another mood", no history. The session ends when the reader
 * leaves it.
 *
 * Nothing is stored and nothing is sent. The mood lives in this component's
 * state and dies with it, which is the only honest way to ask someone how they
 * are feeling.
 *
 * The app writes no commentary on the verses. Each one carries a way into the
 * mushaf at that exact ayah, where the app's own tafsir already sits — from
 * published mufassirin, not from us.
 */
export default function ReflectScreen() {
  const router = useRouter()
  const { colors, radius, typography } = useTokens()
  const glassCard = useSettingsCard()

  const [mood, setMood] = useState<Mood | null>(null)
  /** Counted here and nowhere else, so a session leaves no trace. */
  const [said, setSaid] = useState(0)

  const verses = useMemo(() => (mood ? versesOf(mood) : []), [mood])
  const today = useMemo(() => verseOfDay(), [])

  const pick = useCallback((m: Mood) => {
    setMood(m)
    setSaid(0)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
  }, [])

  const tell = useCallback(() => {
    if (!mood) return
    const next = said + 1
    setSaid(next)
    if (next >= mood.dhikr.count) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
    }
  }, [mood, said])

  const openInMushaf = (surah: number, ayah: number) =>
    router.push(`/quran/${surah}?ayah=${ayah}` as never)

  const sheet = [s.sheet, { backgroundColor: glassCard.style.backgroundColor, borderColor: glassCard.style.borderColor }]

  return (
    <SettingsPage
      title="تأمّل"
      subtitle={mood ? mood.forWhom : 'آيةٌ لحالك'}
      right={
        mood ? (
          <PressableScale onPress={() => setMood(null)} haptic="Light" scaleTo={0.95}>
            <View style={[s.again, { borderColor: colors.border, borderRadius: radius.sm }]}>
              <Text style={[s.againText, { color: colors.textSecondary }]}>حالٌ آخر</Text>
            </View>
          </PressableScale>
        ) : undefined
      }
    >
      {!mood ? (
        <>
          {/* ── The one question ──────────────────────────────────── */}
          <SettingsGroup
            title="كيف حالك الآن؟"
            footer="اختر ما يصفك. لا يُحفَظ اختيارك ولا يُرسَل — يُستعمل لهذه الجلسة ثم يُنسى."
          >
            {MOODS.map((m) => (
              <SettingsRow key={m.id} icon="heart" label={m.label} onPress={() => pick(m)} />
            ))}
          </SettingsGroup>

          {/* ── Or the day's verse, for anyone who would rather not say ── */}
          {today ? (
            <>
              <SectionHeading title="أو اقرأ آية اليوم" />
              <PressableScale
                onPress={() => openInMushaf(today.surah, today.ayah)}
                haptic="Medium"
                scaleTo={0.98}
              >
                <View style={sheet}>
                  <Text
                    style={[
                      s.ayah,
                      { color: colors.textPrimary, fontFamily: typography.arabicQuran },
                    ]}
                  >
                    {today.text}
                  </Text>
                  <Text style={[s.ref, { color: colors.secondary }]}>
                    {today.surahName} · {toArabicNum(today.ayah)}
                  </Text>
                </View>
              </PressableScale>
            </>
          ) : null}
        </>
      ) : (
        <>
          {/* ── The verses ───────────────────────────────────────── */}
          <SectionHeading title="آيات لحالك" />
          <View style={s.stack}>
            {verses.map((v) => (
              <PressableScale
                key={`${v.surah}:${v.ayah}`}
                onPress={() => openInMushaf(v.surah, v.ayah)}
                haptic="Light"
                scaleTo={0.99}
              >
                <View style={sheet}>
                  <Text
                    style={[
                      s.ayah,
                      { color: colors.textPrimary, fontFamily: typography.arabicQuran },
                    ]}
                  >
                    {v.text}
                  </Text>
                  <View style={s.refRow}>
                    <Text style={[s.ref, { color: colors.secondary }]}>
                      {v.surahName} · {toArabicNum(v.ayah)}
                    </Text>
                    <View style={s.flex} />
                    <Text style={[s.open, { color: colors.primary }]}>
                      اقرأها في المصحف
                    </Text>
                    <View style={s.chevron}>
                      <Icon name="chevron" size={13} color={colors.primary} />
                    </View>
                  </View>
                </View>
              </PressableScale>
            ))}

            {verses.length === 0 ? (
              <SurfaceCard padding={20} radius={18} flat>
                <Text style={[s.hint, { color: colors.textSecondary, textAlign: 'center' }]}>
                  لم تُبنَ آيات هذا الحال بعد. شغّل
                  {' '}<Text style={{ fontWeight: '700' }}>build:reflect</Text>.
                </Text>
              </SurfaceCard>
            ) : null}
          </View>

          {/* ── And a dhikr for it, counted here only ─────────────── */}
          <SectionHeading title="وذِكرٌ لحالك" />
          <Pressable onPress={tell}>
            <SurfaceCard padding={16} radius={18} flat>
              <View style={s.dhikrHead}>
                <View style={s.flex} />
                <Text
                  style={[
                    s.dhikrCount,
                    {
                      color: said >= mood.dhikr.count ? colors.success : colors.primary,
                    },
                  ]}
                >
                  {toArabicNum(said)} / {toArabicNum(mood.dhikr.count)}
                </Text>
              </View>

              <Text
                style={[
                  s.dhikrText,
                  { color: colors.textPrimary, fontFamily: typography.arabicQuran },
                ]}
              >
                {mood.dhikr.text}
              </Text>

              <View style={[s.track, { backgroundColor: colors.waveTrack }]}>
                <View
                  style={[
                    s.fill,
                    {
                      width: `${Math.min(100, (said / mood.dhikr.count) * 100)}%`,
                      backgroundColor:
                        said >= mood.dhikr.count ? colors.success : colors.primary,
                    },
                  ]}
                />
              </View>

              <Text style={[s.dhikrHint, { color: colors.textSecondary }]}>
                {said >= mood.dhikr.count
                  ? 'تمّ'
                  : mood.dhikr.fixed
                    ? `اضغط لتعدّ — العدد ${toArabicNum(mood.dhikr.count)} كما في الأذكار`
                    : `اضغط لتعدّ — العدد اقتراحٌ لا حكم`}
              </Text>
            </SurfaceCard>
          </Pressable>

          <Text style={[s.footnote, { color: colors.textSecondary }]}>
            الآيات مختارة مسبقًا ومراجَعة، ونصّها من نفس مصحف التطبيق. التفسير
            تجده داخل المصحف عند الآية نفسها.
          </Text>
        </>
      )}
    </SettingsPage>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: 12 },

  again: { borderWidth, paddingHorizontal: 10, paddingVertical: 6 },
  againText: { fontSize: 12, fontWeight: '600', lineHeight: 17 },

  hint: { fontSize: 12, lineHeight: 20, textAlign: 'left' },

  sheet: { borderWidth, borderRadius: 18, padding: 18, gap: 10 },
  ayah: { fontSize: 23, lineHeight: 46, textAlign: 'center' },
  refRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ref: { fontSize: 12, fontWeight: '700' },
  open: { fontSize: 12, fontWeight: '700' },
  chevron: { transform: [{ rotate: '90deg' }] },

  dhikrHead: { flexDirection: 'row', alignItems: 'center' },
  dhikrCount: { fontSize: 13, fontWeight: '800' },
  dhikrText: { fontSize: 21, lineHeight: 40, textAlign: 'center', marginTop: 8 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 12 },
  fill: { height: '100%', borderRadius: 2 },
  dhikrHint: { fontSize: 11, lineHeight: 16, textAlign: 'center', marginTop: 8 },

  footnote: { fontSize: 10, lineHeight: 17, textAlign: 'center', marginTop: 18 },
})
