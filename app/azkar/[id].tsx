import React from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { getAzkarDetail, type AzkarItem } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SurfaceCard, SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

export default function AzkarDetailScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title: string }>()
  const player = usePlayer()
  const { colors, radius, typography } = useTokens()
  const { data: detail, loading, error } = useApi(() => getAzkarDetail(Number(id)), [id])

  const makeAudioItem = (item: AzkarItem, index: number): AudioItem => ({
    slug: `zikr-${id}-${index}`,
    title: title ?? 'ذكر',
    sheikh: `الذكر ${toArabicNum(index + 1)}`,
    category: 'lectures',
    parentId: '',
    order: index,
    duration: 'مباشر',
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

    return (
      <Stagger index={index}>
        <SurfaceCard padding={18}>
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
          </View>

          {/* The dhikr itself */}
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

          {/* Repeat count + listen */}
          <View style={[s.footer, { borderTopColor: colors.separator }]}>
            <View style={s.repeatRow}>
              <Icon name="repeat" size={14} color={colors.secondary} />
              <Text style={[s.repeatTxt, { color: colors.textSecondary }]}>
                {toArabicNum(item.REPEAT)} {item.REPEAT === 1 ? 'مرة' : 'مرات'}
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
        subtitle={detail ? `${toArabicNum(detail.items.length)} ذكر` : undefined}
      />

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
    </Screen>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 12 },
  cardHead: { alignItems: 'flex-end', marginBottom: 10 },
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
  repeatTxt: { fontSize: 13 },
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
