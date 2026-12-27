import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { stageOf, useGrown, useSunan } from '@/store/sunan'
import { sunanOf, SUNAN, SUNAN_SECTIONS, toArabicNum, type SunnahSection } from '@/sunan'
import { SUNAN_ART } from '@/libraryArt'
import { CoverListPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { GiltEdge } from '@/components/GoldFrame'
import { PressableScale } from '@/components/PressableScale'
import { Stagger, useFogPalette } from '@/components/ui'
import { Plant } from '@/components/sunan/Plant'
import { useTokens } from '@/theme/ThemeProvider'

/** The garden: a bed for each section, a place for each of the hundred. */
export default function GardenScreen() {
  const grown = useGrown()
  const { ON_FOG } = useFogPalette()
  const { typography } = useTokens()
  const left = SUNAN.length - grown
  return (
    <CoverListPage
      cover={SUNAN_ART}
      gilt="rows"
      title="حديقة السنن"
      meta={left ? `${toArabicNum(grown)} زرعة · فاضل ${toArabicNum(left)}` : 'الحديقة اكتملت، ما شاء الله'}
      data={SUNAN_SECTIONS}
      keyExtractor={(x) => x.key}
      initialNumToRender={2}
      windowSize={5}
      ListHeaderComponent={
        <Text style={[s.intro, { color: ON_FOG.muted, fontSize: typography.body }]}>
          كل سنة تطبّقها تنبت زرعة، وكل ما تكررها تكبر. اضغط على أي مكان تعرف سنته.
        </Text>
      }
      renderItem={({ item, index }) => <Stagger index={index}><Bed section={item} /></Stagger>}
    />
  )
}

function Bed({ section }: { section: SunnahSection }) {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const glass = useGlass()
  const counts = useSunan((x) => x.counts)
  const all = sunanOf(section.key)
  const done = all.filter((x) => (counts[x.n] ?? 0) > 0).length
  return (
    <View style={[s.bed, { borderRadius: radius.card, padding: spacing.md }]}>
      <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.card} />
      <GiltEdge radius={radius.card} />
      <View style={s.head}>
        <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.bodyLarge }]}>{section.title}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: typography.caption }}>
          {toArabicNum(done)} من {toArabicNum(all.length)}
        </Text>
      </View>
      <View style={s.plots}>
        {all.map((x) => (
          <PressableScale
            key={x.n}
            style={s.plot}
            onPress={() => router.push(`/sunan/${x.n}` as never)}
            haptic="Light"
            scaleTo={0.92}
            accessibilityLabel={`${x.name}، ${counts[x.n] ? 'مزروعة' : 'لسه بذرة'}`}
          >
            <View style={s.center}><Plant kind={section.key} stage={stageOf(counts[x.n])} size={50} /></View>
          </PressableScale>
        ))}
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  intro: { textAlign: 'left', writingDirection: 'rtl', lineHeight: 25, paddingVertical: 14 },
  bed: { overflow: 'hidden', marginBottom: 14, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontWeight: '800', textAlign: 'left' },
  plots: { flexDirection: 'row', flexWrap: 'wrap' },
  plot: { width: '20%' },
  center: { alignItems: 'center' },
})
