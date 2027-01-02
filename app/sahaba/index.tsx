import React, { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { normalizeAr } from '@/data'
import { SAHABA, SAHABA_KEY, SAHABA_SOURCE, SAHABA_TITLE } from '@/sahaba'
import { useUnlocks, useMarks } from '@/store/unlocks'
import { EmptyState, SearchField, Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { ContinueReading, ReadRow, type BookItem } from '@/components/ContinueCard'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { SAHABA_ART } from '@/libraryArt'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Each story with its place in the full list (its number, mark and route) and the text the search reads. */
const ROWS = SAHABA.map((sahabi, index) => {
  const text = normalizeAr(`${sahabi.name} ${sahabi.title}`)
  // Also without spaces, so «عبدالله» finds «عبد الله».
  return { sahabi, index, text: `${text} ${text.replace(/ /g, '')}` }
})

const ITEMS: BookItem[] = SAHABA.map((x, i) => ({ id: String(i), title: x.name, route: `/sahaba/${i}` }))

/** The Companions' stories, in the cover look of the other reading lists; a tick on each one read. */
export default function SahabaScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marks = useMarks(SAHABA_KEY, SAHABA.length)
  const done = Object.keys(marks).length
  const [search, setSearch] = useState('')
  const query = normalizeAr(search)

  const rows = useMemo(() => {
    if (!query) return ROWS
    const words = query.split(' ')
    return ROWS.filter((row) => words.every((w) => row.text.includes(w)))
  }, [query])

  useEffect(() => { ensureStarted(SAHABA_KEY) }, [ensureStarted])

  return (
    <CoverListPage
      cover={SAHABA_ART}
      gilt="rows"
      title={SAHABA_TITLE}
      meta={done
        ? `${toArabicNum(SAHABA.length)} قصة · قريت ${toArabicNum(done)}`
        : `${toArabicNum(SAHABA.length)} قصة · اقراها لأولادك`}
      note={SAHABA_SOURCE}
      pinned={<SearchField value={search} onChangeText={setSearch} placeholder="ابحث باسم الصحابي أو لقبه…" />}
      data={rows}
      keyExtractor={(item) => item.sahabi.id}
      keyboardShouldPersistTaps="handled"
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      // The map of how they are tied to one another, before the stories; out of the way of a search.
      ListHeaderComponent={query ? <View style={{ height: 12 }} /> : (
        <View style={{ paddingBottom: 10 }}>
          <ContinueReading book={SAHABA_KEY} items={ITEMS} />
          <GlassRow
            title="خريطة الصحابة"
            subtitle="مين قريب مين؟ ومين أسلم على إيد مين؟"
            leading={<Icon name="link" size={22} color={colors.primary} />}
            trailing={<Icon name="chevron" size={16} color={colors.textSecondary} />}
            onPress={() => router.push('/sahaba/map' as never)}
          />
        </View>
      )}
      ListEmptyComponent={<EmptyState icon="search" title="مفيش صحابي بالاسم ده" />}
      renderItem={({ item: { sahabi, index }, index: position }) => (
        <Stagger index={position}>
          <ReadRow
            book={SAHABA_KEY}
            item={String(index)}
            title={sahabi.name}
            subtitle={sahabi.title}
            leading={<GlassNum value={toArabicNum(index + 1)} />}
            trailing={marks[index + 1] != null ? <Icon name="check" size={18} color={colors.success} /> : undefined}
            onPress={() => router.push(`/sahaba/${index}` as never)}
          />
        </Stagger>
      )}
    />
  )
}
