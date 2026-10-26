import React, { useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useFavorites, type FavReciter, type FavSurah, type FavRadio } from '@/store/favorites'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  Screen, ScreenHeader, SegmentedControl, ListRow, IconBadge,
  EmptyState, Stagger, type Segment,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import type { AudioItem } from '@/data'

type Tab = 'reciters' | 'surahs' | 'radios'

export default function FavoritesScreen() {
  const router = useRouter()
  const player = usePlayer()
  const { colors } = useTokens()
  const [tab, setTab] = useState<Tab>('reciters')

  const {
    reciters, surahs, radios,
    removeReciter, removeSurah, removeRadio,
  } = useFavorites()

  const segments: Segment<Tab>[] = [
    { value: 'reciters', label: `القراء (${reciters.length})`, icon: 'headphones' },
    { value: 'surahs', label: `السور (${surahs.length})`, icon: 'book' },
    { value: 'radios', label: `الإذاعة (${radios.length})`, icon: 'radio' },
  ]

  const RemoveButton = ({ onPress }: { onPress: () => void }) => (
    <PressableScale onPress={onPress} haptic="Medium" scaleTo={0.85}>
      <View style={s.removeBtn}>
        <Icon name="trash" size={17} color={colors.error} />
      </View>
    </PressableScale>
  )

  return (
    <Screen>
      <ScreenHeader title="المفضلة" subtitle="ما حفظته للرجوع إليه" />

      <SegmentedControl
        segments={segments}
        selected={tab}
        onSelect={setTab}
        style={s.block}
      />

      {tab === 'reciters' ? (
        <FlatList
          data={reciters}
          keyExtractor={(x) => String(x.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }: { item: FavReciter; index: number }) => (
            <Stagger index={index}>
              <ListRow
                title={item.name}
                subtitle={item.moshafCount ? `${item.moshafCount} رواية` : undefined}
                leading={<IconBadge icon="headphones" />}
                trailing={<RemoveButton onPress={() => removeReciter(item.id)} />}
                onPress={() => router.push(`/reciters/${item.id}` as any)}
              />
            </Stagger>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="heart"
              title="لا يوجد قراء في المفضلة"
              hint="اضغط على القلب في صفحة القارئ لحفظه هنا."
            />
          }
        />
      ) : null}

      {tab === 'surahs' ? (
        <FlatList
          data={surahs}
          keyExtractor={(x) => String(x.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }: { item: FavSurah; index: number }) => (
            <Stagger index={index}>
              <ListRow
                title={item.name}
                leading={<IconBadge icon="book" />}
                trailing={<RemoveButton onPress={() => removeSurah(item.id)} />}
                onPress={() => router.push(`/surahs/${item.id}` as any)}
              />
            </Stagger>
          )}
          ListEmptyComponent={
            <EmptyState
              icon="heart"
              title="لا توجد سور في المفضلة"
              hint="احفظ سورة لتجدها هنا بسرعة."
            />
          }
        />
      ) : null}

      {tab === 'radios' ? (
        <FlatList
          data={radios}
          keyExtractor={(x) => String(x.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }: { item: FavRadio; index: number }) => {
            const slug = `radio-${item.id}`
            const isPlaying = player.current?.slug === slug && player.playing
            const streamItem: AudioItem = {
              slug, title: item.name, sheikh: 'بث مباشر', category: 'lectures',
              parentId: '', order: 0, duration: 'مباشر', size: '—',
              description: '', published: true, version: 1, url: item.url,
            }
            return (
              <Stagger index={index}>
                <ListRow
                  title={item.name}
                  subtitle="بث مباشر"
                  active={isPlaying}
                  leading={<IconBadge icon="radio" />}
                  trailing={<RemoveButton onPress={() => removeRadio(item.id)} />}
                  onPress={() =>
                    player.current?.slug === slug ? player.toggle() : player.play(streamItem)
                  }
                />
              </Stagger>
            )
          }}
          ListEmptyComponent={
            <EmptyState
              icon="heart"
              title="لا توجد إذاعات في المفضلة"
              hint="احفظ محطة من صفحة الإذاعات."
            />
          }
        />
      ) : null}
    </Screen>
  )
}

const s = StyleSheet.create({
  block: { marginHorizontal: 16, marginBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  removeBtn: { padding: 4 },
})
