import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Image, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import { Screen, ScreenHeader } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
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

/** A download, as the player plays it — the same as the downloads tab builds it. */
function toAudioItem(d: DownloadedItem): AudioItem {
  return {
    slug: d.id, title: d.title, sheikh: d.reciterName ?? '', category: 'quran', parentId: '',
    order: d.surahId ?? 0, duration: '--:--', size: String(Math.round(d.size / (1024 * 1024))),
    description: '', published: true, version: 1, url: d.localUri,
  }
}

/**
 * «النهارده»: the day's feed, a page of posts at a time.
 *
 * Every post is drawn from the app itself (see `src/feed/feed.ts`): a new
 * set each day, the same set all day. At the end of the list the next page
 * is drawn. The circles along the top narrow it to one kind.
 */
export default function FeedScreen() {
  const { colors, spacing } = useTokens()
  const insets = useSafeAreaInsets()
  const player = usePlayer()

  const [only, setOnly] = useState<PostKind | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(false)
  const [ended, setEnded] = useState(false)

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

  // A fresh start whenever the filter changes, and when the screen is opened on a new day.
  useEffect(() => {
    useTajweedPack.getState().refresh()
    run.current += 1
    busy.current = false
    day.current = dayKey()
    page.current = 0
    seen.current = new Set()
    voice.stop()
    setPosts([])
    setEnded(false)
  }, [only]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!posts.length && !ended) loadMore()
  }, [posts.length, ended, loadMore])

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
      <Welcome />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.md }}
      >
        <Story label="الكل" art={LOGO} logo active={only === null} onPress={() => setOnly(null)} />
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
    <Screen>
      <ScreenHeader title="النهارده" subtitle="بوستات جديدة كل يوم من التطبيق" />
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        renderItem={({ item }) => (
          <PostCard
            post={item}
            clipPlaying={voice.playing === item.id}
            trackPlaying={item.audio?.type === 'track' && player.current?.slug === item.audio.item.id && player.playing}
            onPlay={onPlay}
          />
        )}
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
        contentContainerStyle={{ paddingBottom: insets.bottom + 140 }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        windowSize={7}
      />
    </Screen>
  )
}

/** The top of the feed: the app's mark and the day, as a page's cover line. */
function Welcome() {
  const { colors, typography, radius, spacing } = useTokens()
  const now = new Date()
  const date = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  return (
    <View
      style={[
        s.welcome,
        {
          backgroundColor: colors.surfaceSolid,
          borderColor: colors.border,
          borderRadius: radius.card,
          marginHorizontal: spacing.md,
          padding: spacing.md,
        },
      ]}
    >
      <Image source={LOGO} style={[s.welcomeLogo, { borderRadius: radius.md }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.welcomeTitle, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
          رفيق المسلم
        </Text>
        <Text style={[s.welcomeSub, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
          {date} · كل ما تنزل يطلعلك جديد
        </Text>
      </View>
      <Text style={[s.welcomeDay, { color: colors.textSecondary, fontFamily: typography.arabicUIBold }]}>
        {toArabicNum(now.getDate())}
      </Text>
    </View>
  )
}

/** One circle-topped card in the strip, as a story is on Facebook: picture, ring, name. */
function Story({
  label, art, icon, logo, active, onPress,
}: {
  label: string
  art: ImageSourcePropType
  icon?: React.ComponentProps<typeof Icon>['name']
  logo?: boolean
  active: boolean
  onPress: () => void
}) {
  const { colors, typography, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} scaleTo={0.94} haptic="Light">
      <View
        style={[
          s.story,
          {
            borderRadius: radius.lg,
            borderColor: active ? colors.primary : colors.border,
            backgroundColor: colors.surfaceSolid,
          },
        ]}
      >
        <Image source={art} style={StyleSheet.absoluteFill} resizeMode={logo ? 'contain' : 'cover'} />
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.75)']} style={StyleSheet.absoluteFill} />
        <View style={[s.storyRing, { borderColor: active ? colors.primary : colors.borderControl, backgroundColor: colors.surfaceSolid }]}>
          <Icon name={icon ?? 'home'} size={16} color={active ? colors.primary : colors.textPrimary} />
        </View>
        <Text numberOfLines={2} style={[s.storyLabel, { fontFamily: typography.arabicUIBold }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  end: { textAlign: 'center', marginVertical: 24, fontSize: type.caption, paddingHorizontal: 24 },
  welcome: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: StyleSheet.hairlineWidth },
  welcomeLogo: { width: 48, height: 48 },
  welcomeTitle: { fontSize: type.subtitle, textAlign: 'left' },
  welcomeSub: { fontSize: type.caption, textAlign: 'left' },
  welcomeDay: { fontSize: type.title },
  story: { width: 92, height: 140, overflow: 'hidden', borderWidth: 2, justifyContent: 'flex-end', padding: 8 },
  storyRing: {
    position: 'absolute', top: 8, start: 8, width: 32, height: 32, borderRadius: 16, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  storyLabel: { color: '#FFFFFF', fontSize: type.caption, textAlign: 'left' },
})
