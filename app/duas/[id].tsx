import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { DUA_CATEGORIES, duasIn } from '@/duas'
import { SurfaceCard, EmptyState, Stagger, GlassScope } from '@/components/ui'
import { CoverListPage } from '@/components/CoverPage'

const COVER = require('../../assets/bgSounds/azkarDuasBg.jpg')
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** One occasion's worth of supplication, read straight from the book. */
export default function DuaCategoryScreen() {
  const { id, title } = useLocalSearchParams<{ id: string; title: string }>()
  const { colors, radius, typography } = useTokens()

  const category = DUA_CATEGORIES[Number(id)] ?? title ?? ''
  const duas = duasIn(category)

  return (
    <GlassScope.Provider value>
      <CoverListPage
        cover={COVER}
        title={title || category}
        meta={`${toArabicNum(duas.length)} ${duas.length === 1 ? 'دعاء' : 'أدعية'} · من حصن المسلم`}
        data={duas}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={s.list}
        renderItem={({ item, index }) => (
          <Stagger index={index}>
            <SurfaceCard padding={18}>
              <Text
                style={[
                  s.zekr,
                  {
                    color: colors.textPrimary,
                    fontSize: typography.quranDefault * 0.85,
                    lineHeight: typography.quranDefault * 0.85 * typography.lineHeightArabic,
                    fontFamily: typography.arabicBook,
                  },
                ]}
              >
                {item.zekr}
              </Text>

              {item.count != null && item.count > 1 ? (
                <View
                  style={[
                    s.countBadge,
                    { borderRadius: radius.sm, borderColor: alpha(colors.secondary, 0.4) },
                  ]}
                >
                  <Text style={[s.countText, { color: colors.secondary }]}>
                    {toArabicNum(item.count)} مرات
                  </Text>
                </View>
              ) : null}

              {item.description ? (
                <View style={[s.fadlWrap, { borderTopColor: colors.separator }]}>
                  <Text style={[s.fadl, { color: colors.textSecondary }]}>{item.description}</Text>
                </View>
              ) : null}

              {item.reference ? (
                <Text style={[s.ref, { color: colors.textSecondary }]}>{item.reference}</Text>
              ) : null}
            </SurfaceCard>
          </Stagger>
        )}
        ListEmptyComponent={<EmptyState icon="beads" title="لا توجد أدعية في هذا الموضع" />}
      />
    </GlassScope.Provider>
  )
}

const s = StyleSheet.create({
  list: { gap: 12 },
  zekr: { textAlign: 'center', writingDirection: 'rtl' },
  countBadge: {
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 10,
  },
  countText: { fontSize: 11, fontWeight: '700' },
  fadlWrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, marginTop: 12 },
  fadl: { fontSize: 12, lineHeight: 20, textAlign: 'left', writingDirection: 'rtl' },
  ref: { fontSize: 10, textAlign: 'left', marginTop: 8, writingDirection: 'rtl' },
})
