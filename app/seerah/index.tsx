import React, { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE, linkAfter } from '@/seerah'
import { useUnlocks, useMarks } from '@/store/unlocks'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { refreshSeerahVideos, useSeerahVideos } from '@/seerahVideos'
import { askDownload } from '@/downloadConsent'
import {
  cancelAllSeerahVideos, deleteAllSeerahVideos, downloadAllSeerahVideos, localVideo, megabytes,
  useSeerahVideoFiles,
} from '@/services/seerahVideoFiles'
import { PressableScale } from '@/components/PressableScale'
import { useFogPalette } from '@/components/ui'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { SEERAH_AUDIO, SEERAH_AUDIO_READER, SEERAH_AUDIO_TITLE } from '@/seerahAudio'
import { useSeerahPlay } from '@/hooks/useSeerahPlay'
import { blockerOf, quizFor, useSeerahQuiz } from '@/seerahQuiz'
import { showAlert } from '@/components/AppAlert'

const SEERAH_COVER = require('../../assets/seerah.jpg')
/** Where the chapters and their videos are taken from, in small print under the title. */
const SEERAH_SOURCES = 'المصادر: القرآن الكريم · صحيح البخاري ومسلم · سنن الترمذي · مسند أحمد · سيرة ابن هشام'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The seerah's chapters, in the cover look of the other reading lists. All
 * open, read in any order; the questions no longer hold the next chapter
 * shut (blockerOf answers null, so no lock shows). The reader marks
 * each one done on its page. Each chapter carries its ways in, side by side
 * in one pill: read it, watch it (where it has a video), and its questions
 * (where it has them); the row itself reads.
 */
