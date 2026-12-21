import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator, FlatList, Image, ScrollView, StyleSheet, Text, View, type ImageSourcePropType,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import { useNavigation, useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { GlassScope, Screen } from '@/components/ui'
import { CoverBackdrop, GlassLayers, READING_COVER, useGlass } from '@/components/CoverPage'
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
  const now = useMemo(() => new Date(), [posts.length === 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // Kept in refs so a page drawn for an older filter or day is dropped when it lands.
  const day = useRef(dayKey())
  const page = useRef(0)
  const seen = useRef(new Set<string>())
  const run = useRef(0)
  const busy = useRef(false)

  const pauseMain = useCallback(() => {
    if (player.playing) player.toggle()
  }, [player])
  const voice = useFeedVoice(pauseMain)

  const reset = useCallback(() => {
    useTajweedPack.getState().refresh()
    run.current += 1
    busy.current = false
    day.current = dayKey()
    page.current = 0
    seen.current = new Set()
    voice.stop()
    setLoading(false)
    setPosts([])
    setEnded(false)
  }, [voice.stop]) // eslint-disable-line react-hooks/exhaustive-deps

  const loadMore = useCallback(async () => {
    if (busy.current || ended) return
    busy.current = true
    setLoading(true)
    const mine = run.current
    const next = await buildPage(day.current, page.current, seen.current, only ?? undefined)
    if (mine !== run.current) return
    page.current += 1
    setPosts((p) => [...p, ...next])
    // A kind with nothing left to draw (every hadith already shown, say) stops asking.
    if (!next.length) setEnded(true)
    busy.current = false
    setLoading(false)
  }, [only, ended])

  // A fresh start whenever the filter changes.
  useEffect(reset, [only]) // eslint-disable-line react-hooks/exhaustive-deps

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
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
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
    </View>
  )

  return (
    // The notifications page's ground: the reading picture blurred under the
    // fog, and every card on it glass.
    <GlassScope.Provider value>
    <Screen pattern={false} backdrop={<CoverBackdrop cover={READING_COVER} />}>
      <TopBar />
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
        ListHeaderComponent={header}
        ListFooterComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.lg }} />
          ) : ended ? (
            <Text style={[s.end, { color: colors.textSecondary }]}>
              {posts.length ? 'خلّصت بوستات النهارده من النوع ده — بكرة فيه جديد' : 'مفيش حاجة من النوع ده على تليفونك لسه'}
            </Text>
          ) : undefined
        }
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        contentContainerStyle={{ paddingBottom: insets.bottom + (player.current ? 130 : 24) }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        windowSize={7}
      />
    </Screen>
    </GlassScope.Provider>
  )
}

/** The page's bar: search and the title on one side, the bell and settings on the other, as in a Facebook page. */
function TopBar() {
  const { colors, typography, spacing } = useTokens()
  const router = useRouter()
  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as never))
  const btn = (icon: React.ComponentProps<typeof Ionicons>['name'], label: string, route: string) => (
    <PressableScale onPress={() => router.push(route as never)} scaleTo={0.88} accessibilityLabel={label}>
      <View style={[s.topBtn, { borderColor: colors.borderControl, backgroundColor: colors.surface }]}>
        <Ionicons name={icon} size={20} color={colors.textPrimary} />
      </View>
    </PressableScale>
  )
  return (
    <View style={[s.top, { paddingTop: 6, paddingHorizontal: spacing.md, borderBottomColor: colors.border }]}>
      <PressableScale onPress={back} scaleTo={0.88} accessibilityLabel="رجوع">
        <View style={[s.topBtn, { borderColor: colors.borderControl, backgroundColor: colors.surface }]}>
          <Ionicons name="arrow-forward" size={20} color={colors.textPrimary} />
        </View>
      </PressableScale>
      {btn('search', 'ابحث في القرآن', '/quran/search')}
      <View style={s.topTitle}>
        <Text style={[s.topName, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>النهارده</Text>
        <Text style={[s.topSub, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>رفيق المسلم · اليومية</Text>
      </View>
      {btn('notifications-outline', 'الإشعارات', '/notifications')}
      {btn('settings-outline', 'الإعدادات', '/settings')}
    </View>
  )
}

/** «اليوم: …» — the day in both calendars, in a strip of its own. */
function DateBar({ line }: { line: string }) {
  const { colors, typography, radius, spacing } = useTokens()
  const glass = useGlass()
  return (
    <View
      style={[
        s.date,
        {
          backgroundColor: glass.fill,
          borderColor: glass.border,
          borderRadius: radius.md,
          marginHorizontal: spacing.md,
          marginTop: spacing.md,
        },
      ]}
    >
      <GlassLayers fill="transparent" shine={glass.shine} r={radius.md} />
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
  return (
    <PressableScale onPress={onPress} scaleTo={0.94} haptic="Light">
      <View
        style={[
          s.story,
          { borderRadius: radius.lg, borderColor: active ? colors.primary : colors.border, backgroundColor: colors.surfaceSolid },
        ]}
      >
        <Image source={art} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.75)']} style={StyleSheet.absoluteFill} />
        <View style={[s.storyRing, { borderColor: active ? colors.primary : colors.borderControl, backgroundColor: colors.surfaceSolid }]}>
          <Icon name={icon} size={16} color={active ? colors.primary : colors.textPrimary} />
        </View>
        <Text numberOfLines={2} style={[s.storyLabel, { fontFamily: typography.arabicUIBold }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  topBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, alignItems: 'center' },
  topName: { fontSize: type.subtitle + 2 },
  topSub: { fontSize: type.caption },
  date: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 10, paddingHorizontal: 12 },
  dateText: { flex: 1, fontSize: type.ayahNumber, textAlign: 'left' },
  end: { textAlign: 'center', marginVertical: 24, fontSize: type.caption, paddingHorizontal: 24 },
  story: { width: 92, height: 140, overflow: 'hidden', borderWidth: 2, justifyContent: 'flex-end', padding: 8 },
  storyRing: {
    position: 'absolute', top: 8, start: 8, width: 32, height: 32, borderRadius: 16, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  storyLabel: { color: '#FFFFFF', fontSize: type.caption, textAlign: 'left' },
})
