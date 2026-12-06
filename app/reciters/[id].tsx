import React, { useMemo, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  parseSurahList, SURAH_NAMES,
  type Reciter, type ApiMoshaf,
} from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { surahAudioItem } from '@/recitation'
import { rememberAudio } from '@/audioRegistry'
import { useFavorites } from '@/store/favorites'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistControls, PlaylistPage, TrackRow } from '@/components/Playlist'
const SUWAR_COVER = require('../../assets/bgSounds/SuwarBg.jpg')
import {
  Screen, ScreenHeader, HeaderAction, ListRow,
  EmptyState, Stagger, IconBadge,
} from '@/components/ui'
import { SearchField } from '@/components/ui/SearchField'
import { normalizeAr } from '@/data'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}


interface SurahSection {
  moshaf: ApiMoshaf
  data: number[]
}

export default function ReciterDetailScreen() {
  const params = useLocalSearchParams<{ id: string; data: string }>()
  const player = usePlayer()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { colors } = useTokens()
  const { hasReciter, addReciter, removeReciter } = useFavorites()

  /**
   * Which recitation is open, by moshaf id.
   *
   * The page used to lay every recitation out at once, one after another,
   * so a reciter with five of them opened on six hundred rows and the
   * question of which recording you wanted was answered by scrolling.
   * Now it is asked first.
   */
  const [openMoshaf, setOpenMoshaf] = useState<number | null>(null)
  /** A surah by name («الكهف», «كهف») or by number («١٨», «18»). */
  const [query, setQuery] = useState('')

  const reciter: Reciter | null = useMemo(() => {
    try { return JSON.parse(params.data) } catch { return null }
  }, [params.data])

  const sections: SurahSection[] = useMemo(() => {
    if (!reciter?.moshaf) return []
    return reciter.moshaf.map((m) => ({
      moshaf: m,
      data: parseSurahList(m.surah_list),
    }))
  }, [reciter])

  if (!reciter) {
    return (
      <Screen>
        <ScreenHeader title="القارئ" />
        <EmptyState icon="mic" title="تعذّر عرض بيانات القارئ" />
      </Screen>
    )
  }

  // One recitation is no choice at all, so it opens straight away.
  const only = sections.length === 1 ? sections[0] : null
  const chosen =
    only ?? sections.find((sec) => Number(sec.moshaf.id) === openMoshaf) ?? null

  const isFav = hasReciter(reciter.id ?? '')
  const totalSurahs = sections.reduce((sum, sec) => sum + sec.data.length, 0)

  const toggleFav = () => {
    if (isFav) {
      removeReciter(reciter.id ?? '')
    } else {
      addReciter({
        id: reciter.id ?? '',
        name: reciter.name ?? 'قارئ',
        moshafCount: reciter.moshaf?.length ?? 0,
      })
    }
  }

  const queueOf = (sec: SurahSection) =>
    sec.data.map((sid) => surahAudioItem(reciter, sec.moshaf, sid))

  const chosenQueue = chosen ? queueOf(chosen) : []

  const q = normalizeAr(query).replace(/^سوره\s*/, '')
  const qNum = q.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  // The list narrows; the queue stays the whole recitation, so playing on carries past the match.
  const shown = !chosen || !q
    ? chosen?.data ?? []
    : chosen.data.filter((sid) =>
        /^\d+$/.test(qNum)
          ? String(sid).startsWith(qNum)
          : normalizeAr(SURAH_NAMES[sid] ?? '').replace(/^ال/, '').includes(q.replace(/^ال/, '')))
  const listPlaying = !!player.current && chosenQueue.some((q) => q.slug === player.current?.slug)

  /** The big button: carry on with what is loaded from here, or start the recitation. */
  const playAll = () => {
    if (listPlaying) { player.toggle(); return }
    if (chosenQueue.length === 0) return
    const first = player.shuffle
      ? chosenQueue[Math.floor(Math.random() * chosenQueue.length)]
      : chosenQueue[0]
    player.play(first, chosenQueue)
  }

  if (!chosen) {
    return (
      <Screen>
        <ScreenHeader
          title={reciter.name ?? 'قارئ'}
          subtitle={`${toArabicNum(reciter.moshaf?.length ?? 0)} رواية · ${toArabicNum(totalSurahs)} سورة`}
          right={
            <HeaderAction
              icon="heart"
              onPress={toggleFav}
              tint={isFav ? colors.error : colors.textSecondary}
              active={isFav}
            />
          }
        />
        <FlatList
          data={sections}
          keyExtractor={(sec) => String(sec.moshaf.id)}
          contentContainerStyle={s.moshafList}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: sec, index }) => (
            <Stagger index={index}>
              <ListRow
                title={sec.moshaf.name ?? 'رواية'}
                subtitle={`${toArabicNum(sec.data.length)} سورة`}
                leading={<IconBadge icon="book" />}
                onPress={() => { setQuery(''); setOpenMoshaf(Number(sec.moshaf.id)) }}
              />
            </Stagger>
          )}
          ListEmptyComponent={
            <EmptyState icon="mic" title="لا توجد روايات متاحة لهذا القارئ" />
          }
        />
      </Screen>
    )
  }

  // One recitation, laid out as a playlist: the cover, the name, the big
  // play button, then every surah as a track under it.
  return (
    <FogScreen cover={SUWAR_COVER}>
      <PlaylistPage
        cover={SUWAR_COVER}
        fog
        fadeTail={72}
        title={reciter.name ?? 'قارئ'}
        meta={`${chosen.moshaf.name ?? 'رواية'} · ${toArabicNum(chosen.data.length)} سورة`}
        data={shown}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(sid) => String(sid)}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        initialNumToRender={14}
        ListHeaderComponent={
          <View style={s.head}>
          <PlaylistControls
            playing={listPlaying && player.playing}
            onPlay={playAll}
            actions={[
              {
                icon: 'heart',
                label: isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة',
                on: isFav,
                tint: isFav ? colors.error : undefined,
                onPress: toggleFav,
              },
              {
                icon: 'shuffle',
                label: 'ترتيب عشوائي',
                on: player.shuffle,
                onPress: () => player.setShuffle(!player.shuffle),
              },
            ]}
          />
          <SearchField value={query} onChangeText={setQuery} placeholder="دوّر على سورة بالاسم أو الرقم" />
          </View>
        }
        renderItem={({ item: surahId }) => {
          const audioItem = surahAudioItem(reciter, chosen.moshaf, surahId)
          const active = player.current?.slug === audioItem.slug
          return (
            <TrackRow
              cover={SUWAR_COVER}
              title={SURAH_NAMES[surahId] ?? `سورة ${surahId}`}
              subtitle={`${toArabicNum(surahId)} · ${reciter.name ?? ''}`}
              active={active}
              playing={active && player.playing}
              onPress={() => (active ? player.toggle() : player.play(audioItem, chosenQueue))}
              // The surah's own page, where saving it for offline lives.
              end={{
                icon: 'more',
                label: 'صفحة السورة',
                onPress: () => {
                  rememberAudio(audioItem, chosenQueue)
                  router.push(`/audio/${audioItem.slug}` as never)
                },
              }}
            />
          )
        }}
        ListEmptyComponent={
          <EmptyState icon="book" title={q ? 'مفيش سورة بالاسم ده في الرواية دي' : 'لا توجد سور في هذه الرواية'} />
        }
      />
      {/* Floats over the cover, so the picture runs to the top of the screen. */}
      <ScreenHeader
        style={[s.floatingBack, { top: insets.top }]}
        title=""
        // Backing out of a recitation returns to the list of them, not off
        // the page — unless there was only ever one to choose from.
        onBack={!only ? () => { setQuery(''); setOpenMoshaf(null) } : undefined}
      />
    </FogScreen>
  )
}


const s = StyleSheet.create({
  moshafList: { paddingHorizontal: 16, paddingBottom: 200, gap: 10 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 2 },
  head: { gap: 12, marginBottom: 6 },
  floatingBack: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
})