export default function SeerahScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const { at } = useSeerahPlay()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marks = useMarks(SEERAH_KEY, SEERAH.length)
  const done = Object.keys(marks).length

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])
  // Which chapters have a video, fetched early so the button is there on open.
  useEffect(() => { void refreshSeerahVideos() }, [])
  const videos = useSeerahVideos((s) => s.videos)
  const passed = useSeerahQuiz((s) => s.passed)

  return (
    <CoverListPage
      cover={SEERAH_COVER}
      gilt="rows"
      title={SEERAH_TITLE}
      right={Object.keys(videos).length ? <DownloadAll videos={videos} /> : undefined}
      meta={done
        ? `${toArabicNum(SEERAH.length)} باب · خلّصت ${toArabicNum(done)}`
        : `${toArabicNum(SEERAH.length)} باب · اقرا اللي تحبه وعلّم عليه`}
      note={SEERAH_SOURCES}
      ListHeaderComponent={
        <View style={s.listen}>
          <GlassRow
            title={SEERAH_AUDIO_TITLE}
            subtitle={`${SEERAH_AUDIO_READER} · ${toArabicNum(SEERAH_AUDIO.length)} حلقة`}
            active={at != null}
            leading={<Icon name="headphones" size={24} color={colors.textSecondary} />}
            onPress={() => router.push('/seerah/audio' as never)}
          />
        </View>
      }
      data={SEERAH}
      keyExtractor={(_, i) => String(i)}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => {
        const day = index + 1
        const blocker = blockerOf(index, passed, marks)
        const hasVideo = !!videos[String(day)]
        // The chapter's text, or (where it has one) its video; both wait on the questions before.
        const open = (watch = false) => {
          if (blocker == null) {
            router.push((watch && hasVideo ? `/seerah/video?id=${index}` : `/seerah/${index}`) as never)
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
              subtitle={marks[day] != null ? 'خلّصته' : undefined}
              leading={
                <View>
                  <GlassNum value={toArabicNum(day)} />
                  {/* Done: a small ✓ on the number's corner, as in the hadith list. */}
                  {marks[day] != null ? (
                    <View style={[s.done, { backgroundColor: colors.success, borderColor: colors.surfaceSolid }]}>
                      <Icon name="check" size={10} color={colors.textOnPrimary} />
                    </View>
                  ) : null}
                </View>
              }
              trailing={(() => {
                if (blocker != null) return <Icon name="lock" size={18} color={colors.textSecondary} />
                const hasQuiz = quizFor(index) != null
                if (!hasVideo && !hasQuiz) return undefined
                const n = toArabicNum(day)
                return (
                  // Side by side on the row's own surface: no pill, no rim, no dividers.
                  <View style={s.marks}>
                    <ChoiceButton icon="read" label={`اقرا الباب ${n}`} onPress={() => open(false)} />
                    {hasVideo ? (
                      <ChoiceButton icon="play" label={`اتفرّج على فيديو الباب ${n}`} onPress={() => open(true)} />
                    ) : null}
                    {hasQuiz ? (
                      <ChoiceButton
                        icon="school"
                        label={passed[String(day)] ? `أسئلة الباب ${n} — جاوبتها صح` : `أسئلة الباب ${n}`}
                        color={passed[String(day)] ? colors.success : undefined}
                        onPress={() => router.push(`/seerah/quiz?id=${index}` as never)}
                      />
                    ) : null}
                  </View>
                )
              })()}
              // The row itself opens the text; the play button opens the video.
              onPress={() => open(false)}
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

/** One of a chapter's ways in: its text, its video or its questions. */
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

/**
 * Every chapter's video kept on the phone at once, from over the cover: an
 * arrow to start, the share done while it runs (a tap stops it), a tick once
 * all are here (a tap offers to delete them). Locked chapters too, so each
 * plays with no network the day its door opens. Kept apart from «التحميلات»,
 * which is for recitations.
 */
function DownloadAll({ videos }: { videos: Record<string, string> }) {
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const saved = useSeerahVideoFiles((st) => st.saved)
  const progress = useSeerahVideoFiles((st) => st.progress)
  const errors = useSeerahVideoFiles((st) => st.error)
  const keys = Object.keys(videos).filter((k) => !!videos[k])
  const here = keys.filter((k) => saved[k]?.url === videos[k] && !!localVideo(k, videos[k]))
  const busy = keys.some((k) => progress[k] != null)
  const all = keys.length > 0 && here.length === keys.length
  const failed = !busy && keys.some((k) => errors[k])
  const fraction = keys.length
    ? (here.length + keys.reduce((sum, k) => sum + Math.max(0, progress[k] ?? 0), 0)) / keys.length
    : 0

  const start = async () => {
    const left = keys.length - here.length
    const ok = await askDownload({
      what: left === 1 ? 'فيديو من السيرة' : `فيديوهات السيرة اللي ناقصة (${toArabicNum(left)})`,
      url: left === 1 ? videos[keys.find((k) => !here.includes(k))!] : undefined,
      note: 'الفيديوهات حجمها كبير، فالأفضل تكون على واي فاي.',
    })
    if (!ok) return
    void downloadAllSeerahVideos(videos).then(() => {
      const st = useSeerahVideoFiles.getState()
      if (keys.some((k) => st.error[k])) {
        showAlert('التحميل ما كملش', 'اتأكد من النت واضغط تاني، وهيكمّل من مكان ما وقف.')
      }
    })
  }
  const remove = () => {
    const bytes = here.reduce((sum, k) => sum + (saved[k]?.size ?? 0), 0)
    showAlert('مسح فيديوهات السيرة؟', `هتفضّي ${megabytes(bytes)}، وهتحتاج نت عشان تتفرج عليها تاني.`, [
      { text: 'لا', style: 'cancel' },
      { text: 'امسح', style: 'destructive', onPress: deleteAllSeerahVideos },
    ])
  }

  return (
    <PressableScale
      onPress={busy ? cancelAllSeerahVideos : all ? remove : start}
      haptic="Light"
      scaleTo={0.9}
      accessibilityLabel={
        busy ? 'جاري تحميل فيديوهات السيرة، اضغط للإلغاء'
          : all ? 'كل فيديوهات السيرة متحمّلة، اضغط لمسحها'
            : failed ? 'التحميل وقف، اضغط تكمّله'
              : 'حمّل كل فيديوهات السيرة عشان تشتغل من غير نت'
      }
    >
      <View style={[s.dl, { backgroundColor: FOG_GLASS.fill, borderColor: FOG_GLASS.rim }]}>
        {busy ? (
          <Text style={[s.pct, { color: ON_FOG.text }]}>{toArabicNum(Math.round(fraction * 100))}٪</Text>
        ) : (
          <Icon name={all ? 'check' : failed ? 'repeat' : 'download'} size={18} color={ON_FOG.text} />
        )}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  done: {
    position: 'absolute', bottom: -3, end: -3, width: 18, height: 18, borderRadius: 9, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center',
  },
  dl: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 11, fontWeight: '700' },
  sep: { height: 10 },
  listen: { paddingTop: 12, paddingBottom: 10 },
  link: { alignItems: 'center', gap: 4 },
  thread: { width: StyleSheet.hairlineWidth * 2, height: 10 },
  marks: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  // 40 wide so each stays an easy tap without the pill around it.
  choice: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
})
