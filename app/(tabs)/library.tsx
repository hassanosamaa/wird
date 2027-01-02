import React from 'react'
import { Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import { useRouter } from 'expo-router'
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
import { FOG_GOLD } from '@/components/ui/FogScope'
import { SHELF_GAP, SHELF_PAD, ShelfCard } from '@/components/ShelfCard'
import { Icon } from '@/components/Icons'
import type { News } from '@/newsDiff'
import { closeNews, useLibraryOpened } from '@/store/news'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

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
  const news = useLibraryOpened()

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
          heroBadge={news.length ? <NewsNote news={news} onOpen={(n) => router.push(n.route as never)} onClose={() => closeNews(news)} /> : null}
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
                title={item.title}
                subtitle={item.subtitle}
                art={item.art}
                tag={news.some((n) => n.card === item.key) ? 'جديد' : undefined}
                onPress={() => router.push(item.route as never)}
              />
            </Stagger>
          )}
        />
    </FogScreen>
  )
}

/** As many lines as the cover has room for over its title. */
const NOTE_LINES = 3

/**
 * «جديد» on the library's cover, over its title: a line for each shelf with
 * something new, and a tap that goes there. Closed by its ×, or a line at a
 * time as the pages are opened.
 */
function NewsNote({ news, onOpen, onClose }: { news: News[]; onOpen: (n: News) => void; onClose: () => void }) {
  const { colors, radius } = useTokens()
  return (
    <View style={[s.news, { borderColor: alpha(FOG_GOLD.mid, 0.6), borderRadius: radius.lg }]}>
      <View style={[s.newsTag, { backgroundColor: colors.primary }]}>
        <Text style={[s.newsTagTxt, { color: colors.textOnPrimary }]}>جديد</Text>
      </View>
      <View style={s.newsLines}>
        {news.slice(0, NOTE_LINES).map((n) => (
          <Pressable
            key={n.source}
            onPress={() => onOpen(n)}
            style={s.newsMain}
            accessibilityRole="button"
            accessibilityLabel={`${n.title} — ${n.line}`}
          >
            <Text style={s.newsTitle} numberOfLines={1}>{n.title}</Text>
            <Text style={[s.newsLine, { color: FOG_GOLD.mid }]} numberOfLines={1}>{n.line}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable onPress={onClose} hitSlop={8} style={s.newsClose} accessibilityRole="button" accessibilityLabel="إخفاء">
        <Icon name="x" size={14} color={alpha('#FFFFFF', 0.75)} />
      </Pressable>
    </View>
  )
}

const s = StyleSheet.create({
  list: { paddingHorizontal: SHELF_PAD, paddingBottom: 200, paddingTop: 8 },
  columns: { gap: SHELF_GAP },
  gap: { height: 12 },
  sep: { height: SHELF_GAP },
  news: {
    alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10,
    borderWidth: 1, backgroundColor: alpha('#000000', 0.62), paddingStart: 10, paddingEnd: 4,
  },
  newsLines: { flexShrink: 1 },
  newsMain: { minHeight: 46, justifyContent: 'center' },
  newsTag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  newsTagTxt: { fontSize: 12, fontWeight: '800' },
  newsTitle: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800', textAlign: 'left' },
  newsLine: { fontSize: 11, fontWeight: '700', textAlign: 'left' },
  newsClose: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
})
