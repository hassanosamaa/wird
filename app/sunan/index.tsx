import React, { useMemo, useState } from 'react'
import { StyleSheet, Switch, View } from 'react-native'
import { useRouter } from 'expo-router'
import { getPrayerDay } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePrayerSettings } from '@/store/prayer'
import { useSavedTexts } from '@/store/savedTexts'
import { useGrown, useSunan } from '@/store/sunan'
import { bookSunnahEves } from '@/sunnahRemind'
import { searchSunan, sunanOf, SUNAN, SUNAN_SECTIONS, SUNAN_TITLE, toArabicNum, type Sunnah } from '@/sunan'
import { SUNAN_ART } from '@/libraryArt'
import { CoverListPage, GlassRow } from '@/components/CoverPage'
import { EmptyState, IconBadge, SearchField, SectionHeading } from '@/components/ui'
import { Icon } from '@/components/Icons'
import { SunnahTodayCard } from '@/components/sunan/SunnahTodayCard'
import { SunnahRow } from '@/components/sunan/SunnahRow'
import { useTokens } from '@/theme/ThemeProvider'

const NONE: Sunnah[] = []

/** «أحيِ سنة»: today's sunnah, the garden, and the seven sections to look through. */
export default function SunanScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const { city, country, method, tune } = usePrayerSettings()
  const { data: day } = useApi(() => getPrayerDay(city, country, method), [city, country, method, tune])
  const grown = useGrown()
  const counts = useSunan((s) => s.counts)
  const eves = useSunan((s) => s.eves)
  const saved = useSavedTexts((s) => s.items.filter((x) => x.kind === 'sunnah').length)
  const [search, setSearch] = useState('')
  const searching = search.trim().length > 0
  const found = useMemo(() => (searching ? searchSunan(search) : NONE), [search, searching])
  const arrow = <Icon name="arrow" size={15} color={colors.iconInactive} />

  return (
    <CoverListPage
      cover={SUNAN_ART}
      gilt="rows"
      title={SUNAN_TITLE}
      meta={`سنة معاك لحد ما تطبّقها · زرعت ${toArabicNum(grown)} من ${toArabicNum(SUNAN.length)}`}
      pinned={<SearchField value={search} onChangeText={setSearch} placeholder="ابحث في السنن…" />}
      data={found}
      keyExtractor={(x) => String(x.n)}
      renderItem={({ item }) => <SunnahRow sunnah={item} />}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={searching ? <EmptyState icon="search" title="مفيش سنة بالكلام ده" hint="جرّب كلمة تانية، زي «السواك» أو «السفر»." /> : undefined}
      ListHeaderComponent={searching ? <View style={s.gap} /> : (
        <View style={s.head}>
          <SunnahTodayCard day={day} />
          <View style={s.gap} />
          <GlassRow
            title="حديقة السنن"
            subtitle={grown ? `${toArabicNum(grown)} زرعة من ${toArabicNum(SUNAN.length)}` : 'كل سنة تطبّقها تنبت زرعة'}
            leading={<IconBadge icon="leaf" />}
            trailing={arrow}
            onPress={() => router.push('/sunan/garden' as never)}
          />
          <GlassRow
            title="المفضلة"
            subtitle={saved ? `${toArabicNum(saved)} من السنن` : 'السنن اللي حفظتها ترجع لها'}
            leading={<IconBadge icon="favorite" />}
            trailing={arrow}
            onPress={() => router.push('/sunan/section/favorites' as never)}
          />

          <SectionHeading title="استكشف السنن" />
          {SUNAN_SECTIONS.map((x) => {
            const all = sunanOf(x.key)
            const done = all.filter((y) => (counts[y.n] ?? 0) > 0).length
            return (
              <GlassRow
                key={x.key}
                title={x.title}
                subtitle={`${toArabicNum(all.length)} ${all.length > 10 ? 'سنة' : 'سنن'}${done ? ` · طبّقت ${toArabicNum(done)}` : ''}`}
                leading={<IconBadge icon={x.icon} />}
                trailing={arrow}
                onPress={() => router.push(`/sunan/section/${x.key}` as never)}
              />
            )
          })}

          <View style={s.gap} />
          <GlassRow
            title="تذكير قبل عرفة وعاشوراء"
            subtitle="إشعار قبلها بيوم عشان تنوي الصيام"
            leading={<IconBadge icon="bell" />}
            trailing={
              <Switch
                value={eves}
                onValueChange={(on) => { useSunan.getState().setEves(on); void bookSunnahEves() }}
                trackColor={{ true: colors.primary, false: colors.borderControl }}
                accessibilityLabel="تذكير قبل عرفة وعاشوراء"
              />
            }
          />
        </View>
      )}
    />
  )
}

const s = StyleSheet.create({
  head: { paddingTop: 12 },
  gap: { height: 12 },
})
