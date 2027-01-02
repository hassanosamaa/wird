import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SEERAH, SEERAH_KEY, linkAfter } from '@/seerah'
import { useUnlocks, useMarks } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum } from '@/components/CoverPage'
import { ContinueReading, ReadRow, type BookItem } from '@/components/ContinueCard'
import { PressableScale } from '@/components/PressableScale'
import { DoneCheck } from '@/components/DoneCheck'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { blockerOf, quizFor, useSeerahQuiz } from '@/seerahQuiz'
import { showAlert } from '@/components/AppAlert'
import { SEERAH_ART } from '@/libraryArt'

/** Where the chapters are taken from, in small print under the title. */
const SEERAH_SOURCES = 'المصادر: القرآن الكريم · صحيح البخاري ومسلم · سنن الترمذي · مسند أحمد · سيرة ابن هشام'

const ITEMS: BookItem[] = SEERAH.map((x, i) => ({ id: String(i), title: x.title, route: `/seerah/${i}` }))

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The seerah's chapters, in the cover look of the other reading lists. All
 * open, read in any order; the questions no longer hold the next chapter
 * shut (blockerOf answers null, so no lock shows). The reader marks
 * each one done from its row or on its page. The row reads the chapter, and the button at its
 * end opens its questions, where it has them. The videos are a list of their
 * own (videos.tsx).
 */
export default function SeerahReadScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marks = useMarks(SEERAH_KEY, SEERAH.length)
  const done = Object.keys(marks).length

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])
  const passed = useSeerahQuiz((s) => s.passed)

  return (
    <CoverListPage
      cover={SEERAH_ART}
      gilt="rows"
      title="اقرا السيرة"
      meta={done
        ? `${toArabicNum(SEERAH.length)} باب · خلّصت ${toArabicNum(done)}`
        : `${toArabicNum(SEERAH.length)} باب · اقرا اللي تحبه وعلّم عليه`}
      note={SEERAH_SOURCES}
      data={SEERAH}
      ListHeaderComponent={<ContinueReading book={SEERAH_KEY} items={ITEMS} />}
      keyExtractor={(_, i) => String(i)}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => {
        const day = index + 1
        const blocker = blockerOf(index, passed, marks)
        // The chapter's text, which waits on the questions before.
        const open = () => {
          if (blocker == null) {
            router.push(`/seerah/${index}` as never)
            return
          }
          showAlert(
            'الباب ده لسه مقفول',
            `جاوب أسئلة الباب ${toArabicNum(blocker + 1)} «${SEERAH[blocker].title}» كلها صح، وهو يتفتح.`,
            [
              { text: 'بعدين', style: 'cancel' },
              { text: 'للأسئلة', onPress: () => router.push(`/seerah/quiz?id=${blocker}` as never) },
            ],
          )
        }
        return (
          <Stagger index={index}>
            <ReadRow
              book={SEERAH_KEY}
              item={String(index)}
              title={item.title}
              subtitle={marks[day] != null ? 'خلّصته' : undefined}
              leading={<GlassNum value={toArabicNum(day)} />}
              trailing={(() => {
                if (blocker != null) return <Icon name="lock" size={18} color={colors.textSecondary} />
                const n = toArabicNum(day)
                const right = !!passed[String(day)]
                return (
                  <View style={s.actions}>
                    {quizFor(index) != null ? (
                      <ChoiceButton
                        icon="school"
                        label={right ? `أسئلة الباب ${n} — جاوبتها صح` : `أسئلة الباب ${n}`}
                        color={right ? colors.success : undefined}
                        onPress={() => router.push(`/seerah/quiz?id=${index}` as never)}
                      />
                    ) : null}
                    <DoneCheck
                      done={marks[day] != null}
                      label={`خلّصت الباب ${n}`}
                      onPress={() => toggleItem(SEERAH_KEY, SEERAH_KEY, day, SEERAH.length)}
                    />
                  </View>
                )
              })()}
              onPress={open}
            />
            <ChapterLink text={linkAfter(index)} />
          </Stagger>
        )
      }}
    />
  )
}

/**
 * Between a chapter and the next: how its events lead on, in one line, on a
 * thin thread down the middle so the list reads as one story.
 */
function ChapterLink({ text }: { text: string | null }) {
  const { colors, typography, spacing } = useTokens()
  if (!text) return null
  return (
    <View style={[s.link, { paddingTop: spacing.sm, paddingHorizontal: spacing.lg }]}>
      <View style={[s.thread, { backgroundColor: colors.borderStrong }]} />
      <Text
        style={{
          color: colors.textSecondary,
          fontFamily: typography.arabicUI,
          fontSize: typography.caption,
          lineHeight: Math.round(typography.caption * typography.lineHeightArabic),
          textAlign: 'center',
        }}
      >
        {text}
      </Text>
      <View style={[s.thread, { backgroundColor: colors.borderStrong }]} />
    </View>
  )
}

/** The button at a row's end: the chapter's questions. */
function ChoiceButton({ icon, label, color, onPress }: {
  icon: IconName
  label: string
  /** The icon's colour where it says something (questions passed). */
  color?: string
  onPress: () => void
}) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} accessibilityLabel={label}>
      <View style={s.choice}>
        <Icon name={icon} size={21} color={color ?? colors.textSecondary} />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center' },
  sep: { height: 10 },
  link: { alignItems: 'center', gap: 4 },
  thread: { width: StyleSheet.hairlineWidth * 2, height: 10 },
  choice: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
})
