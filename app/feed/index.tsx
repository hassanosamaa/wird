import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated, BackHandler, FlatList, RefreshControl, StyleSheet, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFocusEffect, useNavigation } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { GlassScope, Screen, SkeletonBlock } from '@/components/ui'
import { CoverBackdrop, READING_COVER } from '@/components/CoverPage'
import { useReducedMotion } from 'react-native-reanimated'
import { FeedHeader, KindPicker } from '@/components/feed/FeedHeader'
import { PostCard } from '@/components/feed/PostCard'
import { ReelsRow } from '@/components/feed/ReelsRow'
import { usePlayer } from '@/contexts/PlayerContext'
import { usePlayerTime } from '@/store/playerTime'
import { useTokens } from '@/theme/ThemeProvider'
import { typography as type } from '@/theme/tokens'
import { useFeedVoice } from '@/feed/useFeedVoice'
import { buildPage, dayKey, type Post, type PostKind } from '@/feed/feed'
import { newVisit, prepareFeed, readyFeed, todayLine, usedFeed } from '@/feed/ready'
import type { AudioItem } from '@/data'
import type { DownloadedItem } from '@/store/downloads'


const toArabicNum = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])

/** A download, as the player plays it — the same as the downloads page builds it. */
function toAudioItem(d: DownloadedItem): AudioItem {
  return {
    slug: d.id, title: d.title, sheikh: d.reciterName ?? '', category: 'quran', parentId: '',
    order: d.surahId ?? 0, duration: '--:--', size: String(Math.round(d.size / (1024 * 1024))),
    description: '', published: true, version: 1, url: d.localUri,
  }
}

