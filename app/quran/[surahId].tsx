import React, {
  useCallback, useEffect, useMemo, useRef, useState,
} from 'react'
import {
  ActivityIndicator, Alert, FlatList, Modal, Platform,
  ScrollView, Share, StyleSheet, Text, TouchableOpacity, View,
  type LayoutChangeEvent, type TextStyle,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  getQuranSurah, getQuranSurahWithTranslation,
  ayahBracket, BISMILLAH, NO_BISMILLAH,
  type QuranAyah,
} from '@/quranApi'
import { SURAH_NAMES } from '@/api'
import { useQuranStore } from '@/store/quran'
import { useAyatTiming } from '@/hooks/useAyatTiming'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useLowEndDevice } from '@/hooks/useLowEndDevice'
import { Screen, EmptyState } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, type Theme } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Justified text is what makes a page read like a real mushaf, but Android
 * only supports it from API 26. Older devices fall back to right alignment.
 */
const PAGE_ALIGN: TextStyle['textAlign'] =
  Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 26)
    ? 'justify'
    : 'right'

// ─────────────────────────────────────────────────────────────────────────────
// Screen
// ─────────────────────────────────────────────────────────────────────────────

export default function QuranReaderScreen() {
  const { surahId } = useLocalSearchParams<{ surahId: string }>()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const theme = useTokens()
  const { colors, radius, shadows, typography } = theme
  const lowEnd = useLowEndDevice()

  const scrollRef = useRef<ScrollView>(null)
  const listRef = useRef<FlatList>(null)

  // Geometry used to approximate an ayah's position inside the flowing page.
  // Each onLayout y is relative to its own parent, so the three are summed.
  const pageY = useRef(0)
  const innerY = useRef(0)
  const bodyY = useRef(0)
  const bodyH = useRef(0)

  const {
    fontSize, setFontSize, showTranslation, setShowTranslation,
    isBookmarked, addBookmark, removeBookmark, setLastRead,
  } = useQuranStore()

  const id = Number(surahId)
  const surahName = SURAH_NAMES[id] ?? `سورة ${id}`

  const [ayahs, setAyahs] = useState<QuranAyah[]>([])
  const [translations, setTranslations] = useState<QuranAyah[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedAyah, setSelectedAyah] = useState<QuranAyah | null>(null)
  const [menuVisible, setMenuVisible] = useState(false)

  /** Pairing each ayah with its tafsir needs a row per ayah, so the flowing
   *  mushaf page is only used when the tafsir column is off. */
  const mushafMode = !showTranslation

  // Which ayah the reciter is currently on.
  const activeAyahNum = useAyatTiming(id)

  const load = useCallback(() => {
    setLoading(true)
    setError(null)
    const request = showTranslation
      ? getQuranSurahWithTranslation(id).then(({ original, translation }) => {
          setAyahs(original.ayahs)
          setTranslations(translation.ayahs)
        })
      : getQuranSurah(id).then((surah) => {
          setAyahs(surah.ayahs)
          setTranslations([])
        })

    request
      .catch(() => setError('تعذّر تحميل السورة. تأكد من الاتصال بالإنترنت.'))
      .finally(() => setLoading(false))
  }, [id, showTranslation])

  useEffect(load, [load])

  useEffect(() => {
    setLastRead({ surahId: id, ayahNum: 1, surahName, savedAt: Date.now() })
  }, [id, surahName, setLastRead])

  /**
   * Where each ayah starts within the flowing text, as a 0–1 fraction.
   * Text wraps roughly in proportion to its length, so cumulative character
   * counts track an ayah's vertical position closely enough to follow audio.
   */
  const ayahFractions = useMemo(() => {
    const lengths = ayahs.map((a) => a.text.length + 5) // + the ayah marker
    const total = lengths.reduce((sum, n) => sum + n, 0) || 1
    let acc = 0
    return lengths.map((len) => {
      const start = acc / total
      acc += len
      return start
    })
  }, [ayahs])

  // Follow the recitation.
  useEffect(() => {
    if (!activeAyahNum) return
    const idx = ayahs.findIndex((a) => a.numberInSurah === activeAyahNum)
    if (idx < 0) return

    if (mushafMode) {
      if (bodyH.current <= 0) return
      const top = pageY.current + innerY.current + bodyY.current
      const y = top + ayahFractions[idx] * bodyH.current
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 140), animated: true })
    } else {
      listRef.current?.scrollToIndex({ index: idx, animated: true, viewOffset: 90 })
    }
  }, [activeAyahNum, ayahs, ayahFractions, mushafMode])

  const openAyahMenu = useCallback((ayah: QuranAyah) => {
    setSelectedAyah(ayah)
    setMenuVisible(true)
  }, [])

  const handleBookmark = () => {
    if (!selectedAyah) return
    if (isBookmarked(id, selectedAyah.numberInSurah)) {
      removeBookmark(id, selectedAyah.numberInSurah)
    } else {
      addBookmark({
        surahId: id,
        ayahNum: selectedAyah.numberInSurah,
        surahName,
        ayahText: selectedAyah.text.slice(0, 60),
        savedAt: Date.now(),
      })
    }
    setMenuVisible(false)
  }

  const handleShare = () => {
    if (!selectedAyah) return
    Share.share({
      message: `${selectedAyah.text}\n\n﴿ ${surahName} : ${ayahBracket(selectedAyah.numberInSurah)} ﴾`,
    })
    setMenuVisible(false)
  }

  const handleSetLastRead = () => {
    if (!selectedAyah) return
    setLastRead({
      surahId: id,
      ayahNum: selectedAyah.numberInSurah,
      surahName,
      savedAt: Date.now(),
    })
    setMenuVisible(false)
    Alert.alert(
      'تم الحفظ',
      'تم تحديد موضع القراءة عند الآية ' + toArabicNum(selectedAyah.numberInSurah),
    )
  }

  const showBismillah = !NO_BISMILLAH.has(id) && id !== 1
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1
  // Looser than the shared Arabic multiplier: with no frame or rules, the
  // space between lines is what separates the text instead.
  const lineHeight = fontSize * 2.15

  const HeaderBtn = ({
    children, onPress, active = false, wide = false,
  }: {
    children: React.ReactNode
    onPress: () => void
    active?: boolean
    wide?: boolean
  }) => (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View
        style={[
          s.headerBtn,
          wide ? s.headerBtnWide : null,
          {
            borderRadius: radius.md,
            borderWidth,
            backgroundColor: active ? colors.primary : colors.surface,
            borderColor: active ? colors.primary : colors.border,
          },
        ]}
      >
        {children}
      </View>
    </PressableScale>
  )

  return (
    <Screen pattern="arabesque" safeTop={false}>
      {/* ── Sticky glass header ──────────────────────────────────────────── */}
      <View
        style={[
          s.header,
          {
            paddingTop: insets.top + 6,
            borderBottomWidth: borderWidth,
            borderBottomColor: colors.glassBorder,
            ...shadows.sm,
          },
        ]}
      >
        {!lowEnd ? (
          <BlurView
            intensity={colors.glassBlurIntensity}
            tint={colors.glassTint}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: lowEnd ? colors.surfaceSolid : colors.glassBackground },
          ]}
        />

        <View style={s.headerRow}>
          <HeaderBtn onPress={() => router.back()}>
            <Icon name="arrow" size={19} color={colors.textPrimary} />
          </HeaderBtn>

          <View style={s.surahInfo}>
            <Text
              style={[
                s.surahNameHeader,
                { color: colors.textPrimary, fontSize: typography.subtitle },
              ]}
              numberOfLines={1}
            >
              {surahName}
            </Text>
            <Text style={[s.surahSub, { color: colors.textSecondary }]}>
              {ayahs.length ? toArabicNum(ayahs.length) + ' آية' : 'سورة ' + toArabicNum(id)}
            </Text>
          </View>

          <View style={s.headerActions}>
            <HeaderBtn
              onPress={() => setFontSize(Math.max(typography.quranMin, fontSize - 2))}
            >
              <Text style={[s.fontBtn, { color: colors.textPrimary }]}>أ−</Text>
            </HeaderBtn>
            <HeaderBtn
              onPress={() => setFontSize(Math.min(typography.quranMax, fontSize + 2))}
            >
              <Text style={[s.fontBtn, { color: colors.textPrimary }]}>أ+</Text>
            </HeaderBtn>
            <HeaderBtn
              wide
              active={showTranslation}
              onPress={() => setShowTranslation(!showTranslation)}
            >
              <Text
                style={[
                  s.headerBtnText,
                  { color: showTranslation ? colors.textOnPrimary : colors.textPrimary },
                ]}
              >
                تفسير
              </Text>
            </HeaderBtn>
          </View>
        </View>
      </View>

      {/* ── Body ─────────────────────────────────────────────────────────── */}
      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[s.loadingText, { color: colors.textSecondary }]}>
            جارٍ تحميل السورة…
          </Text>
        </View>
      ) : null}

      {error && !loading ? (
        <EmptyState
          icon="wifi"
          tone="error"
          title="تعذّر تحميل السورة"
          hint={error}
          actionLabel="إعادة المحاولة"
          onAction={load}
        />
      ) : null}

      {/* Mushaf page — every ayah flows into the next, right to left. */}
      {!loading && !error && mushafMode ? (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[s.pageScroll, { paddingBottom: insets.bottom + 150 }]}
          showsVerticalScrollIndicator={false}
        >
          <View
            onLayout={(e: LayoutChangeEvent) => { pageY.current = e.nativeEvent.layout.y }}
            style={s.page}
          >
            <View
              onLayout={(e: LayoutChangeEvent) => { innerY.current = e.nativeEvent.layout.y }}
              style={s.pageInner}
            >
              <SurahBand name={surahName} count={ayahs.length} theme={theme} />

              {showBismillah ? (
                <Text
                  style={[
                    s.bismillah,
                    { color: colors.quranText, fontSize, lineHeight },
                  ]}
                >
                  {BISMILLAH}
                </Text>
              ) : null}

              {/* The page itself: one continuous block of text */}
              <View
                onLayout={(e: LayoutChangeEvent) => {
                  bodyY.current = e.nativeEvent.layout.y
                  bodyH.current = e.nativeEvent.layout.height
                }}
              >
                <Text
                  style={[
                    s.pageText,
                    { color: colors.quranText, fontSize, lineHeight },
                  ]}
                >
                  {ayahs.map((ayah) => {
                    const active = activeAyahNum === ayah.numberInSurah
                    const marked = isBookmarked(id, ayah.numberInSurah)
                    return (
                      <Text
                        key={ayah.numberInSurah}
                        onPress={() => openAyahMenu(ayah)}
                        onLongPress={() => openAyahMenu(ayah)}
                        suppressHighlighting
                        style={
                          active
                            ? { backgroundColor: colors.ayahHighlight, color: colors.quranText }
                            : undefined
                        }
                      >
                        {ayah.text}
                        <Text
                          style={{
                            color: marked ? colors.primary : colors.secondary,
                            fontSize: fontSize * 0.74,
                            fontWeight: '700',
                          }}
                        >
                          {' '}{ayahBracket(ayah.numberInSurah)}{' '}
                        </Text>
                      </Text>
                    )
                  })}
                </Text>
              </View>
            </View>
          </View>

          <Text style={[s.pageHint, { color: colors.textSecondary }]}>
            اضغط على أي آية لحفظها أو مشاركتها
          </Text>
        </ScrollView>
      ) : null}

      {/* Tafsir view — one ayah per row so each keeps its explanation. */}
      {!loading && !error && !mushafMode ? (
        <FlatList
          ref={listRef}
          data={ayahs}
          keyExtractor={(item) => String(item.numberInSurah)}
          contentContainerStyle={[s.listContent, { paddingBottom: insets.bottom + 150 }]}
          showsVerticalScrollIndicator={false}
          onScrollToIndexFailed={() => {}}
          renderItem={({ item, index }) => (
            <AyahRow
              ayah={item}
              translation={translations[index]}
              fontSize={fontSize}
              isBookmarked={isBookmarked(id, item.numberInSurah)}
              isActive={activeAyahNum === item.numberInSurah}
              theme={theme}
              onPress={openAyahMenu}
            />
          )}
          ListHeaderComponent={
            <View style={s.listHeader}>
              <SurahBand name={surahName} count={ayahs.length} theme={theme} />
              {showBismillah ? (
                <Text
                  style={[
                    s.bismillah,
                    { color: colors.quranText, fontSize, lineHeight },
                  ]}
                >
                  {BISMILLAH}
                </Text>
              ) : null}
            </View>
          }
        />
      ) : null}

      {/* ── Ayah action sheet ────────────────────────────────────────────── */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity
          style={[s.modalOverlay, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[
              s.sheet,
              {
                backgroundColor: colors.surfaceSolid,
                borderTopColor: colors.border,
                borderTopWidth: borderWidth,
                paddingBottom: insets.bottom + 24,
              },
            ]}
          >
            <View style={[s.grabber, { backgroundColor: colors.separator }]} />

            {selectedAyah ? (
              <>
                <Text
                  style={[
                    s.sheetAyah,
                    {
                      color: colors.quranText,
                      fontSize: typography.bodyLarge,
                      lineHeight: typography.bodyLarge * typography.lineHeightArabic,
                    },
                  ]}
                  numberOfLines={3}
                >
                  {selectedAyah.text}
                </Text>
                <Text style={[s.sheetMeta, { color: colors.textSecondary }]}>
                  {surahName} · آية {toArabicNum(selectedAyah.numberInSurah)}
                </Text>
              </>
            ) : null}

            <View style={[s.sheetDivider, { backgroundColor: colors.separator }]} />

            <MenuItem
              icon="bookmark"
              label={
                selectedAyah && isBookmarked(id, selectedAyah.numberInSurah)
                  ? 'إزالة العلامة'
                  : 'علّم هذه الآية'
              }
              onPress={handleBookmark}
            />
            <MenuItem icon="clock" label="علّم موضع قراءتي هنا" onPress={handleSetLastRead} />
            <MenuItem icon="share" label="مشاركة الآية" onPress={handleShare} />
            <MenuItem
              icon="x"
              label="إغلاق"
              color={colors.textSecondary}
              onPress={() => setMenuVisible(false)}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </Screen>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Pieces
// ─────────────────────────────────────────────────────────────────────────────

/** The surah title that opens a mushaf page — type only, no frame. */
function SurahBand({ name, count, theme }: { name: string; count: number; theme: Theme }) {
  const { colors, typography } = theme
  return (
    <View style={s.band}>
      <Text
        style={[s.bandTitle, { color: colors.secondary, fontSize: typography.title }]}
        numberOfLines={1}
      >
        {name}
      </Text>
      {count > 0 ? (
        <Text style={[s.bandMeta, { color: colors.textSecondary }]}>
          {toArabicNum(count)} آية
        </Text>
      ) : null}
    </View>
  )
}

interface AyahRowProps {
  ayah: QuranAyah
  translation?: QuranAyah
  fontSize: number
  isBookmarked: boolean
  isActive: boolean
  theme: Theme
  onPress: (ayah: QuranAyah) => void
}

/** One ayah with its tafsir underneath — used only in tafsir view. */
const AyahRow = React.memo(function AyahRow({
  ayah, translation, fontSize, isBookmarked, isActive, theme, onPress,
}: AyahRowProps) {
  const { colors, radius } = theme

  return (
    <TouchableOpacity
      onPress={() => onPress(ayah)}
      onLongPress={() => onPress(ayah)}
      delayLongPress={350}
      activeOpacity={0.75}
    >
      <View
        style={[
          s.ayahWrap,
          isActive && {
            backgroundColor: colors.ayahHighlight,
            borderRadius: radius.md,
          },
        ]}
      >
        {isActive ? (
          <View
            style={[s.activeRail, { backgroundColor: colors.primary, borderRadius: radius.xs }]}
          />
        ) : null}

        <Text
          style={[
            s.ayahText,
            {
              color: colors.quranText,
              fontSize,
              lineHeight: fontSize * 2.15,
            },
          ]}
        >
          {ayah.text}
          <Text
            style={{
              color: isBookmarked ? colors.primary : colors.secondary,
              fontSize: fontSize * 0.74,
              fontWeight: '700',
            }}
          >
            {' '}{ayahBracket(ayah.numberInSurah)}
          </Text>
        </Text>

        {translation ? (
          <Text
            style={[
              s.translationText,
              {
                color: colors.textSecondary,
                fontSize: Math.max(13, fontSize - 7),
                lineHeight: Math.max(13, fontSize - 7) * 1.7,
              },
            ]}
          >
            {translation.text}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  )
})

function MenuItem({
  icon, label, onPress, color,
}: { icon: IconName; label: string; onPress: () => void; color?: string }) {
  const { colors, radius } = useTokens()
  const tint = color ?? colors.primary

  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
      <View
        style={[s.menuItem, { borderRadius: radius.md, backgroundColor: alpha(tint, 0.08) }]}
      >
        <Icon name={icon} size={18} color={tint} />
        <Text style={[s.menuItemText, { color: color ?? colors.textPrimary }]}>
          {label}
        </Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  header: { zIndex: 10, overflow: 'hidden' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  headerBtn: {
    height: 38,
    minWidth: 38,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnWide: { paddingHorizontal: 12 },
  headerBtnText: { fontSize: 12, fontWeight: '700' },
  fontBtn: { fontSize: 15, fontWeight: '700' },
  surahInfo: { flex: 1, alignItems: 'center' },
  surahNameHeader: { fontWeight: '700' },
  surahSub: { fontSize: 11, marginTop: 1 },
  headerActions: { flexDirection: 'row', gap: 5 },

  // ── Mushaf page ───────────────────────────────────────────────────────────
  // No frame and no card: the text runs the full width of the screen, with
  // only a hairline gutter so Arabic glyphs never clip at the edges.
  pageScroll: { paddingHorizontal: 6, paddingTop: 10 },
  page: {},
  pageInner: {},
  pageText: {
    textAlign: PAGE_ALIGN,
    writingDirection: 'rtl',
  },
  pageHint: { fontSize: 11, textAlign: 'center', marginTop: 28 },

  // ── Surah title ───────────────────────────────────────────────────────────
  band: { alignItems: 'center', gap: 6, marginBottom: 30 },
  bandTitle: { fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  bandMeta: { fontSize: 11 },

  bismillah: { textAlign: 'center', marginBottom: 30 },

  // ── Tafsir view ───────────────────────────────────────────────────────────
  listContent: { paddingHorizontal: 8 },
  listHeader: { paddingTop: 24 },
  ayahWrap: { paddingVertical: 18, paddingHorizontal: 8 },
  activeRail: { position: 'absolute', top: 18, bottom: 18, right: 0, width: 3 },
  ayahText: { textAlign: 'right', writingDirection: 'rtl' },
  translationText: { textAlign: 'right', marginTop: 14 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 13 },

  // ── Sheet ─────────────────────────────────────────────────────────────────
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 6,
  },
  grabber: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetAyah: { textAlign: 'right' },
  sheetMeta: { fontSize: 11, textAlign: 'right', marginTop: 6 },
  sheetDivider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 6,
  },
  menuItemText: { fontSize: 15, fontWeight: '600', flex: 1, textAlign: 'right' },
})
