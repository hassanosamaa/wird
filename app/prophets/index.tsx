import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { usePlayer } from '@/contexts/PlayerContext'
import { PROPHET_AUDIO, PROPHET_STORIES, PROPHETS_READER, PROPHETS_TITLE, type ProphetStory } from '@/prophetStories'
import { PROPHET_ART } from '@/prophetArt'
import { PROPHETS_ART } from '@/libraryArt'
import { showAlert } from '@/components/AppAlert'
import { CoverListPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { Stagger } from '@/components/ui'
import { ON_FOG } from '@/components/ui/FogScope'
import { formatBytes } from '@/services/offlineAudio'
import { canStoreFiles } from '@/services/storage'
import { useLastListen, type LastListen } from '@/store/lastListen'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** The pictures' own shape (see scripts/build-prophet-art.cjs). */
const ART_RATIO = 1000 / 864
const PAD = 16

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Seconds as a clock: ١:٢٦:٣٠, or ٤٦:٠٩ under an hour. */
function clock(seconds: number) {
  const t = Math.floor(seconds)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const ss = String(t % 60).padStart(2, '0')
  return toArabicNum(h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`)
}

/** The stories of the prophets, to listen to: a picture card a lesson, and the one left midway on top. */
export default function ProphetsScreen() {
  const player = usePlayer()
  const last = useLastListen((s) => s.entry)
  const current = PROPHET_STORIES.find((p) => p.item.slug === player.current?.slug)
  const resume = current ? undefined : PROPHET_STORIES.find((p) => p.item.slug === last?.item.slug)

  // These run past an hour, so the one left midway carries on from there.
  const play = (story: ProphetStory) => {
    if (story === current) return player.toggle()
    player.play(story.item, PROPHET_AUDIO, story === resume ? last?.position : undefined)
  }

  // One gold button on the page: what is playing, else «كمّل», else the first lesson.
  const gold = current ?? (resume ? undefined : PROPHET_STORIES[0])

  return (
    <CoverListPage
      cover={PROPHETS_ART}
      title={PROPHETS_TITLE}
      meta={`${toArabicNum(PROPHET_STORIES.length)} درسًا بالصوت`}
      note={PROPHETS_READER}
      ListHeaderComponent={
        <View style={s.header}>
          {resume && last ? <ResumeCard story={resume} last={last} onPress={() => play(resume)} /> : null}
        </View>
      }
      data={PROPHET_STORIES}
      keyExtractor={(p) => p.item.slug}
      initialNumToRender={3}
      windowSize={5}
      renderItem={({ item: story, index }) => (
        <Stagger index={Math.min(index, 3)}>
          <StoryCard
            story={story}
            playing={story === current && player.playing}
            gold={story === gold}
            onPress={() => play(story)}
          />
        </Stagger>
      )}
    />
  )
}

/** One lesson: its scene, who it is about, how long, and the button that plays it. */
function StoryCard({ story, playing, gold, onPress }: {
  story: ProphetStory; playing: boolean; gold: boolean; onPress: () => void
}) {
  const { typography, spacing, radius } = useTokens()
  const width = useWindowDimensions().width - PAD * 2
  const height = Math.round(width * ART_RATIO)
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.985} accessibilityLabel={`${story.item.title}، ${clock(story.seconds)}`}>
      <View style={[s.card, { width, height, borderRadius: radius.card, padding: spacing.md + spacing.xs, marginBottom: spacing.md }]}>
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        <Image source={PROPHET_ART[story.item.slug]} style={[s.art, { width, height }]} resizeMode="cover" />
        <Text style={[s.name, { fontFamily: typography.arabicBookBold, fontSize: typography.display }]} numberOfLines={2} adjustsFontSizeToFit>
          {story.name}
        </Text>
        <Text style={[s.quiet, { fontSize: typography.body }]}>{story.greeting}</Text>
        <Text style={[s.line, { fontSize: typography.body, marginTop: spacing.xs }]}>{story.line}</Text>
        <View style={[s.chips, { gap: spacing.sm, marginTop: spacing.sm + spacing.xs }]}>
          <Chip label={clock(story.seconds)} />
          {story.note ? <Chip label={story.note} /> : null}
        </View>
        <View style={[s.actions, { gap: spacing.sm + spacing.xs, marginTop: spacing.md }]}>
          <PlayButton label={playing ? 'إيقاف مؤقت' : 'اسمع القصة'} icon={playing ? 'pause' : 'play'} gold={gold} onPress={onPress} />
          <SaveButton story={story} />
        </View>
      </View>
    </PressableScale>
  )
}

function Chip({ label }: { label: string }) {
  const { typography, radius } = useTokens()
  return (
    <View style={[s.chip, { borderRadius: radius.full }]}>
      <Text style={[s.chipText, { fontSize: typography.caption }]}>{label}</Text>
    </View>
  )
}

function PlayButton({ label, icon, gold, onPress }: { label: string; icon: 'play' | 'pause'; gold: boolean; onPress: () => void }) {
  const { colors, typography, radius } = useTokens()
  const ink = gold ? colors.textOnPrimary : ON_FOG.text
  return (
    <PressableScale onPress={onPress} haptic="Medium" scaleTo={0.96} accessibilityLabel={label}>
      <View
        style={[
          s.play,
          { borderRadius: radius.full },
          gold ? { backgroundColor: colors.primary, borderColor: colors.primary } : s.onPicture,
        ]}
      >
        <Icon name={icon} size={18} color={ink} />
        <Text style={[s.playText, { color: ink, fontSize: typography.body }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

/** «أكمل الاستماع»: the lesson left midway, how far it got, and the button back into it. */
function ResumeCard({ story, last, onPress }: { story: ProphetStory; last: LastListen; onPress: () => void }) {
  const { colors, typography, spacing, radius } = useTokens()
  const glass = useGlass()
  const done = Math.min(1, last.position / last.duration)
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.985} accessibilityLabel={`أكمل الاستماع: ${story.item.title}`}>
      <View style={[s.resume, { borderRadius: radius.card, borderColor: glass.border, padding: spacing.md, gap: spacing.md, marginBottom: spacing.md }]}>
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.card} />
        <Image source={PROPHET_ART[story.item.slug]} style={[s.thumb, { borderRadius: radius.md }]} resizeMode="cover" />
        <View style={s.resumeBody}>
          <Text style={[s.start, { color: colors.textSecondary, fontSize: typography.caption }]}>
            {story.note ? `أكمل الاستماع · ${story.note}` : 'أكمل الاستماع'}
          </Text>
          <Text style={[s.start, { color: colors.textPrimary, fontFamily: typography.arabicBookBold, fontSize: typography.subtitle }]} numberOfLines={1}>
            {story.name}
          </Text>
          <View style={[s.track, { backgroundColor: colors.waveTrack, borderRadius: radius.full }]}>
            <View style={[s.fill, { width: `${done * 100}%`, backgroundColor: colors.textSecondary }]} />
          </View>
          <Text style={[s.start, { color: colors.textSecondary, fontSize: typography.caption }]}>
            {`${clock(last.position)} من ${clock(last.duration)}`}
          </Text>
        </View>
        <View style={[s.resumeBtn, { backgroundColor: colors.primary, borderRadius: radius.full }]}>
          <Text style={[s.playText, { color: colors.textOnPrimary, fontSize: typography.body }]}>كمّل</Text>
        </View>
      </View>
    </PressableScale>
  )
}

/** Saves one lesson to the phone; how far it is while it arrives, and a bin once it is there. */
function SaveButton({ story }: { story: ProphetStory }) {
  const player = usePlayer()
  const { typography, radius } = useTokens()
  if (!canStoreFiles()) return null

  const { item, bytes } = story
  const progress = player.downloading.get(item.slug)
  const saved = player.downloaded.has(item.slug)

  const onPress = () => {
    if (progress != null) return player.cancelDownload(item.slug)
    if (!saved) { void player.download(item); return }
    showAlert('حذف الدرس من الموبايل؟', `«${item.title}» هيفضل متاح تسمعه بالنت، وتقدر تحمّله تاني في أي وقت.`, [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: () => player.removeDownload(item.slug) },
    ])
  }

  const label = progress != null
    ? `إيقاف تحميل ${item.title}`
    : saved ? `حذف ${item.title} من الموبايل` : `تحميل ${item.title}، ${formatBytes(bytes)}`

  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      <View style={[s.save, s.onPicture, { borderRadius: radius.full }]}>
        {/* -1 is a size the server has not said: a stop sign, with no number to give. */}
        {progress != null && progress >= 0 ? (
          <Text style={[s.chipText, { fontSize: typography.caption }]}>{`${toArabicNum(Math.floor(progress * 100))}٪`}</Text>
        ) : (
          <Icon name={progress != null ? 'x' : saved ? 'trash' : 'download'} size={18} color={ON_FOG.text} />
        )}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  header: { paddingTop: 12 },
  card: { overflow: 'hidden', justifyContent: 'flex-end' },
  art: { position: 'absolute', top: 0, start: 0 },
  // On the picture's dark foot the words are light in every theme.
  name: { color: ON_FOG.text, lineHeight: 56, textAlign: 'start', writingDirection: 'rtl' },
  quiet: { color: ON_FOG.muted, lineHeight: 24, textAlign: 'start', writingDirection: 'rtl' },
  line: { color: ON_FOG.text, lineHeight: 24, textAlign: 'start', writingDirection: 'rtl' },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { paddingHorizontal: 12, paddingVertical: 4, backgroundColor: alpha('#FFFFFF', 0.14) },
  chipText: { color: ON_FOG.text, fontWeight: '700' },
  actions: { flexDirection: 'row', alignItems: 'center' },
  play: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 24, borderWidth: 1 },
  playText: { fontWeight: '800' },
  onPicture: { borderColor: alpha('#FFFFFF', 0.55), backgroundColor: alpha('#000000', 0.25) },
  save: { width: 48, height: 48, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  resume: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  thumb: { width: 60, height: 60 },
  resumeBody: { flex: 1, gap: 4 },
  start: { textAlign: 'start', writingDirection: 'rtl' },
  track: { height: 4, overflow: 'hidden', flexDirection: 'row' },
  fill: { height: 4 },
  resumeBtn: { height: 44, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
})
