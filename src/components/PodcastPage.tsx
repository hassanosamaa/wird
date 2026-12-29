import React from 'react'
import { FlatList, Image, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { AudioItem } from '@/data'
import type { useSeriesPlay } from '@/hooks/useSeriesPlay'
import { FogScreen } from '@/components/CoverPage'
import { SaveButton } from '@/components/EpisodesPage'
import { Icon } from '@/components/Icons'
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
 * A podcast's page: its artwork whole, who presents it, and one button that
 * carries on from where the listener stopped. Under them the episodes as
 * light rows, each with its number, its name, and a pill saying how long it
 * is, or how much of it is left.
 */
export function PodcastPage({ series, playing: { play, at, reached, isPlaying }, secondsOf, cover, title, host, count, done, onToggleDone }: {
  series: AudioSeries
  /** The series' own hook, as called by its page. */
  playing: ReturnType<typeof useSeriesPlay>
  /** The length of one episode. */
  secondsOf: (slug: string) => number
  cover: ImageSourcePropType
  title: string
  host: string
  /** How many there are, in words: «١٠ حلقات». */
  count: string
  /** The episodes marked done, by slug. */
  done: Done
  onToggleDone: (slug: string) => void
}) {
  const { colors, spacing, radius, typography } = useTokens()
  const { ON_FOG } = useFogPalette()
  const insets = useSafeAreaInsets()
  const win = useWindowDimensions()
  const note = useSeriesNote(series, '')
  const { items } = series

  const artW = Math.min(win.width - spacing.lg * 2, 480)
  const total = items.reduce((sum, it) => sum + secondsOf(it.slug), 0)

  const finished = items.filter((it) => done[it.slug] != null).length

  // The episode the button plays: the one reached, or the next one not done.
  const next = nextEpisode(items, at, !!reached?.done, !!at && isPlaying(at), done) ?? items[0]
  const midway = at === next && reached && !reached.done && reached.seconds >= 1 ? reached : null
  const on = isPlaying(next)
  const leftOf = (seconds: number, item: AudioItem) => `باقي ${minutes(secondsOf(item.slug) - seconds)}`
  const buttonText = `${on ? 'إيقاف' : midway ? 'كمّل' : 'شغّل'} الحلقة ${toArabicNum(next.order)}`

  const header = (
    <View style={{ alignItems: 'center', paddingBottom: spacing.lg }}>
      <Image
        source={cover}
        style={{ width: artW, height: Math.round(artW * 9 / 16), borderRadius: radius.card }}
        resizeMode="cover"
      />
      <Text style={[s.centred, { color: ON_FOG.text, fontFamily: typography.arabicUIBold, fontSize: typography.title, lineHeight: typography.title * 1.6, marginTop: spacing.md }]}>
        {title}
      </Text>
      <View style={[s.line, { gap: spacing.xs }]}>
        <Icon name="mic" size={typography.bodyLarge} color={colors.primary} />
        <Text style={{ color: ON_FOG.text, fontFamily: typography.arabicUI, fontSize: typography.body, lineHeight: typography.body * 1.8 }}>{host}</Text>
      </View>
      <Text style={[s.centred, { color: ON_FOG.muted, fontFamily: typography.arabicUI, fontSize: typography.caption, lineHeight: typography.caption * 1.8 }]}>
        {`${count} · حوالي ${hours(total)}${finished ? ` · خلّصت ${finished === items.length ? 'كلها' : toArabicNum(finished)}` : ''}`}
      </Text>
      {note ? (
        <Text style={[s.centred, { color: ON_FOG.muted, fontFamily: typography.arabicUI, fontSize: typography.caption, lineHeight: typography.caption * 1.8 }]}>
          {note}
        </Text>
      ) : null}

      <PressableScale
        onPress={() => play(next)}
        haptic="Medium"
        accessibilityLabel={`${buttonText}، ${next.title}`}
        style={{ alignSelf: 'stretch', marginTop: spacing.md }}
      >
        <View style={[s.main, { backgroundColor: colors.primary, borderRadius: radius.full, gap: spacing.sm, paddingHorizontal: spacing.lg }]}>
          <Icon name={on ? 'pause' : 'play'} size={typography.title} color={colors.textOnPrimary} />
          <Text style={{ color: colors.textOnPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.bodyLarge }}>
            {buttonText}
          </Text>
        </View>
      </PressableScale>
      <Text
        style={[s.centred, { color: ON_FOG.muted, fontFamily: typography.arabicUI, fontSize: typography.caption, lineHeight: typography.caption * 1.8, marginTop: spacing.sm }]}
        numberOfLines={1}
      >
        {midway ? `${next.title} · ${leftOf(midway.seconds, next)}` : next.title}
      </Text>
    </View>
  )

  return (
    <FogScreen cover={cover}>
      <View style={[s.page, { paddingTop: insets.top }]}>
        <ScreenHeader title="" right={<SeriesHeroActions series={series} />} />
        <FlatList
          style={s.page}
          data={items}
          keyExtractor={(it) => it.slug}
          ListHeaderComponent={header}
          showsVerticalScrollIndicator={false}
          // Room at the end for the player bar.
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 200 }}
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
                />
              </Stagger>
            )
          }}
        />
      </View>
    </FogScreen>
  )
}

function EpisodeRow({ item, bytes, playing, here, share, time, over, onPress, onToggle }: {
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
    </View>
  )
}

const s = StyleSheet.create({
  page: { flex: 1 },
  centred: { textAlign: 'center', writingDirection: 'rtl' },
  // The app forces RTL, where 'left' is the side a line starts on.
  start: { textAlign: 'left', writingDirection: 'rtl' },
  line: { flexDirection: 'row', alignItems: 'center' },
  main: { height: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  done: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  box: { width: 24, height: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pill: { height: 40, flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  track: { width: 48, height: 4, overflow: 'hidden' },
})
