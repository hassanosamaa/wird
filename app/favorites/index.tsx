import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { CoverScrollPage } from '@/components/CoverPage'
import { useRouter } from 'expo-router'
import { useFavorites, type FavReciter, type FavSurah, type FavRadio } from '@/store/favorites'
import { useSavedTexts, type SavedText, type SavedKind } from '@/store/savedTexts'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import type { IconName } from '@/components/Icons'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import {
  SegmentedControl, ListRow, IconBadge,
  EmptyState, Stagger, type Segment,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import type { AudioItem } from '@/data'

type Tab = 'ayat' | 'texts' | 'reciters' | 'surahs' | 'radios'

/** What each kept passage is from, by its icon. */
const KIND_ICON: Record<SavedKind, IconName> = {
  ayah: 'mushaf', hadith: 'scroll', seerah: 'mosque', sahaba: 'heart', book: 'book', sunnah: 'leaf',
}

const COVER = require('../../assets/bgSounds/1Sound.jpg')

export default function FavoritesScreen() {
  const router = useRouter()
  const player = usePlayer()
  const { colors } = useTokens()
  const [tab, setTab] = useState<Tab>('ayat')
  const saved = useSavedTexts((x) => x.items)
  const removeSaved = useSavedTexts((x) => x.remove)
  const ayat = saved.filter((x) => x.kind === 'ayah')
  const texts = saved.filter((x) => x.kind !== 'ayah')

  const {
    reciters, surahs, radios,
    removeReciter, removeSurah, removeRadio,
  } = useFavorites()

  const segments: Segment<Tab>[] = [
    { value: 'ayat', label: `الآيات (${ayat.length})`, icon: 'mushaf' },
    { value: 'texts', label: `النصوص (${texts.length})`, icon: 'scroll' },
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

  const radioItem = (item: FavRadio): AudioItem => ({
    slug: `radio-${item.id}`, title: item.name, sheikh: 'بث مباشر', category: 'lectures',
    parentId: '', order: 0, duration: 'مباشر', size: '—',
    description: '', published: true, version: 1, url: item.url,
  })

  return (
    <CoverScrollPage cover={COVER} title="المفضلة" meta="ما حفظته للرجوع إليه">
      {/* Five tabs: they scroll sideways rather than squeeze. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.block}>
        <SegmentedControl segments={segments} selected={tab} onSelect={setTab} compact />
      </ScrollView>

      <View style={s.list}>
        {tab === 'ayat' ? (
          ayat.length ? ayat.map((item, index) => (
            <Stagger key={item.id} index={index}>
              <SavedCard item={item} onOpen={() => router.push(item.route as never)} onRemove={() => removeSaved(item.id)} />
            </Stagger>
          )) : (
            <EmptyState
              icon="favorite"
              title="لسه مفيش آيات في المفضلة"
              hint="وانت بتقرا القرآن اضغط على الآية، واختار «مفضلة» — وتقدر تكمّل لحد الآية اللي تحبها."
            />
          )
        ) : null}

        {tab === 'texts' ? (
          texts.length ? texts.map((item, index) => (
            <Stagger key={item.id} index={index}>
              <SavedCard item={item} onOpen={() => router.push(item.route as never)} onRemove={() => removeSaved(item.id)} />
            </Stagger>
          )) : (
            <EmptyState
              icon="favorite"
              title="لسه مفيش نصوص في المفضلة"
              hint="في الأحاديث والسيرة والكتب وقصص الصحابة: اضغط على أي فقرة واختار «أضف للمفضلة»."
            />
          )
        ) : null}

        {tab === 'reciters' ? (
          reciters.length ? reciters.map((item: FavReciter, index) => (
            <Stagger key={item.id} index={index}>
              <ListRow
                title={item.name}
                subtitle={item.moshafCount ? `${item.moshafCount} رواية` : undefined}
                leading={<IconBadge icon="headphones" />}
                trailing={<RemoveButton onPress={() => removeReciter(item.id)} />}
                onPress={() => router.push(`/reciters/${item.id}` as any)}
              />
            </Stagger>
          )) : (
            <EmptyState
              icon="favorite"
              title="لا يوجد قراء في المفضلة"
              hint="اضغط على القلب في صفحة القارئ لحفظه هنا."
            />
          )
        ) : null}

        {tab === 'surahs' ? (
          surahs.length ? surahs.map((item: FavSurah, index) => (
            <Stagger key={item.id} index={index}>
              <ListRow
                title={item.name}
                leading={<IconBadge icon="book" />}
                trailing={<RemoveButton onPress={() => removeSurah(item.id)} />}
                onPress={() => router.push(`/surahs/${item.id}` as any)}
              />
            </Stagger>
          )) : (
            <EmptyState
              icon="favorite"
              title="لا توجد سور في المفضلة"
              hint="احفظ سورة لتجدها هنا بسرعة."
            />
          )
        ) : null}

        {tab === 'radios' ? (
          radios.length ? radios.map((item: FavRadio, index) => {
            const slug = `radio-${item.id}`
            const isPlaying = player.current?.slug === slug && player.playing
            return (
              <Stagger key={item.id} index={index}>
                <ListRow
                  title={item.name}
                  subtitle="بث مباشر"
                  active={isPlaying}
                  leading={<IconBadge icon="radio" />}
                  trailing={<RemoveButton onPress={() => removeRadio(item.id)} />}
                  onPress={() =>
                    player.current?.slug === slug ? player.toggle() : player.play(radioItem(item))
                  }
                />
              </Stagger>
            )
          }) : (
            <EmptyState
              icon="favorite"
              title="لا توجد إذاعات في المفضلة"
              hint="احفظ محطة من صفحة الإذاعات."
            />
          )
        ) : null}
      </View>
    </CoverScrollPage>
  )
}

/** One kept passage: where it is from, the words, and a way to let it go. */
function SavedCard({ item, onOpen, onRemove }: { item: SavedText; onOpen: () => void; onRemove: () => void }) {
  const { colors, radius, typography } = useTokens()
  const glass = useGlass()
  const ayah = item.kind === 'ayah'
  return (
    <PressableScale onPress={onOpen} haptic="Light" scaleTo={0.985}>
      <View style={[s.card, { borderRadius: radius.xl, borderColor: glass.border }]}>
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
        <View style={s.cardHead}>
          <Icon name={KIND_ICON[item.kind]} size={15} color={colors.primary} />
          <Text numberOfLines={1} style={[s.cardSource, { color: colors.textSecondary, fontFamily: typography.arabicUI }]}>
            {item.source}
          </Text>
          <PressableScale onPress={onRemove} haptic="Medium" scaleTo={0.85}>
            <View style={s.removeBtn}>
              <Icon name="trash" size={16} color={colors.error} />
            </View>
          </PressableScale>
        </View>
        <Text
          numberOfLines={ayah ? 6 : 5}
          style={
            ayah
              ? [s.cardAyah, { color: colors.textPrimary, fontFamily: typography.arabicQuran }]
              : [s.cardText, { color: colors.textPrimary, fontFamily: typography.arabicUI }]
          }
        >
          {item.text}
        </Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 8 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardSource: { flex: 1, fontSize: 12.5, textAlign: 'left' },
  cardAyah: { fontSize: 19, lineHeight: 36, textAlign: 'left', writingDirection: 'rtl' },
  cardText: { fontSize: 14.5, lineHeight: 26, textAlign: 'left', writingDirection: 'rtl' },
  block: { marginBottom: 12 },
  list: { gap: 10 },
  removeBtn: { padding: 4 },
})
