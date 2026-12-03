import React, { useCallback, useEffect } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Screen, ScreenHeader, SurfaceCard, EmptyState } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { TajweedExampleCard } from '@/components/TajweedExample'
import { usePlayer } from '@/contexts/PlayerContext'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { tajweedColor } from '@/tajweed'
import { TAJWEED_KEY, TAJWEED_LESSONS, lessonById } from '@/tajweedLessons'
import { useLessonVoice } from '@/services/tajweedAudio'
import { useItemMarked, useUnlocks } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { useLastTajweed } from '@/store/lastTajweed'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const TOTAL = TAJWEED_LESSONS.length

/**
 * One tajweed rule: what it is and how it is read, the letters it turns on,
 * then ayat to hear it in, each in Al-Husary's voice from the lesson pack.
 * Marking it done ticks the day's «درس تجويد» when that is in the wird.
 */
export default function TajweedLessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const { colors, radius, typography, isDark } = useTokens()
  const found = lessonById(String(id))
  const n = (found?.index ?? 0) + 1
  const marked = useItemMarked(TAJWEED_KEY, n, TOTAL)
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  useEffect(() => { ensureStarted(TAJWEED_KEY) }, [ensureStarted])
  // Noted as the lesson to pick back up from the home shelf's «تابع».
  const noteLesson = useLastTajweed((s) => s.save)
  useEffect(() => { if (found) noteLesson(found.lesson.id) }, [found?.lesson.id, noteLesson])

  const main = usePlayer()
  const pauseMain = useCallback(() => { if (main.playing) main.toggle() }, [main])
  const voice = useLessonVoice(pauseMain)

  if (!found) {
    return (
      <Screen>
        <ScreenHeader title="اتعلم التجويد" />
        <EmptyState icon="school" title="الدرس ده مش موجود" />
      </Screen>
    )
  }

  const { lesson, branch, index } = found
  const ink = tajweedColor(lesson.code, isDark) ?? colors.secondary
  const next = TAJWEED_LESSONS[index + 1]

  return (
    <Screen>
      <ScreenHeader title={lesson.title} subtitle={branch.title} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        {/* The rule in two lines: what it is, then how it is read. */}
        <SurfaceCard padding={16}>
          <View style={[s.inkBar, { backgroundColor: ink, borderRadius: radius.full }]} />
          <Text style={[s.label, { color: colors.textSecondary }]}>الحكم ده إيه؟</Text>
          <Text style={[s.para, { color: colors.textPrimary, fontSize: typography.bodyLarge }]}>{lesson.what}</Text>
          <Text style={[s.label, { color: colors.textSecondary, marginTop: 12 }]}>بيتقري إزاي؟</Text>
          <Text style={[s.para, { color: colors.textPrimary, fontSize: typography.body }]}>{lesson.how}</Text>

          {lesson.letters?.length ? (
            <>
              <Text style={[s.label, { color: colors.textSecondary, marginTop: 12 }]}>
                {lesson.letters.length === 1 ? 'الحرف' : `الحروف (${toArabicNum(lesson.letters.length)})`}
              </Text>
              <View style={s.letters}>
                {lesson.letters.map((l) => (
                  <View
                    key={l}
                    style={[s.letter, { borderColor: alpha(ink, 0.6), backgroundColor: alpha(ink, 0.1), borderRadius: radius.md }]}
                  >
                    <Text style={[s.letterTxt, { color: colors.textPrimary, fontFamily: typography.arabicQuran }]}>{l}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          {lesson.rhyme ? (
            <Text style={[s.rhyme, { color: colors.secondary, fontFamily: typography.arabicQuran }]}>«{lesson.rhyme}»</Text>
          ) : null}
        </SurfaceCard>

        <Text style={[s.section, { color: colors.textPrimary, fontSize: typography.body }]}>
          اسمع الحكم في الآيات
        </Text>
        <Text style={[s.sectionHint, { color: colors.textSecondary, fontSize: typography.caption }]}>
          الجزء الملوّن هو مكان الحكم. اسمعه بصوت الحصري، وكرّره ٣ مرات لحد ما ودنك تمسكه.
        </Text>

        {lesson.examples.map((e, i) => {
          const key = `${lesson.id}:${i}`
          const on = voice.playing?.key === key
          return (
            <TajweedExampleCard
              key={key}
              example={e}
              ink={ink}
              playing={on}
              rep={on ? voice.playing!.rep : 1}
              times={on ? voice.playing!.times : 1}
              onPlay={() => voice.play(key, e.s, e.a, 1)}
              onRepeat={() => voice.play(key, e.s, e.a, 3)}
              onStop={voice.stop}
            />
          )
        })}

        {/* Done, and on to the next — the map's chip turns green. */}
        <PressableScale onPress={() => toggleItem(TAJWEED_KEY, TAJWEED_KEY, n, TOTAL)} haptic="Medium" scaleTo={0.97}>
          <View
            style={[
              s.doneBtn,
              marked
                ? { borderWidth: 1, borderColor: colors.success, borderRadius: radius.lg }
                : { backgroundColor: colors.primary, borderRadius: radius.lg },
            ]}
          >
            <Icon name="check" size={17} color={marked ? colors.success : colors.textOnPrimary} />
            <Text style={[s.doneTxt, { color: marked ? colors.success : colors.textOnPrimary }]}>
              {marked ? 'خلّصته ✓ · اضغط لو عايز تشيل العلامة' : 'خلّصت الدرس'}
            </Text>
          </View>
        </PressableScale>

        {next ? (
          <PressableScale onPress={() => { voice.stop(); router.replace(`/tajweed/${next.id}` as never) }} haptic="Light" scaleTo={0.98}>
            <View style={[s.nextBtn, { borderColor: colors.borderControl, borderRadius: radius.lg }]}>
              <Text style={[s.nextTxt, { color: colors.textPrimary }]}>الدرس الجاي: {next.title}</Text>
              <Icon name="arrow" size={15} color={colors.textPrimary} />
            </View>
          </PressableScale>
        ) : null}

        <Text style={[s.meta, { color: colors.textSecondary }]}>
          الدرس {toArabicNum(n)} من {toArabicNum(TOTAL)} · بصوت الشيخ محمود خليل الحصري
        </Text>
      </ScrollView>
    </Screen>
  )
}

const s = StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 200, gap: 12 },
  inkBar: { width: 36, height: 4, marginBottom: 10 },
  label: { fontSize: 12, fontWeight: '700', textAlign: 'start' },
  para: { textAlign: 'start', lineHeight: 28, marginTop: 2 },
  letters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  letter: { minWidth: 44, height: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  letterTxt: { fontSize: 22 },
  rhyme: { fontSize: 18, textAlign: 'center', marginTop: 14, lineHeight: 32 },
  section: { fontWeight: '800', textAlign: 'start', marginTop: 8 },
  sectionHint: { textAlign: 'start', lineHeight: 19, marginTop: -6 },
  doneBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, marginTop: 8 },
  doneTxt: { fontSize: 14, fontWeight: '800' },
  nextBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14 },
  nextTxt: { fontSize: 14, fontWeight: '700', flex: 1, textAlign: 'start' },
  meta: { fontSize: 12, textAlign: 'center', marginTop: 6 },
})
