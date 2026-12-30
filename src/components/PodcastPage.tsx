import React from 'react'
import { StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { AudioItem } from '@/data'
import type { useSeriesPlay } from '@/hooks/useSeriesPlay'
import { FogScreen } from '@/components/CoverPage'
import { SaveButton } from '@/components/EpisodesPage'
import { Icon } from '@/components/Icons'
import { HERO_ACTION, PlaylistPage } from '@/components/Playlist'
import { PressableScale } from '@/components/PressableScale'
import { SeriesHeroActions, useSeriesNote, type AudioSeries } from '@/components/SeriesActions'
import { ScreenHeader, Stagger, useFogPalette } from '@/components/ui'
import { nextEpisode, type Done } from '@/store/habibDone'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const minutes = (seconds: number) => `${toArabicNum(Math.max(1, Math.round(seconds / 60)))} د`

/** Hours in words: Arabic has a dual, and counts three to ten in the plural. */
function hours(seconds: number) {
  const n = Math.max(1, Math.round(seconds / 3600))
  return n === 1 ? 'ساعة' : n === 2 ? 'ساعتين' : `${toArabicNum(n)} ${n <= 10 ? 'ساعات' : 'ساعة'}`
}

/**
 * A podcast's page: its artwork across the top with its name and presenter
 * over it, staying there as the episodes pass under it, and across from the
 * name a round play button that carries on from where the listener stopped. Under it the episodes as
 * light rows, each with its number, its name, and a pill saying how long it
 * is, or how much of it is left.
 */
export function PodcastPage({ series, playing: { play, at, reached, isPlaying }, secondsOf, cover, art, title, host, count, done, onToggleDone, under }: {
  series: AudioSeries
  /** The series' own hook, as called by its page. */
  playing: ReturnType<typeof useSeriesPlay>
  /** The length of one episode. */
  secondsOf: (slug: string) => number
  cover: ImageSourcePropType
  /** The cover's picture moving, in the still one's place (see PlaylistPage's `heroArt`). */
  art?: (width: number, height: number) => React.ReactNode
  title: string
  host: string
  /** How many there are, in words: «١٠ حلقات». */
  count: string
  /** The episodes marked done, by slug. */
  done: Done
  onToggleDone: (slug: string) => void
  /** What the podcast adds under an episode's row. */
  under?: (item: AudioItem) => React.ReactNode
}) {
  const { colors, spacing, radius, typography } = useTokens()
  const { ON_FOG } = useFogPalette()
  const insets = useSafeAreaInsets()
  const note = useSeriesNote(series, '')
  const { items } = series

  const total = items.reduce((sum, it) => sum + secondsOf(it.slug), 0)

  const finished = items.filter((it) => done[it.slug] != null).length

  // The episode the button plays: the one reached, or the next one not done.
  const next = nextEpisode(items, at, !!reached?.done, !!at && isPlaying(at), done) ?? items[0]
  const midway = at === next && reached && !reached.done && reached.seconds >= 1 ? reached : null
  const on = isPlaying(next)
  const leftOf = (seconds: number, item: AudioItem) => `باقي ${minutes(secondsOf(item.slug) - seconds)}`
  const buttonText = `${on ? 'إيقاف' : midway ? 'كمّل' : 'شغّل'} الحلقة ${toArabicNum(next.order)}`

  // One line only, so the name stays clear of the back button once the cover has slid up:
  // the length gives way to the downloads when there are any to tell of.
  const about = [
    finished ? `خلّصت ${finished === items.length ? 'كلها' : toArabicNum(finished)}` : null,
    note || `حوالي ${hours(total)}`,
  ].filter(Boolean).join(' · ')

  // On the cover, so it stays in reach once the cover has slid up.
  const playButton = (
    <PressableScale onPress={() => play(next)} haptic="Medium" scaleTo={0.92} accessibilityLabel={`${buttonText}، ${next.title}`}>
      <View style={[s.main, { backgroundColor: colors.primary, borderRadius: radius.full }]}>
        <Icon name={on ? 'pause' : 'play'} size={26} color={colors.textOnPrimary} />
      </View>
    </PressableScale>
  )

  // What the button plays, now that it is an icon alone.
  const header = (
    <Text
      style={[s.start, { color: ON_FOG.muted, fontFamily: typography.arabicUI, fontSize: typography.caption, lineHeight: typography.caption * 1.8, marginTop: spacing.sm, marginBottom: spacing.md }]}
      numberOfLines={1}
    >
      {[`الحلقة ${toArabicNum(next.order)}`, midway ? leftOf(midway.seconds, next) : null, next.title].filter(Boolean).join(' · ')}
    </Text>
  )

  return (
    <FogScreen cover={cover}>
      <View style={s.page}>
        <PlaylistPage
          cover={cover}
          heroArt={art}
          fog
          title={title}
          meta={`${host} · ${count}`}
          note={about}
          heroAction={playButton}
          data={items}
          keyExtractor={(it) => it.slug}
          ListHeaderComponent={header}
          showsVerticalScrollIndicator={false}
          // Room at the end for the player bar.
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 200 }}
          renderItem={({ item, index }) => {
            const over = done[item.slug] != null
            // How far into it, while that still matters: not once it is done, unless it is on again.
            const mid = at?.slug === item.slug && reached && (!over || isPlaying(item)) ? reached : null
            return (
              <Stagger index={Math.min(index, 8)}>
                <EpisodeRow
                  item={item}
                  bytes={series.bytesOf(item.slug)}
                  playing={isPlaying(item)}
                  here={at?.slug === item.slug && (!over || isPlaying(item))}
                  share={mid && (mid.done || mid.seconds >= 1) ? mid.share : null}
                  time={mid?.done ? 'سمعتها' : mid && mid.seconds >= 1 ? leftOf(mid.seconds, item) : minutes(secondsOf(item.slug))}
                  over={over}
                  onPress={() => play(item)}
                  onToggle={() => onToggleDone(item.slug)}
                  under={under?.(item)}
                />
              </Stagger>
            )
          }}
        />
        <ScreenHeader style={[s.floating, { top: insets.top }]} title="" right={<SeriesHeroActions series={series} />} />
      </View>
    </FogScreen>
  )
}

