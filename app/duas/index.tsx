import React, { useMemo, useState } from 'react'
import { useRouter } from 'expo-router'
import { DUA_CATEGORIES, duasIn } from '@/duas'
import { SearchField, Stagger, EmptyState } from '@/components/ui'
import { CoverListPage, GlassRow, GlassNum } from '@/components/CoverPage'

const COVER = require('../../assets/bgSounds/azkarDuasBg.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Every occasion in the book, by name — waking, travel, sickness, a funeral,
 * the marketplace, the two Eids. A hundred and thirty-five of them, which is
 * why this opens on a search rather than a list to scroll through.
 */
export default function DuasListScreen() {
  const router = useRouter()
  const [q, setQ] = useState('')

  const filtered = useMemo(() => {
    const needle = q.trim()
    if (!needle) return DUA_CATEGORIES
    return DUA_CATEGORIES.filter((c) => c.includes(needle))
  }, [q])

  return (
    <CoverListPage
      cover={COVER}
      title="الأدعية"
      meta={`${toArabicNum(DUA_CATEGORIES.length)} موضعًا من حصن المسلم`}
      pinned={<SearchField value={q} onChangeText={setQ} placeholder="ابحث عن موضع — السفر، النوم، المرض…" />}
        data={filtered}
        keyExtractor={(c) => c}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item, index }) => (
          <Stagger index={index}>
            <GlassRow
              title={item}
              titleLines={2}
              subtitle={`${toArabicNum(duasIn(item).length)} ${duasIn(item).length === 1 ? 'دعاء' : 'أدعية'}`}
              leading={<GlassNum value={toArabicNum(DUA_CATEGORIES.indexOf(item) + 1)} />}
              onPress={() =>
                router.push({
                  pathname: '/duas/[id]',
                  params: { id: String(DUA_CATEGORIES.indexOf(item)), title: item },
                } as never)
              }
            />
          </Stagger>
        )}
        ListEmptyComponent={
          <EmptyState icon="beads" title="لا يوجد موضع بهذا الاسم" />
        }
      />
  )
}

