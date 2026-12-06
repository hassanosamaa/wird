import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AppState, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useNoteAdhkar, openingWords } from '@/store/lastAdhkar'
import { useResumeAt } from '@/hooks/useResumeAt'
import {
  getAzkarDetail, getPrayerDay, AZKAR_MORNING_ID, AZKAR_EVENING_ID,
  AZKAR_MORNING_TITLE, AZKAR_EVENING_TITLE, type AzkarItem,
} from '@/api'
import { usePrayerSettings } from '@/store/prayer'
import { marksOf } from '@/prayers'
import {
  hourState, MORNING_HOURS, EVENING_HOURS, type AzkarHour,
} from '@/azkarHours'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  HeaderAction, SkeletonList, ErrorState, EmptyState, Stagger, useFogPalette,
} from '@/components/ui'
import { CoverListPage, useGlass } from '@/components/CoverPage'
import { playlistHeroHeight } from '@/components/Playlist'

const COVER = require('../../assets/bgSounds/azkarDuasBg.jpg')
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'
import { useAzkarProgress } from '@/store/azkarProgress'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ZikrRow } from '@/components/ZikrRow'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * One continuous reading of the whole set, in place of the per-dhikr clips
 * stitched together below — the thing someone actually reaches for when they
 * want to listen to the morning or evening azkar rather than read them.
 */
const FULL_RECITATION: Partial<Record<number, number>> = {
  [AZKAR_MORNING_ID]: require('../../assets/morning.m4a'),
  [AZKAR_EVENING_ID]: require('../../assets/evening.m4a'),
}