function EpisodeRow({ item, bytes, playing, here, share, time, over, onPress, onToggle, under }: {
  item: AudioItem
  bytes: number
  playing: boolean
  /** The episode the listener is at. */
  here: boolean
  /** How much of it was heard, 0 to 1; null when there is nothing to show. */
  share: number | null
  /** What the pill says: its length, or what is left. */
  time: string
  /** Marked done. */
  over: boolean
  onPress: () => void
  onToggle: () => void
  under?: React.ReactNode
}) {
  const { colors, spacing, radius, typography } = useTokens()
  const { dark, ON_FOG, FOG_GLASS } = useFogPalette()
  return (
    <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: dark ? FOG_GLASS.fill : colors.border, paddingVertical: spacing.md }}>
      <View style={s.foot}>
        <Text style={[s.start, { color: here ? colors.primary : ON_FOG.muted, fontFamily: typography.arabicUI, fontSize: typography.caption, lineHeight: typography.caption * 1.8 }]}>
          {`الحلقة ${toArabicNum(item.order)}`}
        </Text>
        <PressableScale
          onPress={onToggle}
          haptic="Light"
          scaleTo={0.95}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: over }}
          accessibilityLabel={`خلّصت الحلقة ${toArabicNum(item.order)}`}
        >
          <View style={[s.done, { gap: spacing.sm, paddingStart: spacing.md }]}>
            <Text style={{ color: over ? colors.primary : ON_FOG.muted, fontFamily: typography.arabicUI, fontSize: typography.caption }}>خلّصتها</Text>
            <View style={[s.box, { borderRadius: radius.full, borderColor: over ? colors.primary : ON_FOG.muted }]}>
              {over ? <Icon name="check" size={typography.caption} color={colors.primary} /> : null}
            </View>
          </View>
        </PressableScale>
      </View>
      <PressableScale onPress={onPress} scaleTo={0.985} accessibilityLabel={`${playing ? 'إيقاف' : 'تشغيل'} الحلقة ${toArabicNum(item.order)}، ${item.title}، ${time}`}>
        <Text style={[s.start, { color: over && !here ? ON_FOG.muted : ON_FOG.text, fontFamily: typography.arabicUIBold, fontSize: typography.bodyLarge, lineHeight: typography.bodyLarge * 1.7 }]}>
          {item.title}
        </Text>
      </PressableScale>
      <View style={[s.foot, { marginTop: spacing.sm }]}>
        <PressableScale onPress={onPress} accessibilityLabel={`${playing ? 'إيقاف' : 'تشغيل'} ${item.title}`}>
          <View
            style={[s.pill, {
              gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.full,
              backgroundColor: here ? FOG_GLASS.onFill : FOG_GLASS.fill, borderColor: here ? FOG_GLASS.onRim : FOG_GLASS.rim,
            }]}
          >
            <Icon name={playing ? 'pause' : 'play'} size={typography.body} color={here ? colors.primary : ON_FOG.text} />
            {share != null ? (
              <View style={[s.track, { borderRadius: radius.full, backgroundColor: FOG_GLASS.rim }]}>
                <View style={{ height: '100%', width: `${Math.max(0, Math.min(1, share)) * 100}%`, backgroundColor: colors.primary }} />
              </View>
            ) : null}
            <Text style={{ color: ON_FOG.text, fontFamily: typography.arabicUI, fontSize: typography.ayahNumber }}>{time}</Text>
          </View>
        </PressableScale>
        <SaveButton item={item} bytes={bytes} color={ON_FOG.muted} />
      </View>
      {under}
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1 },
  floating: { position: 'absolute', start: 0, end: 0, zIndex: 10 },
  // The app forces RTL, where 'left' is the side a line starts on.
  start: { textAlign: 'left', writingDirection: 'rtl' },
  main: { width: HERO_ACTION, height: HERO_ACTION, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  done: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  box: { width: 24, height: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pill: { height: 40, flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  track: { width: 48, height: 4, overflow: 'hidden' },
})
