import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { usePlayer } from '@/contexts/PlayerContext'
import { useProphetPlay } from '@/hooks/useProphetPlay'
import { PROPHET_AUDIO, PROPHET_STORIES, PROPHETS_READER, PROPHETS_TITLE, clock, type ProphetStory } from '@/prophetStories'
import { PROPHET_ART, PROPHET_GLASS } from '@/prophetArt'
import { PROPHETS_ART } from '@/libraryArt'
import { showAlert } from '@/components/AppAlert'
import { CoverListPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { GoldFrame } from '@/components/GoldFrame'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { SeriesHeroActions, useSeriesNote, type AudioSeries } from '@/components/SeriesActions'
import { Stagger } from '@/components/ui'
import { FOG_GLASS, FOG_GOLD, ON_FOG, useFogPalette } from '@/components/ui/FogScope'
import { formatBytes } from '@/services/offlineAudio'
import { canStoreFiles } from '@/services/storage'
import type { LastListen } from '@/store/lastListen'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const PAD = 16
const GAP = 12
const COLUMNS = 2
/** The pictures' own shape, so a card shows the whole of one. */
const CARD_RATIO = 4 / 3
/** The button back into the lesson left midway. */
const BUTTON = 42
/** A card's three buttons are small on the picture, and take a finger a little past their edge. */
const CARD_BUTTON = 32
const CARD_ICON = 15

const BYTES = new Map(PROPHET_STORIES.map((p) => [p.item.slug, p.bytes]))
const SERIES: AudioSeries = { id: 'prophets', items: PROPHET_AUDIO, bytesOf: (slug) => BYTES.get(slug) ?? 0 }

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Which part a card is, where a name has more than one: Musa's three would otherwise look the same. */
const PART = new Map(PROPHET_STORIES.flatMap((p) => {
  const parts = PROPHET_STORIES.filter((o) => o.name === p.name)
  return parts.length > 1 ? [[p.item.slug, parts.indexOf(p) + 1] as const] : []
}))

/** The stories of the prophets, to read and to listen to: picture cards two by two, and the one left midway on top. */
export default function ProphetsScreen() {
  const router = useRouter()
  const { play, current, playing, resume, last } = useProphetPlay()
  const note = useSeriesNote(SERIES, PROPHETS_READER)

  return (
    <CoverListPage
      cover={PROPHETS_ART}
      title={PROPHETS_TITLE}
      meta={`${toArabicNum(PROPHET_STORIES.length)} قصة · قراءة وصوت`}
      note={note}
      right={<SeriesHeroActions series={SERIES} />}
      buttons={GOLD_BUTTONS}
      pinned={<GoldRule />}
      ListHeaderComponent={
        <View style={s.header}>
          {resume && last ? <ResumeCard story={resume} last={last} onPress={() => play(resume)} /> : null}
        </View>
      }
      data={PROPHET_STORIES}
      keyExtractor={(p) => p.item.slug}
      numColumns={COLUMNS}
      columnWrapperStyle={s.columns}
      initialNumToRender={3}
      windowSize={5}
      renderItem={({ item: story, index }) => (
        <Stagger index={Math.min(index, 3)}>
          <StoryCard
            story={story}
            active={story === current}
            playing={story === current && playing}
            onPlay={() => play(story)}
            onRead={() => router.push(`/prophets/${story.file}` as never)}
          />
        </Stagger>
      )}
    />
  )
}

/** The fine gold line the cover ends on, fading out at both ends. */
function GoldRule() {
  return <LinearGradient colors={['transparent', FOG_GOLD.mid, 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.rule} pointerEvents="none" />
}

/**
 * One lesson, in a gilt frame: its whole scene, going to frosted glass down to the foot, and on it
 * the prophet's name, how long it is, and as small icons the ways in:
 * to hear it, read it, keep it.
 */
function StoryCard({ story, active, playing, onPlay, onRead }: {
  story: ProphetStory; active: boolean; playing: boolean; onPlay: () => void; onRead: () => void
}) {
  const { typography, spacing, radius } = useTokens()
  const width = Math.floor((useWindowDimensions().width - PAD * 2 - GAP * (COLUMNS - 1)) / COLUMNS)
  const height = Math.round(width * CARD_RATIO)
  // A name of three goes smaller, to stay on its line.
  const long = story.name.length > 12
  const part = PART.get(story.item.slug)
  return (
    <PressableScale onPress={onRead} haptic="Light" scaleTo={0.98} accessibilityLabel={`اقرا ${story.item.title}، ${clock(story.seconds)}`}>
      <View style={[s.card, { width, height, borderRadius: radius.card, marginBottom: GAP }, active && s.lit]}>
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        <Image source={PROPHET_ART[story.item.slug]} style={[s.art, { width, height }]} resizeMode="cover" />
        {/* Laid exactly over the picture, so the scene runs on behind the glass. */}
        <Image source={PROPHET_GLASS[story.item.slug]} style={[s.art, { width, height }]} resizeMode="cover" />
        <GoldFrame width={width} height={height} radius={radius.card} lit={active} />
        {part ? (
          <View style={[s.part, { top: spacing.lg, start: spacing.lg, borderRadius: radius.full }]}>
            <Text style={[s.partNum, { fontSize: typography.caption }]}>{toArabicNum(part)}</Text>
          </View>
        ) : null}
        <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.sm }}>
          <View style={{ paddingHorizontal: spacing.xs }}>
            <Text style={[s.name, { fontFamily: typography.arabicBookBold, fontSize: long ? typography.subtitle : typography.title }]} numberOfLines={1} adjustsFontSizeToFit>
              {story.name}
            </Text>
            <Text style={[s.quiet, { fontSize: typography.caption }]} numberOfLines={1} adjustsFontSizeToFit>
              {`${clock(story.seconds)} · ${story.greeting}`}
            </Text>
          </View>
          <View style={s.actions}>
            <GlassIcon
              icon={playing ? 'pause' : 'play'} gold onPress={onPlay}
              label={playing ? `إيقاف ${story.item.title}` : `اسمع ${story.item.title}`}
            />
            <GlassIcon icon="book" onPress={onRead} label={`اقرا ${story.item.title}`} />
            <SaveButton story={story} />
          </View>
        </View>
      </View>
    </PressableScale>
  )
}

