import React, { useEffect, useMemo } from 'react'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useNoteReading } from '@/store/lastReading'
import { SAHABA, SAHABA_KEY, SAHABA_SOURCE, SAHABA_TITLE } from '@/sahaba'
import { useUnlocks, useItemMarked } from '@/store/unlocks'
import { toggleItem } from '@/store/progress'
import { ScreenHeader, EmptyState } from '@/components/ui'
import { BookMeta, BookScreen, pageOf, VintageButton } from '@/components/BookScreen'
import { BookReader } from '@/components/BookReader'
import { SaveSource } from '@/components/SaveSheet'
import { textBlocks } from '@/reading/pages'

/** One Companion's story, a book like the others. */
export default function SahabiScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const index = Number(id)
  const sahabi = SAHABA[index]
  const item = index + 1
  const router = useRouter()

  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marked = useItemMarked(SAHABA_KEY, item, SAHABA.length)

  useEffect(() => { ensureStarted(SAHABA_KEY) }, [ensureStarted])
  useNoteReading(SAHABA_TITLE, sahabi?.name, `/sahaba/${id}`)

  const text = useMemo(
    () =>
      sahabi
        ? sahabi.sections.flatMap((section, i) =>
            textBlocks(section.paragraphs.join('\n'), {
              title: i === 0 ? `${sahabi.name} رضي الله ${sahabi.female ? 'عنها' : 'عنه'}` : undefined,
              heading: section.title ?? undefined,
            }))
        : [],
    [sahabi],
  )

  if (!sahabi) {
    return (
      <BookScreen>
        <ScreenHeader title={SAHABA_TITLE} />
        <EmptyState icon="book" title="تعذّر العثور على هذه القصة" />
      </BookScreen>
    )
  }

  const end = (
    <>
      <VintageButton
        solid={!marked}
        done={marked}
        icon="check"
        onPress={() => toggleItem(SAHABA_KEY, SAHABA_KEY, item, SAHABA.length)}
        label={marked ? 'قريتها ✓ — اضغط لو عايز تشيل العلامة' : 'قريتها — علّم عليها'}
      />
      <VintageButton
        icon="link"
        onPress={() => router.push({ pathname: '/sahaba/map', params: { id: sahabi.id } } as never)}
        label={`علاقات${sahabi.female ? 'ها' : 'ه'} بالصحابة — على الخريطة`}
      />
      <BookMeta center>القصة {pageOf(item, SAHABA.length)} · {SAHABA_SOURCE}</BookMeta>
    </>
  )

  return (
    // A tap on a paragraph offers to keep it in «المفضلة».
    <SaveSource value={{ kind: 'sahaba', source: `${SAHABA_TITLE} · ${sahabi.name}`, route: `/sahaba/${id}` }}>
      <BookReader key={id} book={SAHABA_TITLE} blocks={[...text, { node: end }]} />
    </SaveSource>
  )
}
