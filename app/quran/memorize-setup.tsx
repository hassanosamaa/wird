import React, { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { SURAH_NAMES } from '@/api'
import AYAH_COUNTS from '@/data/ayahCounts.json'
import { useMemorize } from '@/store/memorize'
import { Icon } from '@/components/Icons'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistPage } from '@/components/Playlist'
import {
  Screen, ScreenHeader, ListRow, NumberTile, SearchField,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { MEMORIZE_COVER, sectionsOfSurah, toArabicNum } from '@/memorizeMap'

const SURAHS = Array.from({ length: 114 }, (_, i) => ({
  id: i + 1,
  name: SURAH_NAMES[i + 1] ?? `سورة ${i + 1}`,
  ayahs: (AYAH_COUNTS as number[])[i],
}))

/**
 * Which surah the wird is memorizing, and how many of its ayahs a day.
 * Picking a surah starts the plan over from its first ayah and opens its
 * mind map; the daily count can be changed freely without losing progress.
 */
export default function MemorizeSetupScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const insets = useSafeAreaInsets()
  const { plan, setPlan, memorized } = useMemorize()
  const [q, setQ] = useState('')

  const items = useMemo(() => {
    const t = q.trim()
    return t ? SURAHS.filter((s) => s.name.includes(t) || String(s.id) === t) : SURAHS
  }, [q])

  const choose = (id: number) => {
    if (plan?.scope !== 'surah' || plan.id !== id) setPlan({ scope: 'surah', id })
    router.replace('/quran/memorize' as never)
  }

  const header = (
    <View style={s.top}>
      <SearchField value={q} onChangeText={setQ} placeholder="ابحث عن سورة" />
    </View>
  )

  return (
    <FogScreen cover={MEMORIZE_COVER}>
      <PlaylistPage
        cover={MEMORIZE_COVER}
        fog
        fadeTail={72}
        title="اختر السورة"
        meta="اختار السورة وهنرسم لك خريطتها الذهنية"
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        extraData={memorized}
        pinned={header}
        renderItem={({ item }) => {
          const active = plan?.scope === 'surah' && plan.id === item.id
          const secs = sectionsOfSurah(item.id)
          const parts = secs.length
          const done = secs.filter((x) => memorized[x.id]).length
          return (
            <View style={s.rowGap}>
              <ListRow
                title={`سورة ${item.name}`}
                subtitle={
                  done === parts
                    ? `${toArabicNum(item.ayahs)} آية · محفوظة كاملة ✓`
                    : done > 0
                      ? `${toArabicNum(item.ayahs)} آية · حفظت ${toArabicNum(done)} من ${toArabicNum(parts)} مقاطع`
                      : `${toArabicNum(item.ayahs)} آية · ${toArabicNum(parts)} مقاطع`
                }
                leading={<NumberTile value={toArabicNum(item.id)} active={active} />}
                active={active}
                trailing={active ? <Icon name="check" size={18} color={colors.primary} /> : undefined}
                noChevron
                onPress={() => choose(item.id)}
              />
            </View>
          )
        }}
      />
      <ScreenHeader style={[s.floating, { top: insets.top }]} title="" />
    </FogScreen>
  )
}

const s = StyleSheet.create({
  top: { gap: 14, paddingTop: 8, paddingBottom: 14 },
  block: { gap: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 200 },
  rowGap: { marginBottom: 10 },
  floating: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
})
