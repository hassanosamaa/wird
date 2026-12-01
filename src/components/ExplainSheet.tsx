import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { Explanation } from '@/components/AyahFooter'
import { explainQuote, findQuotes, type ExplainedVerse, type Quote } from '@/services/explainSection'
import { getPassageExplanation } from '@/services/bookExplain'
import { useReadingStyle } from '@/store/readingPrefs'
import { VINTAGE, VINTAGE_FONTS } from '@/theme/vintage'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** At most this many verses per section: the sheet is a help, not a tafsir book. */
const MAX_VERSES = 4

export interface ExplainNote {
  title: string
  body: string
}

type VerseState =
  | { quote: Quote; status: 'loading' }
  | { quote: Quote; status: 'done'; data: ExplainedVerse }
  | { quote: Quote; status: 'missing' }

/**
 * "Explain this part" — a sheet over a reading page.
 *
 * Shows what is known about the passage: any notes the page already has (a
 * hadith's own commentary, a Name's meaning), then every Quran verse quoted
 * in it, each found in the mushaf and explained simply — the meaning in
 * plain words, the hard words, and why it is worded so.
 */
export function ExplainSheet({
  visible, onClose, title, text, quotes, loadQuotes, notes = [], simple,
}: {
  visible: boolean
  onClose: () => void
  title: string
  /** Where this passage's plain explanation lives, if the book has them. */
  simple?: { book: string; key: string }
  /** The passage; its quoted verses are found in it. */
  text?: string
  /** Verses to explain, when the page knows them better than the text does. */
  quotes?: Quote[]
  /** Verses that have to be looked up first, like the ayahs a Name is in. */
  loadQuotes?: () => Promise<Quote[]>
  notes?: ExplainNote[]
}) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const [verses, setVerses] = useState<VerseState[]>([])
  /** The plain explanation: undefined while loading, null when there is none. */
  const [plain, setPlain] = useState<string | null | undefined>(undefined)

  useEffect(() => {
    if (!visible || !simple) { setPlain(null); return }
    let alive = true
    setPlain(undefined)
    getPassageExplanation(simple.book, simple.key)
      .then((t) => { if (alive) setPlain(t) })
      .catch(() => { if (alive) setPlain(null) })
    return () => { alive = false }
  }, [visible, simple?.book, simple?.key])

  useEffect(() => {
    if (!visible) return
    let alive = true
    setVerses([])
    // One after another: they share the same files, and the first one
    // appears quickly instead of all of them late.
    void (async () => {
      const found = loadQuotes ? await loadQuotes().catch(() => []) : (quotes ?? findQuotes(text ?? ''))
      if (!alive) return
      const list = found.slice(0, MAX_VERSES)
      setVerses(list.map((quote) => ({ quote, status: 'loading' })))
      for (let i = 0; i < list.length; i++) {
        const data = await explainQuote(list[i]).catch(() => null)
        if (!alive) return
        setVerses((prev) => prev.map((v, j) => (j !== i ? v
          : data ? { quote: v.quote, status: 'done', data } : { quote: v.quote, status: 'missing' })))
      }
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, text, quotes])

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[s.overlay, { backgroundColor: alpha('#000000', 0.5) }]} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            s.sheet,
            {
              maxHeight: height * 0.86,
              backgroundColor: colors.surfaceSolid,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: insets.bottom + 12,
              ...shadows.lg,
            },
          ]}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />
          <View style={s.head}>
            <Icon name="tafsir" size={20} color={colors.secondary} />
            <View style={s.flex}>
              <Text style={[s.title, { color: colors.textPrimary }]}>اشرحلي</Text>
              <Text style={[s.subtitle, { color: colors.textSecondary }]}>{title}</Text>
            </View>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.9}>
              <View style={[s.close, { backgroundColor: alpha(colors.textSecondary, 0.1), borderRadius: radius.md }]}>
                <Icon name="x" size={15} color={colors.textPrimary} />
              </View>
            </PressableScale>
          </View>
          <View style={[s.rule, { backgroundColor: colors.separator }]} />

          <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
            {/* The passage in plain words — the heart of «اشرحلي». */}
            {simple && plain === undefined ? (
              <ActivityIndicator color={colors.primary} style={s.spinner} />
            ) : plain ? (
              <View style={[s.plainCard, { backgroundColor: alpha(colors.secondary, 0.08), borderColor: alpha(colors.secondary, 0.3), borderRadius: radius.md }]}>
                <Text style={[s.blockTitle, { color: colors.secondary }]}>الشرح ببساطة</Text>
                <Text style={[s.plain, { color: colors.textPrimary }]}>{plain}</Text>
              </View>
            ) : null}

            {notes.map((n, i) => (
              <View key={'n' + i} style={s.block}>
                <Text style={[s.blockTitle, { color: colors.secondary }]}>{n.title}</Text>
                <Text style={[s.prose, { color: colors.textPrimary }]}>{n.body}</Text>
              </View>
            ))}

            {verses.length ? (
              <Text style={[s.blockTitle, { color: colors.secondary }]}>
                {verses.length === 1 ? 'الآية اللي في الجزء ده' : 'الآيات اللي في الجزء ده'}
              </Text>
            ) : null}

            {verses.map((v, i) => (
              <View
                key={'v' + i}
                style={[s.verse, { borderColor: alpha(colors.secondary, 0.3), borderRadius: radius.md }]}
              >
                <Text
                  style={[s.quote, { color: colors.quranText, fontFamily: typography.arabicQuran }]}
                >
                  ﴿{v.quote.text}﴾
                </Text>
                {v.status === 'done' ? (
                  <>
                    <Text style={[s.where, { color: colors.textSecondary }]}>
                      سورة {v.data.surahName} · آية {toArabicNum(v.data.ayah)}
                    </Text>
                    <Explanation data={v.data.explanation} />
                  </>
                ) : v.status === 'loading' ? (
                  <ActivityIndicator color={colors.primary} style={s.spinner} />
                ) : (
                  <Text style={[s.prose, { color: colors.textSecondary }]}>
                    مقدرناش نجيب شرح الآية دي دلوقتي — محتاج نت، أو حمّل المصحف والتفسير المبسّط من الإعدادات ← القراءة بدون إنترنت.
                  </Text>
                )}
              </View>
            ))}

            {!notes.length && !verses.length && !plain && plain !== undefined ? (
              <Text style={[s.prose, { color: colors.textSecondary, textAlign: 'center' }]}>
                مفيش شرح محفوظ للجزء ده.
              </Text>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/**
 * «اشرحلي» on the books, the hadith and the Names. Off until every book has
 * its written explanations — the shipped ones stay in assets/explain and come
 * back by flipping this. While off, the readers show each chapter whole
 * instead of cut into passages.
 */
export const EXPLAIN_ON = false

/** The small «اشرحلي» link set under a passage. */
export function ExplainButton({ onPress }: { onPress: () => void }) {
  const { colors, radius } = useTokens()
  if (!EXPLAIN_ON) return null
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.94} style={s.btnWrap}>
      <View style={[s.btn, { borderColor: alpha(colors.textPrimary, 0.35), borderRadius: radius.full }]}>
        <Icon name="tafsir" size={14} color={colors.textPrimary} />
        <Text style={[s.btnTxt, { color: colors.textPrimary }]}>اشرحلي</Text>
      </View>
    </PressableScale>
  )
}

