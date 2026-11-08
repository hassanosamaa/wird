import React, { useMemo } from 'react'
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native'
import { useDownloads, type DownloadedItem } from '@/store/downloads'
import { usePlayer } from '@/contexts/PlayerContext'
import { clearAll, formatBytes } from '@/services/offlineAudio'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, HeaderAction, SurfaceCard, ListRow, IconBadge,
  EmptyState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Rebuild a playable item from a stored download. */
function toAudioItem(d: DownloadedItem): AudioItem {
  return {
    slug: d.id,
    title: d.title,
    sheikh: d.reciterName ?? '',
    category: 'quran',
    parentId: '',
    order: d.surahId ?? 0,
    duration: '--:--',
    size: String(Math.round(d.size / (1024 * 1024))),
    description: '',
    published: true,
    version: 1,
    url: d.localUri,
  }
}

export default function DownloadsScreen() {
  const player = usePlayer()
  const { colors, radius, typography } = useTokens()
  const items = useDownloads((s) => s.items)

  const queue = useMemo(() => items.map(toAudioItem), [items])
  const totalBytes = useMemo(
    () => items.reduce((sum, d) => sum + (d.size || 0), 0),
    [items],
  )

  const confirmClearAll = () => {
    Alert.alert(
      'حذف كل التحميلات',
      'سيتم حذف ' + toArabicNum(items.length) + ' مقطع من الجهاز. لا يمكن التراجع.',
      [
        { text: 'إلغاء', style: 'cancel' },
        {
          text: 'حذف الكل',
          style: 'destructive',
          onPress: () => {
            clearAll()
            items.forEach((d) => player.removeDownload(d.id))
          },
        },
      ],
    )
  }

  const confirmRemove = (d: DownloadedItem) => {
    Alert.alert('حذف المقطع', 'حذف «' + d.title + '» من الجهاز؟', [
      { text: 'إلغاء', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => player.removeDownload(d.id),
      },
    ])
  }

  const Stat = ({ value, label }: { value: string; label: string }) => (
    <View style={s.stat}>
      <Text style={[s.statNum, { color: colors.secondary, fontSize: typography.title }]}>
        {value}
      </Text>
      <Text style={[s.statLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  )

  return (
    <Screen>
      <ScreenHeader
        title="التحميلات"
        subtitle="تعمل بدون إنترنت"
        right={
          items.length > 0 ? (
            <HeaderAction icon="trash" onPress={confirmClearAll} tint={colors.error} />
          ) : undefined
        }
      />

      <FlatList
        data={items}
        keyExtractor={(d) => d.id}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          items.length > 0 ? (
            <SurfaceCard padding={16} style={s.stats}>
              <View style={s.statsRow}>
                <Stat value={toArabicNum(items.length)} label="مقطع محفوظ" />
                <View style={[s.divider, { backgroundColor: colors.separator }]} />
                <Stat value={formatBytes(totalBytes)} label="مساحة مُستخدمة" />
              </View>
            </SurfaceCard>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          const active = player.current?.slug === item.id
          const isPlaying = active && player.playing
          return (
            <Stagger index={index}>
              <ListRow
                title={item.title}
                subtitle={
                  (item.reciterName ? item.reciterName + ' · ' : '') +
                  formatBytes(item.size)
                }
                active={active}
                leading={
                  <IconBadge
                    icon={isPlaying ? 'pause' : 'play'}
                    color={colors.primary}
                  />
                }
                noChevron
                trailing={
                  <PressableScale
                    onPress={() => confirmRemove(item)}
                    haptic="Medium"
                    scaleTo={0.88}
                  >
                    <View
                      style={[
                        s.deleteBtn,
                        {
                          borderRadius: radius.md,
                          backgroundColor: alpha(colors.error, 0.1),
                          borderColor: alpha(colors.error, 0.25),
                        },
                      ]}
                    >
                      <Icon name="trash" size={17} color={colors.error} />
                    </View>
                  </PressableScale>
                }
                onPress={() =>
                  active ? player.toggle() : player.play(toAudioItem(item), queue)
                }
              />
            </Stagger>
          )
        }}
        ListEmptyComponent={
          <EmptyState
            icon="download"
            title="لا توجد مقاطع محمَّلة بعد"
            hint="اضغط على أيقونة التحميل بجانب أي تلاوة لحفظها على جهازك والاستماع إليها بدون إنترنت."
          />
        }
      />
    </Screen>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  stats: { marginBottom: 12 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stat: { flex: 1, alignItems: 'center' },
  statNum: { fontWeight: '700' },
  statLabel: { fontSize: 11, marginTop: 2 },
  divider: { width: StyleSheet.hairlineWidth, height: 38 },
  deleteBtn: {
    width: 42,
    height: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