/** A post; one whose track is in the player follows it, and it alone. */
function TimedPost({ track, progress, ...post }: React.ComponentProps<typeof PostCard> & { track: boolean }) {
  const time = usePlayerTime(track)
  return <PostCard {...post} progress={track ? time.progress : progress} />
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

/**
 * «النهارده»: the day's posts, opened from the app's mark over the middle
 * of the tab bar, laid out as a Facebook page.
 *
 * Every post is drawn from the app itself (see `src/feed/feed.ts`): a new
 * set each day, the same set all day; at the end of the list the next page
 * is drawn. The bar held over it searches the kinds of post, and narrows
 * the feed to the one picked.
 */
export default function FeedScreen() {
  const { colors, spacing } = useTokens()
  const insets = useSafeAreaInsets()
  const player = usePlayer()
  const navigation = useNavigation()
  const list = useRef<FlatList<Post>>(null)

  /** The one kind being shown; null is every kind mixed together. */
  const [only, setOnly] = useState<PostKind | null>(null)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  // Drawn ahead of the visit where there was time to, so the page opens on its posts.
  const [ahead] = useState(readyFeed)
  const [posts, setPosts] = useState<Post[]>(ahead?.posts ?? [])
  const [loading, setLoading] = useState(false)
  const [ended, setEnded] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const now = useMemo(() => new Date(), [posts.length === 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // Kept in refs so a page drawn for an older filter or day is dropped when it lands.
  const day = useRef(ahead?.day ?? dayKey())
  const page = useRef(ahead ? 1 : 0)
  const seen = useRef(ahead?.seen ?? new Set<string>())
  const run = useRef(0)
  const busy = useRef(false)
  const endedRef = useRef(false)
  /** How many times the page was pulled down today: each pull draws a fresh feed. */
  const pulls = useRef(0)
  /** A new draw for every visit: each time the page is opened its posts come in another order. */
  const visit = useRef(ahead?.visit ?? newVisit())
  // The next visit's is drawn once this one is over.
  useEffect(() => {
    usedFeed()
    return () => { void prepareFeed() }
  }, [])

  const pauseMain = useCallback(() => {
    if (player.playing) player.toggle()
  }, [player])
  const voice = useFeedVoice(pauseMain)

  /** Back to an empty feed. A pull keeps what was seen, so the fresh feed does not repeat it. */
  const reset = useCallback((keepSeen = false) => {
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
    const seed = `${day.current}~${visit.current}#${pulls.current}`
    // The loader is given a moment to be seen, as a feed's is, rather than flashing.
    // Not as the page opens: there the posts come as soon as they are drawn.
    const opening = page.current === 0 && !pulls.current
    const [next] = await Promise.all([
      buildPage(seed, page.current, seen.current, only ?? undefined),
      new Promise<void>((res) => { if (opening) res(); else setTimeout(res, 700) }),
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

  // A fresh start whenever the filter changes; as the page opens it is one already.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) reset()
    opened.current = true
  }, [only]) // eslint-disable-line react-hooks/exhaustive-deps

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

  const closeSearch = useCallback(() => {
    setSearching(false)
    setQuery('')
  }, [])
  const pickKind = useCallback((kind: PostKind | null) => {
    setOnly(kind)
    closeSearch()
  }, [closeSearch])

  // Back leaves the search, then the one kind, and only then the page. Only
  // while the page is in front: the chat or a reel over it keeps its own back.
  useFocusEffect(useCallback(() => {
    if (!searching && !only) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (searching) closeSearch()
      else setOnly(null)
      return true
    })
    return () => sub.remove()
  }, [searching, only, closeSearch]))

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

  // One kind picked: its posts from the top, without the day and the reels.
  const header = only ? undefined : (
    <View style={{ gap: spacing.md }}>
      <DateBar line={todayLine(now)} />
      <ReelsRow onOpen={voice.stop} />
      {/* The same rule as between posts: the day above, the feed below. */}
      <PostRule />
    </View>
  )

  return (
    // The notifications page's ground: the reading picture blurred under the
    // fog. The posts lie straight on it, a rule between each, under the
    // bar with the search.
    <GlassScope.Provider value>
    <Screen pattern={false} backdrop={<CoverBackdrop cover={READING_COVER} />}>
      <FeedHeader
        only={only}
        open={searching}
        query={query}
        onOpen={() => setSearching(true)}
        onClose={closeSearch}
        onQuery={setQuery}
        onPick={pickKind}
        onLeave={voice.stop}
      />
      <View style={s.fill}>
      {/* Out of sight, not taken down, while a kind is chosen: closing the search finds the feed where it was. */}
      <View
        style={[s.fill, searching && s.hidden]}
        pointerEvents={searching ? 'none' : 'auto'}
        accessibilityElementsHidden={searching}
        importantForAccessibility={searching ? 'no-hide-descendants' : 'auto'}
      >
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
            <TimedPost
              track={a?.type === 'track' && !!playing}
              post={item}
              ago={agoFor(index, now)}
              playing={!!playing}
              progress={a?.type === 'clip' ? voice.progress : 0}
              onPlay={onPlay}
            />
          )
        }}
        ItemSeparatorComponent={PostRule}
        ListHeaderComponent={header}
        ListFooterComponent={
          loading && !refreshing ? (
            // Where the next posts will stand: two posts' outlines, breathing,
            // and the springing dots — seen the moment the reader reaches the end.
            <View>
              {posts.length ? <PostRule /> : null}
              <PostSkeleton />
              <PostRule />
              <PostSkeleton short />
              <SpringLoader />
            </View>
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
        // A screenful first, the rest right after, so the page is up at once.
        initialNumToRender={2}
        maxToRenderPerBatch={3}
        removeClippedSubviews
        windowSize={7}
      />
      </View>
      {searching ? <KindPicker only={only} query={query} onPick={pickKind} /> : null}
      </View>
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

/** A post's outline while it is on its way: the mark, the name, a few lines of words, the icons. */
function PostSkeleton({ short = false }: { short?: boolean }) {
  const { spacing } = useTokens()
  return (
    <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: 10 }}>
      <View style={s.skHead}>
        <SkeletonBlock width={44} height={44} radius={22} />
        <View style={s.skHeadText}>
          <SkeletonBlock width="38%" height={13} />
          <SkeletonBlock width="55%" height={10} />
        </View>
      </View>
      <SkeletonBlock width="62%" height={14} style={{ marginTop: 6 }} />
      <SkeletonBlock width="100%" height={11} />
      <SkeletonBlock width="94%" height={11} />
      {short ? null : <SkeletonBlock width="88%" height={11} />}
      <SkeletonBlock width={short ? '50%' : '70%'} height={11} />
      <View style={s.skIcons}>
        <SkeletonBlock width={24} height={24} radius={12} />
        <SkeletonBlock width={24} height={24} radius={12} />
        <SkeletonBlock width={24} height={24} radius={12} />
      </View>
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

const s = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { opacity: 0 },
  rule: { height: 1, marginVertical: 14 },
  loader: { alignItems: 'center', gap: 10 },
  skHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  skHeadText: { flex: 1, gap: 6, alignItems: 'flex-start' },
  skIcons: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 10, paddingBottom: 4 },
  loaderDots: { flexDirection: 'row', gap: 8, height: 24, alignItems: 'flex-end' },
  loaderDot: { width: 10, height: 10, borderRadius: 5 },
  loaderText: { fontSize: type.caption },
  date: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 4 },
  dateText: { flex: 1, fontSize: type.ayahNumber, textAlign: 'left' },
  end: { textAlign: 'center', marginVertical: 24, fontSize: type.caption, paddingHorizontal: 24 },
})
