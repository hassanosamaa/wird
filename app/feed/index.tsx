import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated, FlatList, Image, RefreshControl, ScrollView, StyleSheet, Text, View, type ImageSourcePropType,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { GlassScope, Screen } from '@/components/ui'
import { CoverBackdrop, READING_COVER, useGlass } from '@/components/CoverPage'
import { useReducedMotion } from 'react-native-reanimated'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { PostCard } from '@/components/feed/PostCard'
import { usePlayer } from '@/contexts/PlayerContext'
import { useTokens } from '@/theme/ThemeProvider'
import { typography as type } from '@/theme/tokens'
import { useTajweedPack } from '@/services/tajweedAudio'
import { useFeedVoice } from '@/feed/useFeedVoice'
import { buildPage, dayKey, KINDS, type Post, type PostKind } from '@/feed/feed'
import type { AudioItem } from '@/data'
import type { DownloadedItem } from '@/store/downloads'

const LOGO = require('../../assets/logo-mark.png')

const toArabicNum = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

/** A download, as the player plays it — the same as the downloads page builds it. */
function toAudioItem(d: DownloadedItem): AudioItem {
  return {
    slug: d.id, title: d.title, sheikh: d.reciterName ?? '', category: 'quran', parentId: '',
    order: d.surahId ?? 0, duration: '--:--', size: String(Math.round(d.size / (1024 * 1024))),
    description: '', published: true, version: 1, url: d.localUri,
  }
}

/**
 * When a post went up, by its place in the feed: the first ones minutes
 * ago, then an hour, then hours — never further back than this morning.
 */
function agoFor(index: number, now: Date): string {
  const minutes = index === 0 ? 12 : index === 1 ? 40 : 60 * (index - 1)
  const sinceMidnight = now.getHours() * 60 + now.getMinutes()
  if (minutes > sinceMidnight) return 'النهارده'
  if (minutes < 60) return `منذ ${toArabicNum(minutes)} دقيقة`
  const h = Math.round(minutes / 60)
  if (h === 1) return 'منذ ساعة'
  if (h === 2) return 'منذ ساعتين'
  return `منذ ${toArabicNum(h)} ${h <= 10 ? 'ساعات' : 'ساعة'}`
}

/** «الاثنين ٢١ ديسمبر · ٧ جمادى الآخرة ١٤٤٨هـ». The Hijri half is left off where the phone cannot reckon it. */
function todayLine(now: Date): string {
  const greg = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  try {
    const hijri = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' })
      .format(now)
      .replace(/\s*هـ$/, '')
    return `${greg} · ${hijri}هـ`
  } catch {
    return greg
  }
}

/**
 * «النهارده»: the day's posts, opened from the app's mark over the middle
 * of the tab bar, laid out as a Facebook page.
 *
 * Every post is drawn from the app itself (see `src/feed/feed.ts`): a new
 * set each day, the same set all day; at the end of the list the next page
 * is drawn. The stories along the top narrow it to one kind.
 */
