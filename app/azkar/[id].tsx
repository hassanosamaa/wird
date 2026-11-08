import React from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { getAzkarDetail, type AzkarItem } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, HeaderAction, SurfaceCard, SkeletonList, ErrorState,
  EmptyState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'
import { useAzkarProgress } from '@/store/azkarProgress'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export default function AzkarDetailScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title: string }>()
  const player = usePlayer()
  const { colors, radius, typography } = useTokens()
  const { data: detail, loading, error } = useApi(() => getAzkarDetail(Number(id)), [id])

  const { remaining, count, done, reset } = useAzkarProgress()
  const totals = detail?.items.map((it) => Math.max(1, it.REPEAT)) ?? []
  const finished = done(String(id), totals)

  /** Every dhikr in the set that has a recording, in order. */
  const withAudio = (detail?.items ?? [])
    .map((it, i) => ({ it, i }))
    .filter((x) => x.it.AUDIO)

  const listenAll = () => {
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

  const renderItem = ({ item, index }: { item: AzkarItem; index: number }) => {
    const slug = `zikr-${id}-${index}`
    const isCurrent = player.current?.slug === slug
    const isPlaying = isCurrent && player.playing

    const total = Math.max(1, item.REPEAT)
    const left = remaining(String(id), index) ?? total
    const complete = left === 0

    return (
      <Stagger index={index}>
        <SurfaceCard padding={18} style={complete ? s.cardDone : undefined}>
          {/* Ordinal marker */}
          <View style={s.cardHead}>
            <View
              style={[
                s.ordinal,
                {
                  backgroundColor: alpha(colors.secondary, 0.13),
                  borderColor: alpha(colors.secondary, 0.3),
                  borderRadius: radius.full,
                },
              ]}
            >
              <Text style={[s.ordinalText, { color: colors.secondary }]}>
                {toArabicNum(index + 1)}
              </Text>
            </View>

            {complete ? (
              <View style={s.doneRow}>
                <Icon name="check" size={14} color={colors.success} />
                <Text style={[s.doneTxt, { color: colors.success }]}>تمّت</Text>
              </View>
            ) : null}
          </View>

          {/*
            The text is the counter.
           *
           * Only the text, not the whole card: the listen button sits in the
           * footer, and inside the counter its taps would be taken by the tally
           * instead of starting the recording.
           */}
          <PressableScale
            onPress={() => { if (!complete) count(String(id), index, total) }}
            haptic="Light"
            scaleTo={0.99}
            disabled={complete}
          >
            <Text
              style={[
                s.arabic,
                {
                  color: colors.quranText,
                  fontSize: typography.quranDefault,
                  lineHeight: typography.quranDefault * typography.lineHeightArabic,
                },
              ]}
            >
              {item.ARABIC_TEXT}
            </Text>
          </PressableScale>

          {/* Repeat count + listen */}
          <View style={[s.footer, { borderTopColor: colors.separator }]}>
            <View style={s.repeatRow}>
              <Icon name="repeat" size={14} color={colors.secondary} />
              <Text
                style={[
                  s.repeatTxt,
                  { color: complete ? colors.success : colors.textPrimary },
                ]}
              >
                {complete
                  ? `${toArabicNum(total)} / ${toArabicNum(total)}`
                  : `${toArabicNum(total - left)} / ${toArabicNum(total)}`}
              </Text>
            </View>

            {item.AUDIO ? (
              <PressableScale
                onPress={() =>
                  // Resume a paused zikr rather than restarting it from zero.
                  isCurrent ? player.toggle() : player.play(makeAudioItem(item, index))
                }
                haptic="Medium"
                scaleTo={0.94}
              >
                <View
                  style={[
                    s.listenBtn,
                    {
                      borderRadius: radius.md,
                      backgroundColor: isPlaying
                        ? colors.primary
                        : alpha(colors.primary, 0.13),
                      borderColor: isPlaying
                        ? colors.primary
                        : alpha(colors.primary, 0.3),
                    },
                  ]}
                >
                  <Icon
                    name={isPlaying ? 'pause' : 'play'}
                    size={14}
                    color={isPlaying ? colors.textOnPrimary : colors.primary}
                  />
                  <Text
                    style={[
                      s.listenTxt,
                      { color: isPlaying ? colors.textOnPrimary : colors.primary },
                    ]}
                  >
                    {isPlaying ? 'إيقاف' : 'استمع'}
                  </Text>
                </View>
              </PressableScale>
            ) : null}
          </View>

          {/* Virtue / reward */}
          {item.FADL ? (
            <View style={[s.fadlWrap, { borderTopColor: colors.separator }]}>
              <Text style={[s.fadl, { color: colors.textSecondary }]}>{item.FADL}</Text>
            </View>
          ) : null}
        </SurfaceCard>
      </Stagger>
    )
  }

  return (
    <Screen>
      <ScreenHeader
        title={title ?? 'الأذكار'}
        subtitle={
          detail
            ? `${toArabicNum(finished)} من ${toArabicNum(detail.items.length)} تمّت`
            : undefined
        }
        right={
          finished > 0 ? (
            <HeaderAction icon="repeat" onPress={() => reset(String(id))} />
          ) : undefined
        }
      />

      {withAudio.length ? (
        <View style={s.allRow}>
          <PressableScale onPress={listenAll} haptic="Medium" scaleTo={0.97}>
            <View
              style={[
                s.allBtn,
                { backgroundColor: colors.primary, borderRadius: radius.md },
              ]}
            >
              <Icon name="play" size={15} color={colors.textOnPrimary} />
              <Text style={[s.allTxt, { color: colors.textOnPrimary }]}>
                استماع للأذكار كلها
              </Text>
            </View>
          </PressableScale>
        </View>
      ) : null}

      {loading ? <SkeletonList count={4} /> : null}
      {error && !loading ? <ErrorState message={error} /> : null}
      {detail ? (
        <FlatList
          data={detail.items}
          keyExtractor={(_, i) => String(i)}
          renderItem={renderItem}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<EmptyState icon="beads" title="لا توجد أذكار في هذا القسم" />}
        />
      ) : null}

      {/*
        Nothing loaded, and nothing said why.
       *
       * getAzkarDetail catches its own failures and answers with null, so the
       * error above stays empty and every other branch is false — which left
       * the screen blank with no sign that anything had gone wrong.
       */}
      {!loading && !error && !detail ? (
        <EmptyState
          icon="beads"
          title="تعذّر فتح هذا القسم"
          hint="تأكد من الاتصال بالإنترنت ثم أعد المحاولة."
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 12 },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardDone: { opacity: 0.6 },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  doneTxt: { fontSize: 12, fontWeight: '700' },

  allRow: { paddingHorizontal: 16, paddingBottom: 12 },
  allBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  allTxt: { fontSize: 14, fontWeight: '700' },
  ordinal: {
    minWidth: 28,
    height: 28,
    paddingHorizontal: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ordinalText: { fontSize: 12, fontWeight: '700' },
  arabic: { textAlign: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    marginTop: 14,
  },
  repeatRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  repeatTxt: { fontSize: 14, fontWeight: '700' },
  listenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  listenTxt: { fontSize: 13, fontWeight: '600' },
  fadlWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 12,
    marginTop: 12,
  },
  fadl: { fontSize: 12, lineHeight: 21, textAlign: 'right' },
})