export default function AzkarDetailScreen() {
  const { FOG_GLASS } = useFogPalette()
  const { id, title, at } = useLocalSearchParams<{ id: string; title: string; at?: string }>()
  const player = usePlayer()
  const { colors } = useTokens()
  const glass = useGlass()
  const insets = useSafeAreaInsets()
  const { data: detail, loading, error } = useApi(() => getAzkarDetail(Number(id)), [id])

  /*
   * The hour this wird belongs to, and whether it is now.
   *
   * The two timed wirds are counted off one dhikr at a time, and that tally
   * is what the day's list reads to decide whether the wird was kept. So the
   * hour has to be enforced *here*, at the counter — closing only the row on
   * the list would leave the tally free to reach the end at midnight and
   * then report a morning well spent.
   */
  const hours: AzkarHour | null =
    Number(id) === AZKAR_MORNING_ID
      ? MORNING_HOURS
      : Number(id) === AZKAR_EVENING_ID
        ? EVENING_HOURS
        : null

  const { city, country, method } = usePrayerSettings()
  const { data: prayerDay } = useApi(
    () => (hours ? getPrayerDay(city, country, method) : Promise.resolve(null)),
    [hours, city, country, method],
  )

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!hours) return
    const timer = setInterval(() => setNow(new Date()), 30_000)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date())
    })
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [hours])

  const marks = useMemo(() => marksOf(prayerDay?.timings), [prayerDay])
  const state = hourState(hours, now, marks)
  const closed = state !== 'open'

  const { remaining, count, done, reset } = useAzkarProgress()
  const totals = detail?.items.map((it) => Math.max(1, it.REPEAT)) ?? []
  const finished = done(String(id), totals)

  /** Every dhikr in the set that has a recording, in order. */
  const withAudio = (detail?.items ?? [])
    .map((it, i) => ({ it, i }))
    .filter((x) => x.it.AUDIO)

  const fullRecitation = FULL_RECITATION[Number(id)]
  const isFullCurrent = player.current?.slug === `azkar-full-${id}`
  const isFullPlaying = isFullCurrent && player.playing

  const listenAll = () => {
    if (fullRecitation) {
      player.play({
        slug: `azkar-full-${id}`,
        title:
          title ?? (Number(id) === AZKAR_MORNING_ID ? AZKAR_MORNING_TITLE : AZKAR_EVENING_TITLE),
        sheikh: 'تلاوة كاملة',
        category: 'lectures',
        parentId: '',
        order: 0,
        duration: '—',
        size: '—',
        description: '',
        published: true,
        version: 1,
        asset: fullRecitation,
      })
      return
    }
    if (!withAudio.length) return
    const queue = withAudio.map((x) => makeAudioItem(x.it, x.i))
    player.play(queue[0], queue)
  }

  const makeAudioItem = (item: AzkarItem, index: number): AudioItem => ({
    slug: `zikr-${id}-${index}`,
    title: title ?? 'ذكر',
    sheikh: `الذكر ${toArabicNum(index + 1)}`,
    category: 'lectures',
    parentId: '',
    order: index,
    // Not 'مباشر': the player treats that as a live stream and takes away
    // the position bar and the controls for moving through a recording.
    duration: '—',
    size: '—',
    description: '',
    published: true,
    version: 1,
    url: item.AUDIO,
  })

  /*
   * The dhikr in hand: the one most in view, lit on the rail. Kept in a ref'd
   * callback, because a FlatList refuses a viewability handler that changes.
   */
  const [active, setActive] = useState(0)

  /*
   * Lit by a line partway down the screen, not by what is "visible": the
   * one crossing a line two-fifths of the way down is the one in hand. The
   * line is measured from the top of the phone, so the list's own place on
   * screen (under the status bar and the back button) is taken off it.
   */
  const { height: winH, width: winW } = useWindowDimensions()
  // The list starts under the cover: its height, and the list's own top padding.
  const heroH = playlistHeroHeight(winW, insets.top)
  const heights = useRef<number[]>([])
  const headerH = useRef(0)
  const pickActive = (y: number) => {
    const line = y + winH * 0.4 - heroH - 8
    let top = headerH.current
    let found = 0
    for (let i = 0; i < heights.current.length; i++) {
      if (top <= line) found = i
      else break
      top += heights.current[i] ?? 0
    }
    setActive((was) => (was === found ? was : found))
  }

  // Opened from «تابع»: straight to the dhikr that was in hand.
  const { listRef, onScrollToIndexFailed } = useResumeAt<AzkarItem>(
    at != null ? Number(at) : null,
    !!detail?.items.length,
  )

  const renderItem = ({ item, index }: { item: AzkarItem; index: number }) => {
    const slug = `zikr-${id}-${index}`
    const isCurrent = player.current?.slug === slug
    const total = Math.max(1, item.REPEAT)
    const left = remaining(String(id), index) ?? total

    return (
      <Stagger index={index}>
        <View
          onLayout={(e) => { heights.current[index] = e.nativeEvent.layout.height }}
          style={[
            s.blockRow,
            { backgroundColor: glass.fill, borderColor: glass.border },
            index === 0 && s.blockFirst,
            index === (detail?.items.length ?? 0) - 1 && s.blockLast,
          ]}
        >
        <ZikrRow
          item={item}
          index={index}
          active={index === active}
          total={total}
          left={left}
          closed={closed}
          first={index === 0}
          last={index === (detail?.items.length ?? 0) - 1}
          onCount={() => count(String(id), index, total)}
          listen={
            item.AUDIO
              ? {
                  playing: isCurrent && player.playing,
                  // Resume a paused zikr rather than restarting it from zero.
                  onPress: () => (isCurrent ? player.toggle() : player.play(makeAudioItem(item, index))),
                }
              : undefined
          }
        />
        </View>
      </Stagger>
    )
  }

  const pageTitle = title ?? (Number(id) === AZKAR_MORNING_ID ? AZKAR_MORNING_TITLE : Number(id) === AZKAR_EVENING_ID ? AZKAR_EVENING_TITLE : 'الأذكار')
  // The dhikr in hand, written down for «تابع» on the home page.
  const inHand = detail?.items[Math.min(active, (detail?.items.length ?? 1) - 1)]
  useNoteAdhkar(
    inHand
      ? {
          kind: 'adhkar',
          kicker: pageTitle,
          title: openingWords(inHand.ARABIC_TEXT),
          route: `/azkar/${id}?title=${encodeURIComponent(pageTitle)}&at=${active}`,
        }
      : null,
  )
  const pageMeta = detail
    ? finished > 0
      ? `${toArabicNum(finished)} من ${toArabicNum(detail.items.length)} تمّت`
      : hours
        ? `وقتها ${hours.label}`
        : 'اضغط على نص الذكر بعد قراءته ليُحتسب'
    : ''

  const actions = detail ? (
    <View style={s.actions}>
      {finished > 0 ? (
        <HeaderAction icon="repeat" onPress={() => reset(String(id))} />
      ) : null}
      {/* The whole set read aloud: just the icon now, not a long button. */}
      {fullRecitation || withAudio.length ? (
        <PressableScale
          onPress={() => (isFullCurrent ? player.toggle() : listenAll())}
          haptic="Medium"
          scaleTo={0.9}
          accessibilityLabel={isFullPlaying ? 'إيقاف التلاوة' : 'استماع للأذكار كلها'}
        >
          <View style={[s.playAll, { backgroundColor: FOG_GLASS.onFill, borderColor: FOG_GLASS.onRim, borderWidth: 1 }]}>
            <Icon name={isFullPlaying ? 'pause' : 'play'} size={18} color={colors.primary} />
          </View>
        </PressableScale>
      ) : null}
    </View>
  ) : undefined

  const status = (
    <View style={s.status}>
      {loading ? <SkeletonList count={4} /> : null}
      {error && !loading ? <ErrorState message={error} /> : null}
      {/*
        Nothing loaded, and nothing said why. getAzkarDetail catches its
        own failures and answers with null, so without this the screen
        stayed blank with no sign anything had gone wrong.
      */}
      {!loading && !error ? (
        <EmptyState
          icon="beads"
          title="تعذّر فتح هذا القسم"
          hint="تأكد من الاتصال بالإنترنت ثم أعد المحاولة."
        />
      ) : null}
    </View>
  )

  return (
    <CoverListPage
      cover={COVER}
      title={pageTitle}
      meta={pageMeta}
      right={actions}
      data={detail?.items ?? []}
      keyExtractor={(_, i) => String(i)}
      renderItem={renderItem}
      extraData={active}
      onScrollY={pickActive}
      listRef={listRef}
      onScrollToIndexFailed={onScrollToIndexFailed}
      ListHeaderComponent={
        <View style={s.top} onLayout={(e) => { headerH.current = e.nativeEvent.layout.height }}>
          {/*
            Why the page will not count. Said plainly and in its own
            colour, because a counter that simply stops answering reads
            as broken. The words stay to be read; only the tally belongs
            to the hour.
          */}
          {closed ? (
            <View
              style={[
                s.hourNote,
                {
                  borderColor: alpha(colors.secondary, 0.4),
                  backgroundColor: alpha(colors.secondary, 0.1),
                },
              ]}
            >
              <Icon name="clock" size={15} color={colors.secondary} />
              <View style={s.hourText}>
                <Text style={[s.hourTitle, { color: colors.secondary }]}>
                  {state === 'soon' ? 'لم يدخل وقتها بعد' : 'انتهى وقتها اليوم'}
                </Text>
                <Text style={[s.hourHint, { color: colors.textSecondary }]}>
                  {hours ? `وقتها ${hours.label} · الأذكار معك للقراءة` : ''}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      }
      ListEmptyComponent={detail ? <EmptyState icon="beads" title="لا توجد أذكار في هذا القسم" /> : status}
    />
  )
}

const border = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  top: { gap: 16, paddingTop: 12, paddingBottom: 14 },
  status: { marginTop: 26 },
  blockRow: { borderLeftWidth: border, borderRightWidth: border, paddingHorizontal: 14, overflow: 'hidden' },
  blockFirst: { borderTopWidth: border, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingTop: 14 },
  blockLast: { borderBottomWidth: border, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, paddingBottom: 4 },
  hourNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  hourText: { flex: 1 },
  hourTitle: { fontSize: 12, fontWeight: '800', textAlign: 'left' },
  hourHint: { fontSize: 10, marginTop: 2, textAlign: 'left' },

  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  playAll: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
})