export default function FeedScreen() {
  const { colors, spacing } = useTokens()
  const insets = useSafeAreaInsets()
  const player = usePlayer()
  const navigation = useNavigation()
  const list = useRef<FlatList<Post>>(null)

  const [only, setOnly] = useState<PostKind | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(false)
  const [ended, setEnded] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const now = useMemo(() => new Date(), [posts.length === 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // Kept in refs so a page drawn for an older filter or day is dropped when it lands.
  const day = useRef(dayKey())
  const page = useRef(0)
  const seen = useRef(new Set<string>())
  const run = useRef(0)
  const busy = useRef(false)
  const endedRef = useRef(false)
  /** How many times the page was pulled down today: each pull draws a fresh feed. */
  const pulls = useRef(0)

  const pauseMain = useCallback(() => {
    if (player.playing) player.toggle()
  }, [player])
  const voice = useFeedVoice(pauseMain)

  /** Back to an empty feed. A pull keeps what was seen, so the fresh feed does not repeat it. */
  const reset = useCallback((keepSeen = false) => {
    useTajweedPack.getState().refresh()
    run.current += 1
    busy.current = false
    if (day.current !== dayKey()) pulls.current = 0
    day.current = dayKey()
    page.current = 0
    if (!keepSeen) seen.current = new Set()
    voice.stop()
    setLoading(false)
    // A pull leaves the old posts up until the new ones land in their place.
    if (!keepSeen) setPosts([])
    endedRef.current = false
    setEnded(false)
  }, [voice.stop]) // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(async () => {
    if (busy.current || endedRef.current) return
    busy.current = true
    setLoading(true)
    const mine = run.current
    const seed = pulls.current ? `${day.current}#${pulls.current}` : day.current
    // The loader is given a moment to be seen, as a feed's is, rather than flashing.
    const [next] = await Promise.all([
      buildPage(seed, page.current, seen.current, only ?? undefined),
      new Promise((res) => setTimeout(res, 700)),
    ])
    if (mine !== run.current) return
    setRefreshing(false)
    const first = page.current === 0
    page.current += 1
    setPosts((p) => (first ? next : [...p, ...next]))
    if (first) list.current?.scrollToOffset({ offset: 0, animated: false })
    // A kind with nothing left to draw (every hadith already shown, say) stops asking.
    if (!next.length) { endedRef.current = true; setEnded(true) }
    busy.current = false
    setLoading(false)
  }, [only])

  // A fresh start whenever the filter changes.
  useEffect(() => reset(), [only]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Pulled down: a new feed for today, drawn with a new seed, the loader turning until it lands. */
  const onRefresh = useCallback(() => {
    pulls.current += 1
    setRefreshing(true)
    reset(true)
    loadMore()
  }, [reset, loadMore])

  useEffect(() => {
    if (!posts.length && !ended) loadMore()
  }, [posts.length, ended, loadMore])

  // A new day since the feed was drawn: draw it again.
  useEffect(() => {
    const focus = (navigation as unknown as { addListener: (e: string, f: () => void) => () => void })
      .addListener('focus', () => { if (day.current !== dayKey()) reset() })
    return focus
  }, [navigation, reset])

  const onPlay = useCallback((post: Post) => {
    const a = post.audio
    if (!a) return
    if (a.type === 'clip') {
      if (voice.playing === post.id) voice.stop()
      else voice.play(post.id, a.uri)
      return
    }
    voice.stop()
    if (player.current?.slug === a.item.id) player.toggle()
    else player.play(toAudioItem(a.item))
  }, [voice, player])

  const header = (
    <View style={{ gap: spacing.md }}>
      <DateBar line={todayLine(now)} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.md }}
      >
        <Story label="الكل" art={LOGO} icon="home" active={only === null} onPress={() => setOnly(null)} />
        {KINDS.map((k) => (
          <Story
            key={k.kind}
            label={k.label}
            art={k.art}
            icon={k.icon}
            active={only === k.kind}
            onPress={() => setOnly(only === k.kind ? null : k.kind)}
          />
        ))}
      </ScrollView>
      {/* The same rule as between posts: the stories above, the feed below. */}
      <PostRule />
    </View>
  )

  return (
    // The notifications page's ground: the reading picture blurred under the
    // fog. The posts lie straight on it, a rule between each, with no header
    // over them: the system back gesture leaves the page.
    <GlassScope.Provider value>
    <Screen pattern={false} backdrop={<CoverBackdrop cover={READING_COVER} />}>
      <FlatList
        ref={list}
        data={posts}
        keyExtractor={(p) => p.id}
        renderItem={({ item, index }) => {
          const a = item.audio
          const playing = a?.type === 'clip'
            ? voice.playing === item.id
            : a?.type === 'track' && player.current?.slug === a.item.id && player.playing
          return (
            <PostCard
              post={item}
              ago={agoFor(index, now)}
              playing={!!playing}
              progress={a?.type === 'clip' ? voice.progress : player.progress}
              onPlay={onPlay}
            />
          )
        }}
        ItemSeparatorComponent={PostRule}
        ListHeaderComponent={header}
        ListFooterComponent={
          loading && !refreshing ? (
            <SpringLoader />
          ) : ended ? (
            <Text style={[s.end, { color: colors.textSecondary }]}>
              {posts.length ? 'خلّصت بوستات النهارده من النوع ده — بكرة فيه جديد' : 'مفيش حاجة من النوع ده على تليفونك لسه'}
            </Text>
          ) : undefined
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
            progressBackgroundColor={colors.surfaceSolid}
          />
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + (player.current ? 130 : 24) }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        windowSize={7}
      />
    </Screen>
    </GlassScope.Provider>
  )
}

/**
 * The loader at the foot of the feed while the next posts are drawn: three
 * dots springing up one after another, and a line saying what is coming.
 * Still dots where the reader has asked for less motion.
 */
