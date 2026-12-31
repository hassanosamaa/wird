import React, { useCallback } from 'react'
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions, type ImageSourcePropType } from 'react-native'
import { useFocusEffect, useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { SEERAH, SEERAH_TITLE } from '@/seerah'
import { HADITHS } from '@/hadithNawawi'
import { NAMES } from '@/namesOfAllah'
import { TAZKIYAH_BOOKS } from '@/tazkiyahBooks'
import { SAHABA, SAHABA_TITLE } from '@/sahaba'
import { PROPHET_STORIES, PROPHETS_TITLE } from '@/prophetStories'
import { SUNAN, SUNAN_TITLE } from '@/sunan'
import { SCIENCE_BOOKS, SCIENCES_ART, SCIENCES_TITLE } from '@/sciences'
import { BOOKS_ART, HADITH_ART, LIBRARY_COVER, NAMES_ART, PROPHETS_ART, SAHABA_ART, SEERAH_ART, SUNAN_ART } from '@/libraryArt'
import { Stagger } from '@/components/ui'
import { PlaylistPage } from '@/components/Playlist'
import { FogScreen } from '@/components/CoverPage'
import { FOG_GOLD, useFogPalette } from '@/components/ui/FogScope'
import { ReadingSoundControl } from '@/components/ReadingSound'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { LIBRARY_NEWS, useHeroNews, useNews } from '@/store/news'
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
 * the prophets, the Companions, the Names, the forty hadith, the books and the sciences — each opening on its
 * own list under the same picture.
 */
export default function LibraryScreen() {
  const router = useRouter()
  const fresh = useHeroNews()
  // Opening the library is seeing that something came: the tab's dot goes.
  useFocusEffect(useCallback(() => useNews.getState().seeTab(), []))
  const openNews = () => {
    useNews.getState().seeHero()
    router.push(LIBRARY_NEWS.route as never)
  }

  const rows: Shelf[] = [
    { key: 'seerah', title: SEERAH_TITLE, subtitle: `${toArabicNum(SEERAH.length)} بابًا · قراءة وصوت`, art: SEERAH_ART, route: '/seerah' },
    { key: 'prophets', title: PROPHETS_TITLE, subtitle: `${toArabicNum(PROPHET_STORIES.length)} قصة · قراءة وصوت`, art: PROPHETS_ART, route: '/prophets' },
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
          heroBadge={fresh ? <NewsBadge onPress={openNews} onClose={() => useNews.getState().seeHero()} /> : null}
          heroFoot={<HeroSound />}
          title="المكتبة"
          meta="السيرة · قصص الأنبياء · الصحابة · السنن · أسماء الله · الأحاديث · الكتب · العلوم الشرعية"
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
              <ShelfCard
                item={item}
                fresh={fresh && item.key === LIBRARY_NEWS.shelf}
                onPress={() => (item.key === LIBRARY_NEWS.shelf ? openNews() : router.push(item.route as never))}
              />
            </Stagger>
          )}
        />
    </FogScreen>
  )
}

/** The soft sound under the reading, set here for every book. */
function HeroSound() {
  const { colors } = useTokens()
  const { ON_FOG, FOG_GLASS } = useFogPalette()
  return (
    <View style={s.sound}>
      <ReadingSoundControl
        preview
        look={{ text: ON_FOG.text, accent: colors.primary, track: alpha(ON_FOG.text, 0.25), fill: FOG_GLASS.fill, rim: FOG_GLASS.rim }}
      />
    </View>
  )
}

/**
 * «جديد» on the library's cover, over its title: what came, in a line, and
 * a tap that goes there. Closed by its ×, or gone once what came is opened.
 */
function NewsBadge({ onPress, onClose }: { onPress: () => void; onClose: () => void }) {
  const { colors } = useTokens()
  return (
    <View style={[s.news, { borderColor: alpha(FOG_GOLD.mid, 0.6) }]}>
      <Pressable
        onPress={onPress}
        style={s.newsMain}
        accessibilityRole="button"
        accessibilityLabel={`${LIBRARY_NEWS.label}: ${LIBRARY_NEWS.title} — ${LIBRARY_NEWS.line}`}
      >
        <View style={[s.newsTag, { backgroundColor: colors.primary }]}>
          <Text style={[s.newsTagTxt, { color: colors.textOnPrimary }]}>{LIBRARY_NEWS.label}</Text>
        </View>
        <View style={s.newsText}>
          <Text style={s.newsTitle} numberOfLines={1}>{LIBRARY_NEWS.title}</Text>
          <Text style={[s.newsLine, { color: FOG_GOLD.mid }]} numberOfLines={1}>{LIBRARY_NEWS.line}</Text>
        </View>
      </Pressable>
      <Pressable onPress={onClose} hitSlop={10} style={s.newsClose} accessibilityRole="button" accessibilityLabel="إخفاء">
        <Icon name="x" size={14} color={alpha('#FFFFFF', 0.75)} />
      </Pressable>
    </View>
  )
}

/** One picture card: the picture whole, its name over the foot of it. */
// On the picture's dark foot, so its gold is the bright one in every theme.
function ShelfCard({ item, fresh, onPress }: { item: Shelf; fresh?: boolean; onPress: () => void }) {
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
        {fresh ? (
          <View style={[s.cardTag, { borderColor: FOG_GOLD.mid }]}>
            <Text style={[s.cardTagTxt, { color: FOG_GOLD.mid }]}>{LIBRARY_NEWS.label}</Text>
          </View>
        ) : null}
        <View style={s.text}>
          <Text style={[s.title, { color: '#FFFFFF' }]}>
            {item.title}
          </Text>
          <Text style={[s.sub, { color: FOG_GOLD.mid }]}>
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
  sound: { marginTop: 10 },
  sep: { height: GAP },
  card: { borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
  text: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 12, paddingBottom: 12, gap: 2 },
  title: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 11, fontWeight: '700', textAlign: 'left' },
  cardTag: {
    position: 'absolute', top: 10, start: 10, borderWidth: 1, borderRadius: 999,
    paddingHorizontal: 9, paddingVertical: 2, backgroundColor: alpha('#000000', 0.6),
  },
  cardTagTxt: { fontSize: 11, fontWeight: '800' },
  news: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', marginBottom: 10,
    borderRadius: 999, borderWidth: 1, backgroundColor: alpha('#000000', 0.62), paddingStart: 5, paddingEnd: 4,
  },
  newsMain: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 5 },
  newsTag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  newsTagTxt: { fontSize: 12, fontWeight: '800' },
  newsText: { flexShrink: 1 },
  newsTitle: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800', textAlign: 'left' },
  newsLine: { fontSize: 11, fontWeight: '700', textAlign: 'left' },
  newsClose: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
})
