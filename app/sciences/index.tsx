import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { SCIENCE_BOOKS, SCIENCES_ART, SCIENCES_TITLE, toArabicNum, type SciBookEntry } from '@/sciences'
import { Stagger, useFogPalette } from '@/components/ui'
import { CoverListPage } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'

const PAD = 16
const GAP = 14
const COLUMNS = 2
/** A book's proportions: its cover is 1747 × 2481. */
const ASPECT = 2481 / 1747

/**
 * «علوم شرعية»: the books of the sciences — العقيدة first, الفقه and الأصول
 * to follow — standing on the shelf by their covers, two by two.
 */
export default function SciencesScreen() {
  const router = useRouter()
  return (
    <CoverListPage
      cover={SCIENCES_ART}
      title={SCIENCES_TITLE}
      meta={SCIENCE_BOOKS.map((b) => b.science).join(' · ')}
      data={SCIENCE_BOOKS}
      keyExtractor={(b) => b.id}
      numColumns={COLUMNS}
      columnWrapperStyle={s.columns}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <BookCard item={item} onPress={() => router.push(`/sciences/${item.id}` as never)} />
        </Stagger>
      )}
    />
  )
}

/** One book, upright: its cover, a shadow of a spine, its name under it. */
function BookCard({ item, onPress }: { item: SciBookEntry; onPress: () => void }) {
  const win = useWindowDimensions()
  const fog = useFogPalette()
  const w = Math.floor((win.width - PAD * 2 - GAP * (COLUMNS - 1)) / COLUMNS)
  const h = Math.round(w * ASPECT)
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97} accessibilityLabel={item.title}>
      <View style={{ width: w }}>
        <View style={[s.book, { width: w, height: h }]}>
          <Image source={item.bookCover} style={{ width: w, height: h }} resizeMode="cover" />
          {/* The spine: a soft shade down the binding edge, on the right as an Arabic book is bound. */}
          <LinearGradient
            colors={['rgba(0,0,0,0.35)', 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0)']}
            locations={[0, 0.04, 0.12]}
            start={{ x: 1, y: 0.5 }}
            end={{ x: 0, y: 0.5 }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        </View>
        <Text style={[s.title, { color: fog.ON_FOG.text }]} numberOfLines={1}>{item.title}</Text>
        <Text style={[s.sub, { color: fog.ON_FOG.muted }]} numberOfLines={1}>
          {toArabicNum(item.chapters)} بابًا · {toArabicNum(item.lessons)} درسًا
        </Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  columns: { gap: GAP },
  sep: { height: 18 },
  book: {
    // Bound at the start (the right, in Arabic): square at the spine, round at the fore-edge.
    borderTopStartRadius: 4, borderBottomStartRadius: 4,
    borderTopEndRadius: 10, borderBottomEndRadius: 10,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.25)',
  },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'left', marginTop: 10 },
  sub: { fontSize: 12, fontWeight: '600', textAlign: 'left', marginTop: 2 },
})
