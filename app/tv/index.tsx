import React, { useCallback, useEffect, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { getLiveTV, type ApiLiveTV } from '@/api'
import {
  Screen, ScreenHeader, ListRow, IconBadge,
  SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

export default function LiveTVScreen() {
  const router = useRouter()
  const { colors, radius } = useTokens()

  const [channels, setChannels] = useState<ApiLiveTV[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    getLiveTV('ar')
      .then(setChannels)
      .catch(() => setError('تعذّر تحميل القنوات'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  /** Open the stream in the in-app player, never an external browser. */
  const watch = (ch: ApiLiveTV) => {
    if (!ch.url) return
    router.push({
      pathname: '/watch',
      params: { url: ch.url, title: ch.name ?? 'بث مباشر', live: '1' },
    })
  }

  const LiveBadge = () => (
    <View
      style={[
        s.badge,
        { backgroundColor: alpha(colors.error, 0.13), borderRadius: radius.sm },
      ]}
    >
      <View style={[s.dot, { backgroundColor: colors.error }]} />
      <Text style={[s.badgeText, { color: colors.error }]}>مباشر</Text>
    </View>
  )

  return (
    <Screen>
      <ScreenHeader
        title="البث المباشر"
        subtitle={channels.length ? `${channels.length} قناة على الهواء` : undefined}
      />

      {loading ? <SkeletonList count={4} /> : null}
      {error && !loading ? <ErrorState message={error} onRetry={load} /> : null}
      {!loading && !error ? (
        <FlatList
          data={channels}
          keyExtractor={(item) => String(item.id ?? Math.random())}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <Stagger index={index}>
              <ListRow
                title={item.name ?? 'قناة'}
                subtitle="بث مباشر داخل التطبيق"
                leading={<IconBadge icon="live" color={colors.error} />}
                trailing={<LiveBadge />}
                onPress={() => watch(item)}
              />
            </Stagger>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="live"
              title="لا تتوفر قنوات حاليًا"
              hint="حاول مرة أخرى بعد قليل."
            />
          }
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 11, fontWeight: '700' },
})