/**
 * «اشرحلي» that opens in the page itself: one tap and the plain explanation
 * is set right under the text, in the book's own ink; another tap folds it.
 * Used where every entry already has its explanation written — the Names and
 * al-Nawawi's forty — so it does not wait on EXPLAIN_ON.
 */
export function InlineExplain({ book, explainKey, always = false }: {
  book: string
  explainKey: string
  /** Shown with the text from the start, no button — the Names read this way. */
  always?: boolean
}) {
  const { radius } = useTokens()
  const r = useReadingStyle()
  const [opened, setOpen] = useState(false)
  const open = always || opened
  const [text, setText] = useState<string | null | undefined>(undefined)

  // A new entry (swiping to the next Name) starts folded.
  useEffect(() => { setOpen(false); setText(undefined) }, [book, explainKey])

  useEffect(() => {
    if (!open || text !== undefined) return
    let alive = true
    getPassageExplanation(book, explainKey)
      .then((t) => { if (alive) setText(t) })
      .catch(() => { if (alive) setText(null) })
    return () => { alive = false }
  }, [open, text, book, explainKey])

  return (
    <View>
      {always ? null : (
        <PressableScale onPress={() => setOpen((o) => !o)} haptic="Light" scaleTo={0.94} style={s.btnWrap}>
          <View style={[s.btn, { borderColor: alpha(INK_EXPLAIN, 0.35), borderRadius: radius.full }]}>
            <Icon name={open ? 'x' : 'tafsir'} size={14} color={INK_EXPLAIN} />
            <Text style={[s.btnTxt, { color: INK_EXPLAIN }]}>{open ? 'اخفي الشرح' : 'اشرحلي'}</Text>
          </View>
        </PressableScale>
      )}
      {open ? (
        // A margin note on the same paper: a gold rule down the reading
        // side and a small label, no card behind it.
        <View style={[s.inline, { borderColor: VINTAGE.divider }]}>
          <Text style={[s.inlineLabel, { color: VINTAGE.accent }]}>ببساطة</Text>
          {text === undefined ? (
            <ActivityIndicator color={VINTAGE.accent} style={s.spinner} />
          ) : (
            <Text
              selectable
              style={[s.plain, {
                color: VINTAGE.secondary,
                fontFamily: r.fontFamily,
                fontSize: r.fontSize - 1,
                lineHeight: Math.round((r.fontSize - 1) * (35 / 19)),
              }]}
            >
              {text ?? 'الشرح مش متاح للجزء ده لسه.'}
            </Text>
          )}
        </View>
      ) : null}
    </View>
  )
}

/** The reading pages' heading brown, for the button. */
const INK_EXPLAIN = VINTAGE.heading

const s = StyleSheet.create({
  flex: { flex: 1 },
  inline: { borderStartWidth: 2, paddingStart: 12, paddingVertical: 2, gap: 4, marginTop: 12 },
  inlineLabel: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 13, lineHeight: 20, textAlign: 'left' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { paddingTop: 8 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 10 },
  title: { fontSize: 17, fontWeight: '800', textAlign: 'left' },
  subtitle: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  close: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  body: { padding: 16, gap: 14 },
  block: { gap: 6 },
  blockTitle: { fontSize: 13, fontWeight: '800', textAlign: 'left' },
  prose: { fontSize: 14, lineHeight: 26, textAlign: 'left' },
  verse: { borderWidth: 1, padding: 12, gap: 10 },
  quote: { fontSize: 20, lineHeight: 40, textAlign: 'center' },
  where: { fontSize: 12, textAlign: 'center', marginTop: -6 },
  spinner: { paddingVertical: 14 },
  plainCard: { borderWidth: 1, padding: 14, gap: 8 },
  plain: { fontSize: 16, lineHeight: 30, textAlign: 'left' },
  btnWrap: { alignSelf: 'flex-start', marginTop: 6 },
  btn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6,
  },
  btnTxt: { fontSize: 13, fontWeight: '700' },
})
