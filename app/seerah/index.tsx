import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE } from '@/seerah'
import { useUnlocks, useMarks } from '@/store/unlocks'
import { DoneTick } from '@/components/DoneTick'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { refreshSeerahVideos, useSeerahVideos } from '@/seerahVideos'
import { useSeerahVideoFiles } from '@/services/seerahVideoFiles'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { blockerOf, quizFor, useSeerahQuiz } from '@/seerahQuiz'
import { showAlert } from '@/components/AppAlert'

const SEERAH_COVER = require('../../assets/seerah.jpg')
/** Where the chapters and their videos are taken from, in small print under the title. */
const SEERAH_SOURCES = 'المصادر: القرآن الكريم · صحيح البخاري ومسلم · سنن الترمذي · مسند أحمد · سيرة ابن هشام'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The seerah's chapters, in the cover look of the other reading lists. Read
 * in any order, but a chapter with questions holds the ones after it shut
 * until they are all answered right; a lock shows which. The reader marks
 * each one done on its page, and a ✓ shows it here.
 */
export default function SeerahScreen() {
  const router = useRouter()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marks = useMarks(SEERAH_KEY, SEERAH.length)
  const done = Object.keys(marks).length

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])
  // Which chapters have a video, fetched early so the button is there on open.
  useEffect(() => { void refreshSeerahVideos() }, [])
  const videos = useSeerahVideos((s) => s.videos)
  // Chapters whose video is on the phone, for the same link the server gives now.
  const saved = useSeerahVideoFiles((s) => s.saved)
  const { colors } = useTokens()
  const passed = useSeerahQuiz((s) => s.passed)

  return (
    <CoverListPage
      cover={SEERAH_COVER}
      title={SEERAH_TITLE}
      meta={done
        ? `${toArabicNum(SEERAH.length)} باب · خلّصت ${toArabicNum(done)}`
        : `${toArabicNum(SEERAH.length)} باب · اقرا اللي تحبه وعلّم عليه`}
      note={SEERAH_SOURCES}
      data={SEERAH}
      keyExtractor={(_, i) => String(i)}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => {
        const day = index + 1
        const blocker = blockerOf(index, passed, marks)
        const open = () => {
          if (blocker == null) {
            router.push((videos[String(day)] ? `/seerah/video?id=${index}` : `/seerah/${index}`) as never)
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
            <GlassRow
              title={item.title}
              leading={<GlassNum value={toArabicNum(day)} />}
              trailing={(() => {
                if (blocker != null) return <Icon name="lock" size={18} color={colors.textSecondary} />
                const onPhone = !!videos[String(day)] && saved[String(day)]?.url === videos[String(day)]
                const done = marks[day] != null
                // Questions not yet passed: a bulb, so the reader knows the next chapter waits on them.
                const quizDue = !!quizFor(index) && passed[String(day)] == null
                if (!onPhone && !done && !quizDue) return undefined
                return (
                  <View style={s.marks}>
                    {onPhone ? <Icon name="download" size={16} color={colors.textSecondary} /> : null}
                    {quizDue ? <Icon name="bulb" size={16} color={colors.textSecondary} /> : null}
                    {done ? <DoneTick /> : null}
                  </View>
                )
              })()}
              // A chapter with a video opens straight on it; the rest open on their text.
              onPress={open}
            />
          </Stagger>
        )
      }}
    />
  )
}

const s = StyleSheet.create({
  sep: { height: 10 },
  marks: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