function SpringLoader() {
  const { colors, typography, spacing } = useTokens()
  const reduced = useReducedMotion()
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current
  useEffect(() => {
    if (reduced) return
    const jump = (v: Animated.Value) =>
      Animated.sequence([
        Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 14 }),
        Animated.spring(v, { toValue: 0, useNativeDriver: true, speed: 14, bounciness: 8 }),
      ])
    const loop = Animated.loop(Animated.stagger(140, dots.map(jump)))
    loop.start()
    return () => loop.stop()
  }, [dots, reduced])
  return (
    <View style={[s.loader, { marginVertical: spacing.lg }]}>
      <View style={s.loaderDots}>
        {dots.map((v, i) => (
          <Animated.View
            key={i}
            style={[
              s.loaderDot,
              {
                backgroundColor: colors.primary,
                opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
                transform: [
                  { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) },
                  { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) },
                ],
              },
            ]}
          />
        ))}
      </View>
      <Text style={[s.loaderText, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
        بنجهّزلك بوستات جديدة…
      </Text>
    </View>
  )
}

/** The rule between one post and the next, across the whole width, as on Facebook. */
function PostRule() {
  const { colors } = useTokens()
  return <View style={[s.rule, { backgroundColor: colors.borderStrong }]} />
}

/** «اليوم: …» — the day in both calendars, in a strip of its own. */
function DateBar({ line }: { line: string }) {
  const { colors, typography, spacing } = useTokens()
  return (
    // No ground of its own: the day's line lies straight on the page.
    <View style={[s.date, { marginHorizontal: spacing.md, marginTop: spacing.md }]}>
      <Ionicons name="calendar-outline" size={18} color={colors.secondary} />
      <Text numberOfLines={1} style={[s.dateText, { color: colors.textPrimary, fontFamily: typography.arabicUI }]}>
        <Text style={{ color: colors.secondary, fontFamily: typography.arabicUIBold }}>اليوم: </Text>
        {line}
      </Text>
    </View>
  )
}

/** One card in the strip, as a story is on Facebook: picture, ring, name. */
function Story({
  label, art, icon, active, onPress,
}: {
  label: string
  art: ImageSourcePropType
  icon: IconName
  active: boolean
  onPress: () => void
}) {
  const { colors, typography, radius } = useTokens()
  const glass = useGlass()
  // The card takes the picture's own proportions, so the whole of it fills
  // the card: nothing cut, nothing left empty around it.
  const size = Image.resolveAssetSource(art)
  const ratio = size?.width && size?.height ? size.width / size.height : 2 / 3
  const width = Math.round(Math.min(STORY_H * 1.6, Math.max(STORY_H * 0.5, STORY_H * ratio)))
  return (
    <PressableScale onPress={onPress} scaleTo={0.94} haptic="Light">
      <View
        style={[
          s.story,
          { width },
          { borderRadius: radius.lg, borderColor: active ? colors.primary : glass.border, backgroundColor: glass.fill },
        ]}
      >
        {/* The whole picture, contained in a card of its own shape. */}
        <Image source={art} style={StyleSheet.absoluteFill} resizeMode="contain" />
        <LinearGradient colors={['transparent', 'transparent', 'rgba(0,0,0,0.8)']} style={StyleSheet.absoluteFill} />
        <View style={[s.storyRing, { borderColor: active ? colors.primary : colors.borderControl, backgroundColor: colors.surfaceSolid }]}>
          <Icon name={icon} size={16} color={active ? colors.primary : colors.textPrimary} />
        </View>
        <Text numberOfLines={2} style={[s.storyLabel, { fontFamily: typography.arabicUIBold }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

/** The stories' height; each one's width follows its picture. */
const STORY_H = 150

const s = StyleSheet.create({
  rule: { height: 1, marginVertical: 14 },
  loader: { alignItems: 'center', gap: 10 },
  loaderDots: { flexDirection: 'row', gap: 8, height: 24, alignItems: 'flex-end' },
  loaderDot: { width: 10, height: 10, borderRadius: 5 },
  loaderText: { fontSize: type.caption },
  date: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 4 },
  dateText: { flex: 1, fontSize: type.ayahNumber, textAlign: 'left' },
  end: { textAlign: 'center', marginVertical: 24, fontSize: type.caption, paddingHorizontal: 24 },
  story: { height: STORY_H, overflow: 'hidden', borderWidth: 2, justifyContent: 'flex-end', padding: 8 },
  storyRing: {
    position: 'absolute', top: 8, start: 8, width: 32, height: 32, borderRadius: 16, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  storyLabel: { color: '#FFFFFF', fontSize: type.caption, textAlign: 'left' },
})
