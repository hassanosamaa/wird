import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import {
  getTafasirEditions, getTafsir, SURAH_NAMES,
  type ApiTafsirEdition, type ApiTafsirEntry,
} from '@/api'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import {
  Screen, ScreenHeader, SearchField, ListRow, IconBadge,
  SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import type { AudioItem } from '@/data'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

type Step = 'editions' | 'entries'

export default function TafasirScreen() {
  const player = usePlayer()
  const { colors } = useTokens()

  const [step, setStep] = useState<Step>('editions')
  const [edition, setEdition] = useState<ApiTafsirEdition | null>(null)
  const [query, setQuery] = useState('')

  const [editions, setEditions] = useState<ApiTafsirEdition[]>([])
  const [editionsLoading, setEditionsLoading] = useState(true)
  const [editionsError, setEditionsError] = useState<string | null>(null)

  const [entries, setEntries] = useState<ApiTafsirEntry[]>([])
  const [entriesLoading, setEntriesLoading] = useState(false)
  const [entriesError, setEntriesError] = useState<string | null>(null)

  // ── Editions ──────────────────────────────────────────────────────────────
  const loadEditions = useCallback(() => {
    setEditionsLoading(true)
    setEditionsError(null)
    getTafasirEditions('ar')
      .then(setEditions)
      .catch(() => setEditionsError('تعذّر تحميل قائمة التفاسير'))
      .finally(() => setEditionsLoading(false))
  }, [])

  useEffect(loadEditions, [loadEditions])

  // ── Entries for the chosen edition ────────────────────────────────────────
  const loadEntries = useCallback((ed: ApiTafsirEdition) => {
    setEntriesLoading(true)
    setEntriesError(null)
    getTafsir({ tafsir: Number(ed.id), language: 'ar' })
      .then((data) => setEntries(data?.soar ?? []))
      .catch(() => setEntriesError('تعذّر تحميل التفسير'))
      .finally(() => setEntriesLoading(false))
  }, [])

  const openEdition = (ed: ApiTafsirEdition) => {
    setEdition(ed)
    setQuery('')
    setStep('entries')
    loadEntries(ed)
  }

  const filteredEntries = useMemo(() => {
    const t = query.trim()
    if (!t) return entries
    return entries.filter((e) => {
      const sura = Number(e.sura_id ?? 0)
      return (
        String(e.name ?? '').includes(t) ||
        (SURAH_NAMES[sura] ?? '').includes(t) ||
        String(sura).includes(t)
      )
    })
  }, [entries, query])

  const playEntry = (entry: ApiTafsirEntry, index: number) => {
    if (!entry.url) return

    const queue: AudioItem[] = filteredEntries
      .filter((e) => e.url)
      .map((e) => makeItem(e, edition?.name ?? ''))

    player.play(makeItem(entry, edition?.name ?? ''), queue)
  }

  const goBack = step === 'editions' ? undefined : () => setStep('editions')

  return (
    <Screen>
      <ScreenHeader
        title="التفاسير"
        subtitle={
          step === 'editions'
            ? 'اختر تفسيرًا للاستماع'
            : edition?.name ?? undefined
        }
        onBack={goBack}
      />

      {/* ── Step 1: pick an edition ────────────────────────────────────── */}
      {step === 'editions' ? (
        <>
          {editionsLoading ? <SkeletonList count={5} /> : null}
          {editionsError && !editionsLoading ? (
            <ErrorState message={editionsError} onRetry={loadEditions} />
          ) : null}
          {!editionsLoading && !editionsError ? (
            <FlatList
              data={editions}
              keyExtractor={(e) => String(e.id)}
              contentContainerStyle={s.list}
              showsVerticalScrollIndicator={false}
              renderItem={({ item, index }) => (
                <Stagger index={index}>
                  <ListRow
                    title={item.name ?? 'تفسير'}
                    leading={<IconBadge icon="book" color={colors.secondary} />}
                    onPress={() => openEdition(item)}
                  />
                </Stagger>
              )}
              ListEmptyComponent={
                <EmptyState icon="book" title="لا تتوفر تفاسير حاليًا" />
              }
            />
          ) : null}
        </>
      ) : null}

      {/* ── Step 2: pick a recording ───────────────────────────────────── */}
      {step === 'entries' ? (
        <>
          {!entriesLoading && !entriesError && entries.length > 0 ? (
            <View style={s.searchBlock}>
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="ابحث باسم السورة…"
              />
            </View>
          ) : null}

          {entriesLoading ? <SkeletonList count={6} /> : null}
          {entriesError && !entriesLoading ? (
            <ErrorState
              message={entriesError}
              onRetry={() => edition && loadEntries(edition)}
            />
          ) : null}
          {!entriesLoading && !entriesError ? (
            <FlatList
              data={filteredEntries}
              keyExtractor={(e, i) => String(e.id ?? `${e.sura_id}-${i}`)}
              contentContainerStyle={s.list}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item, index }) => {
                const slug = entrySlug(item)
                const active = player.current?.slug === slug
                const isPlaying = active && player.playing
                const sura = Number(item.sura_id ?? 0)
                return (
                  <Stagger index={index}>
                    <ListRow
                      title={item.name ?? SURAH_NAMES[sura] ?? 'تفسير'}
                      subtitle={sura ? SURAH_NAMES[sura] ?? `سورة ${toArabicNum(sura)}` : undefined}
                      active={active}
                      leading={<IconBadge icon={isPlaying ? 'pause' : 'play'} />}
                      noChevron
                      trailing={
                        <Icon
                          name={isPlaying ? 'pause' : 'play'}
                          size={18}
                          color={colors.primary}
                        />
                      }
                      onPress={() =>
                        active ? player.toggle() : playEntry(item, index)
                      }
                    />
                  </Stagger>
                )
              }}
              ListEmptyComponent={
                <EmptyState
                  icon="book"
                  title={query ? 'لا توجد نتائج' : 'لا توجد تسجيلات لهذا التفسير'}
                  actionLabel={query ? undefined : 'اختيار تفسير آخر'}
                  onAction={query ? undefined : () => setStep('editions')}
                />
              }
            />
          ) : null}
        </>
      ) : null}
    </Screen>
  )
}

function entrySlug(entry: ApiTafsirEntry): string {
  return `tafsir-${entry.tafsir_id}-${entry.id ?? entry.sura_id}`
}

function makeItem(entry: ApiTafsirEntry, editionName: string): AudioItem {
  const sura = Number(entry.sura_id ?? 0)
  return {
    slug: entrySlug(entry),
    title: entry.name ?? SURAH_NAMES[sura] ?? 'تفسير',
    sheikh: editionName,
    category: 'quran',
    parentId: String(entry.tafsir_id ?? ''),
    order: sura,
    duration: '--:--',
    size: '~',
    description: '',
    published: true,
    version: 1,
    url: entry.url ?? undefined,
  }
}

const s = StyleSheet.create({
  searchBlock: { marginHorizontal: 16, marginBottom: 12 },
  list: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
})
