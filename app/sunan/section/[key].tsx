import React from 'react'
import { useLocalSearchParams } from 'expo-router'
import { useSavedTexts } from '@/store/savedTexts'
import { SUNAN, sunanOf, SUNAN_SECTIONS, SUNAN_TITLE, toArabicNum } from '@/sunan'
import { SUNAN_ART } from '@/libraryArt'
import { CoverListPage } from '@/components/CoverPage'
import { EmptyState, Stagger } from '@/components/ui'
import { SunnahRow } from '@/components/sunan/SunnahRow'

/** One section's sunan, or the ones kept in «المفضلة». */
export default function SunanSectionScreen() {
  const { key } = useLocalSearchParams<{ key: string }>()
  const saved = useSavedTexts((s) => s.items)
  const section = SUNAN_SECTIONS.find((x) => x.key === key)
  const data = section
    ? sunanOf(section.key)
    : SUNAN.filter((x) => saved.some((i) => i.kind === 'sunnah' && i.route === `/sunan/${x.n}`))

  return (
    <CoverListPage
      cover={SUNAN_ART}
      gilt="rows"
      title={section?.title ?? 'السنن المفضلة'}
      meta={`${SUNAN_TITLE} · ${toArabicNum(data.length)} ${data.length > 2 && data.length < 11 ? 'سنن' : 'سنة'}`}
      data={data}
      keyExtractor={(x) => String(x.n)}
      renderItem={({ item, index }) => <Stagger index={index}><SunnahRow sunnah={item} /></Stagger>}
      ListEmptyComponent={
        <EmptyState icon="favorite" title="لسه مفيش سنن في المفضلة" hint="افتح أي سنة واضغط «أضف للمفضلة»." />
      }
    />
  )
}