/**
 * A button on a picture, as a gold icon on a round pane of glass; `gold`
 * makes it solid gold, for the one that plays. Drawn, not blurred: forty live
 * blurs would cost a cheap phone its scrolling.
 */
function GlassIcon({ icon, text, gold = false, label, onPress }: {
  icon: React.ComponentProps<typeof Icon>['name']
  /** Said in the icon's place: how far a download is. */
  text?: string
  gold?: boolean; label: string; onPress: () => void
}) {
  const { typography, spacing } = useTokens()
  const size = CARD_BUTTON
  const ink = gold ? ON_FOG.text : FOG_GOLD.light
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9} accessibilityLabel={label}>
      <View style={{ padding: spacing.xs }}>
        <View style={[s.glass, { width: size, height: size, borderRadius: size / 2, borderColor: gold ? FOG_GOLD.light : FOG_GLASS.rim }]}>
          {gold
            ? <LinearGradient colors={[FOG_GOLD.mid, FOG_GOLD.deep]} style={StyleSheet.absoluteFill} />
            : <GlassLayers fill={FOG_GLASS.fill} shine={FOG_GLASS.fill} r={size / 2} />}
          {text
            ? <Text style={[s.percent, { color: ink, fontSize: typography.caption }]} numberOfLines={1} adjustsFontSizeToFit>{text}</Text>
            : <Icon name={icon} size={CARD_ICON} color={ink} />}
        </View>
      </View>
    </PressableScale>
  )
}

/** «أكمل الاستماع»: the lesson left midway, how far it got, and the button back into it. */
function ResumeCard({ story, last, onPress }: { story: ProphetStory; last: LastListen; onPress: () => void }) {
  const { colors, typography, spacing, radius } = useTokens()
  const glass = useGlass()
  const { FOG_GLASS: pane } = useFogPalette()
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
        <View style={[s.glass, s.resumeBtn, { borderColor: pane.onRim }]}>
          <GlassLayers fill={pane.onFill} shine={glass.shine} r={BUTTON / 2} />
          <Icon name="play" size={18} color={colors.primary} />
        </View>
      </View>
    </PressableScale>
  )
}

/** Saves one lesson to the phone; how far it is while it arrives, and a gold ✓ once it is there. */
function SaveButton({ story }: { story: ProphetStory }) {
  const player = usePlayer()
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
    <GlassIcon
      icon={progress != null ? 'x' : saved ? 'check' : 'download'}
      // -1 is a size the server has not said: a stop sign, with no number to give.
      text={progress != null && progress >= 0 ? `${toArabicNum(Math.floor(progress * 100))}٪` : undefined}
      label={label}
      onPress={onPress}
    />
  )
}

/** The cover's round buttons, ringed in gold. */
const GOLD_BUTTONS = { bg: alpha('#000000', 0.4), fg: FOG_GOLD.light, border: FOG_GOLD.mid }

/** Behind a part's number, up on the bright sky. */
const PART_FILL = alpha('#000000', 0.4)

const s = StyleSheet.create({
  header: { paddingTop: 12 },
  rule: { height: 1 },
  card: { overflow: 'hidden', justifyContent: 'flex-end' },
  // The one playing glows.
  lit: { boxShadow: `0px 0px 14px ${FOG_GOLD.glow}` },
  art: { position: 'absolute', top: 0, start: 0 },
  // On the glass the words are light in every theme.
  name: { color: ON_FOG.text, lineHeight: 36, textAlign: 'start', writingDirection: 'rtl' },
  quiet: { color: ON_FOG.text, lineHeight: 18, textAlign: 'start', writingDirection: 'rtl' },
  part: { position: 'absolute', width: 24, height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: PART_FILL },
  partNum: { color: ON_FOG.text, fontWeight: '700' },
  columns: { gap: GAP },
  actions: { flexDirection: 'row', alignItems: 'center' },
  glass: { overflow: 'hidden', borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  percent: { fontWeight: '700' },
  resume: { overflow: 'hidden', flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  thumb: { width: 60, height: 60 },
  resumeBody: { flex: 1, gap: 4 },
  start: { textAlign: 'start', writingDirection: 'rtl' },
  track: { height: 4, overflow: 'hidden', flexDirection: 'row' },
  fill: { height: 4 },
  resumeBtn: { width: BUTTON, height: BUTTON, borderRadius: BUTTON / 2 },
})
