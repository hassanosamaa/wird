import React, { createContext, useContext, useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { create } from 'zustand'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { ayahBracket } from '@/quranApi'
import { forDisplay } from '@/quranDisplay'
import { ayahKey, textKey, useIsSaved, useSavedTexts, type SavedKind } from '@/store/savedTexts'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** A passage from a reading page: a paragraph, with where it is from. */
export interface TextSource {
  kind: Exclude<SavedKind, 'ayah'>
  source: string
  route: string
}

/** A verse tapped in the mushaf, with the surah's verses so the run can go on. */
export interface AyahRequest {
  kind: 'ayah'
  surah: number
  surahName: string
  from: number
  verses: { n: number; text: string }[]
}

type SaveRequest = (TextSource & { text: string }) | AyahRequest

const useSaveSheet = create<{ open: SaveRequest | null }>(() => ({ open: null }))

/** Opens the sheet: «أضف للمفضلة», and for verses how far the run goes. */
export const openSave = (req: SaveRequest) => useSaveSheet.setState({ open: req })
const closeSave = () => useSaveSheet.setState({ open: null })

/**
 * Where the paragraphs of a reading page come from. Under it, a tap on a
 * paragraph offers to keep it (see BookScreen's Paragraphs).
 */
const SaveSourceContext = createContext<TextSource | null>(null)
export const SaveSource = ({ value, children }: { value: TextSource; children: React.ReactNode }) => (
  <SaveSourceContext.Provider value={value}>{children}</SaveSourceContext.Provider>
)
export const useSaveSource = () => useContext(SaveSourceContext)

/** The longest run of verses kept as one. */
const MAX_RUN = 50

/** The sheet, mounted once at the root. */
export function SaveSheetHost() {
  const req = useSaveSheet((s) => s.open)
  const { colors, radius, shadows, typography, spacing } = useTokens()
  const insets = useSafeAreaInsets()
  // The buttons are glass: the gold as a tint, or the red to let one go.
  const goldGlass = useGlass(colors.primary)
  const redGlass = useGlass(colors.error)
  const plainGlass = useGlass()
  const add = useSavedTexts((s) => s.add)
  const remove = useSavedTexts((s) => s.remove)

  // Verses: the run's last verse, from the one tapped.
  const [to, setTo] = useState(0)
  useEffect(() => {
    if (req?.kind === 'ayah') setTo(req.from)
  }, [req])

  const item = (() => {
    if (!req) return null
    if (req.kind !== 'ayah') {
      return {
        id: textKey(req.route, req.text),
        kind: req.kind,
        text: req.text,
        source: req.source,
        route: req.route,
      }
    }
    const end = Math.max(req.from, to)
    const run = req.verses.filter((v) => v.n >= req.from && v.n <= end)
    return {
      id: ayahKey(req.surah, req.from, end),
      kind: 'ayah' as const,
      text: run.map((v) => `${forDisplay(v.text)} ${ayahBracket(v.n)}`).join(' '),
      source: `سورة ${req.surahName} · ${end > req.from ? `${toArabicNum(req.from)}–${toArabicNum(end)}` : toArabicNum(req.from)}`,
      route: `/quran/${req.surah}?ayah=${req.from}`,
      surah: req.surah,
      from: req.from,
      to: end,
    }
  })()

  const saved = useIsSaved(item?.id ?? null)
  if (!req || !item) return null

  const last = req.kind === 'ayah'
    ? Math.min(req.verses[req.verses.length - 1]?.n ?? req.from, req.from + MAX_RUN - 1)
    : 0

  const toggle = () => {
    if (saved) remove(item.id)
    else {
      add(item)
      closeSave()
    }
  }

  const share = () => {
    void Share.share({ message: `${item.text}\n\n— ${item.source}` }).catch(() => {})
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={closeSave}>
      <Pressable style={[s.overlay, { backgroundColor: colors.overlay }]} onPress={closeSave}>
        <Pressable
          onPress={() => {}}
          style={[
            s.sheet,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderTopLeftRadius: radius.card,
              borderTopRightRadius: radius.card,
              padding: spacing.md,
              // Clear of the phone's own navigation bar, and a little above it.
              paddingBottom: insets.bottom + spacing.lg,
              gap: spacing.sm + 4,
              ...shadows.lg,
            },
          ]}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />
          <View style={s.head}>
            <Icon name="favorite" size={18} color={colors.primary} />
            <Text style={[s.title, { color: colors.textPrimary, fontFamily: typography.arabicUIBold }]}>
              {saved ? 'في المفضلة' : 'أضف للمفضلة'}
            </Text>
            <Text style={[s.source, { color: colors.textSecondary, fontFamily: typography.arabicUI }]} numberOfLines={1}>
              {item.source}
            </Text>
          </View>

          <ScrollView
            style={[s.preview, { borderRadius: radius.lg, backgroundColor: item.kind === 'ayah' ? colors.quranPaper : colors.surface2 }]}
            contentContainerStyle={{ padding: spacing.md }}
          >
            <Text
              style={
                item.kind === 'ayah'
                  ? [s.ayah, { color: colors.quranText, fontFamily: typography.arabicQuran }]
                  : [s.text, { color: colors.textPrimary, fontFamily: typography.arabicUI }]
              }
            >
              {item.text}
            </Text>
          </ScrollView>

          {/* Verses: how far the run goes, a verse at a time. */}
          {req.kind === 'ayah' && last > req.from ? (
            <View style={[s.range, { borderColor: colors.borderControl, borderRadius: radius.lg }]}>
              <Text style={[s.rangeLabel, { color: colors.textPrimary, fontFamily: typography.arabicUI }]}>
                من آية {toArabicNum(req.from)} لحد آية
              </Text>
              <Step glyph="+" disabled={to >= last} onPress={() => setTo((t) => Math.min(last, Math.max(req.from, t) + 1))} />
              <Text style={[s.rangeNum, { color: colors.primary, fontFamily: typography.arabicUIBold }]}>
                {toArabicNum(Math.max(req.from, to))}
              </Text>
              <Step glyph="−" disabled={to <= req.from} onPress={() => setTo((t) => Math.max(req.from, t - 1))} />
            </View>
          ) : null}

          <View style={s.actions}>
            <PressableScale onPress={toggle} haptic="Medium" scaleTo={0.97} style={s.flex}>
              <View style={[s.btn, { borderRadius: radius.lg, borderColor: (saved ? redGlass : goldGlass).border }]}>
                <GlassLayers
                  fill={(saved ? redGlass : goldGlass).fill}
                  shine={(saved ? redGlass : goldGlass).shine}
                  r={radius.lg}
                />
                <Icon name={saved ? 'trash' : 'favorite'} size={17} color={saved ? colors.error : colors.primary} />
                <Text style={[s.primaryTxt, { color: saved ? colors.error : colors.primary, fontFamily: typography.arabicUIBold }]}>
                  {saved ? 'شيلها من المفضلة' : 'أضف للمفضلة'}
                </Text>
              </View>
            </PressableScale>
            <PressableScale onPress={share} haptic="Light" scaleTo={0.95}>
              <View style={[s.btn, s.square, { borderRadius: radius.lg, borderColor: plainGlass.border }]}>
                <GlassLayers fill={plainGlass.fill} shine={plainGlass.shine} r={radius.lg} />
                <Icon name="share" size={18} color={colors.textPrimary} />
              </View>
            </PressableScale>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function Step({ glyph, disabled, onPress }: { glyph: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} disabled={disabled} haptic="Light" scaleTo={0.9}>
      <View style={[s.step, { borderColor: colors.borderControl, opacity: disabled ? 0.35 : 1, backgroundColor: alpha(colors.primary, 0.08) }]}>
        <Text style={[s.glyph, { color: colors.textPrimary }]}>{glyph}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderWidth: StyleSheet.hairlineWidth },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 17, textAlign: 'left' },
  source: { flex: 1, fontSize: 12.5, textAlign: 'right' },
  flex: { flex: 1 },
  preview: { maxHeight: 260 },
  ayah: { fontSize: 21, lineHeight: 40, textAlign: 'left', writingDirection: 'rtl' },
  text: { fontSize: 15, lineHeight: 27, textAlign: 'left', writingDirection: 'rtl' },
  range: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
  rangeLabel: { flex: 1, fontSize: 13.5, textAlign: 'left' },
  rangeNum: { fontSize: 17, minWidth: 30, textAlign: 'center' },
  step: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: 20, lineHeight: 22, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10 },
  // Both buttons the same height, so they sit as a pair.
  btn: {
    height: 50,
    overflow: 'hidden',
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  square: { width: 50 },
  primaryTxt: { fontSize: 15 },
})
