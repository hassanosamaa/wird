import React from 'react'
import { Image, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { SEERAH, SEERAH_TITLE } from '@/seerah'
import { HADITHS } from '@/hadithNawawi'
import { NAMES } from '@/namesOfAllah'
import { TAZKIYAH_BOOKS } from '@/tazkiyahBooks'
import { SAHABA, SAHABA_TITLE } from '@/sahaba'
import { SUNAN, SUNAN_TITLE } from '@/sunan'
import { SCIENCE_BOOKS, SCIENCES_ART, SCIENCES_TITLE } from '@/sciences'
import { BOOKS_ART, HADITH_ART, LIBRARY_COVER, NAMES_ART, SAHABA_ART, SEERAH_ART, SUNAN_ART } from '@/libraryArt'
import { Stagger } from '@/components/ui'
import { PlaylistPage } from '@/components/Playlist'
import { FogScreen } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const PAD = 16
const GAP = 12

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Shelf {
  key: string
  title: string
  subtitle: string
  art: ImageSourcePropType
  route: string
}

/**
 * The reading library, as a tab: picture cards, two by two — the seerah,
 * the Companions, the Names, the forty hadith, the books and the sciences — each opening on its
 * own list under the same picture.
 */
export default function LibraryScreen() {
  const router = useRouter()

  const rows: Shelf[] = [
    { key: 'seerah', title: SEERAH_TITLE, subtitle: `${toArabicNum(SEERAH.length)} بابًا`, art: SEERAH_ART, route: '/seerah' },
    { key: 'sahaba', title: SAHABA_TITLE, subtitle: `${toArabicNum(SAHABA.length)} قصة للأطفال`, art: SAHABA_ART, route: '/sahaba' },
    { key: 'sunan', title: SUNAN_TITLE, subtitle: `${toArabicNum(SUNAN.length)} سنة وحديقتها`, art: SUNAN_ART, route: '/sunan' },
    { key: 'names', title: 'أسماء الله الحسنى', subtitle: `${toArabicNum(NAMES.length)} اسمًا بمعانيها`, art: NAMES_ART, route: '/names' },
    { key: 'hadith', title: 'الأربعون النووية', subtitle: `${toArabicNum(HADITHS.length)} حديثًا وشرحها`, art: HADITH_ART, route: '/hadith' },
    { key: 'books', title: 'الكتب', subtitle: `${toArabicNum(TAZKIYAH_BOOKS.length)} كتابًا`, art: BOOKS_ART, route: '/books' },
    { key: 'sciences', title: SCIENCES_TITLE, subtitle: SCIENCE_BOOKS.map((b) => b.science).join(' · '), art: SCIENCES_ART, route: '/sciences' },
  ]

  return (
    <FogScreen cover={LIBRARY_COVER}>
        <PlaylistPage
          cover={LIBRARY_COVER}
          fog
          title="المكتبة"
          meta="السيرة · الصحابة · السنن · أسماء الله · الأحاديث · الكتب · العلوم الشرعية"
          data={rows}
          keyExtractor={(r) => r.key}
          numColumns={2}
          columnWrapperStyle={s.columns}
          fadeTail={72}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={<View style={s.gap} />}
          ItemSeparatorComponent={() => <View style={s.sep} />}
          renderItem={({ item, index }) => (
            <Stagger index={index}>
              <ShelfCard item={item} onPress={() => router.push(item.route as never)} />
            </Stagger>
          )}
        />
    </FogScreen>
  )
}

/** One picture card: the picture whole, its name over the foot of it. */
function ShelfCard({ item, onPress }: { item: Shelf; onPress: () => void }) {
  const { colors } = useTokens()
  const win = useWindowDimensions()
  const w = Math.floor((win.width - PAD * 2 - GAP) / 2)
  // A little under square: smaller than the old tall cards, the picture still whole enough to read.
  const h = Math.round(w * 1.12)
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97}>
      <View style={[s.card, { width: w, height: h, borderColor: alpha('#FFFFFF', 0.14) }]}>
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        <Image source={item.art} style={{ width: w, height: h }} resizeMode="cover" />
        <LinearGradient
          colors={['transparent', alpha('#000000', 0.55), alpha('#000000', 0.88)]}
          locations={[0.45, 0.72, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={s.text}>
          <Text style={[s.title, { color: '#FFFFFF' }]}>
            {item.title}
          </Text>
          <Text style={[s.sub, { color: colors.primary }]}>
            {item.subtitle}
          </Text>
        </View>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: PAD, paddingBottom: 200, paddingTop: 8 },
  columns: { gap: GAP },
  gap: { height: 12 },
  sep: { height: GAP },
  card: { borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  text: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 12, paddingBottom: 12, gap: 2 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 11, fontWeight: '700', textAlign: 'left' },
})
