import React from 'react'
import { Dimensions, Image, Platform, StyleSheet, Text, View, type ImageSourcePropType, type TextStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Screen, HeaderButtonToneContext } from '@/components/ui'
import { openSave, useSaveSource } from '@/components/SaveSheet'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { ThemeOverride } from '@/theme/ThemeProvider'
import { BODY_LEADING, BOOK_PT, VINTAGE, VINTAGE_FONTS, VINTAGE_TYPE, vintageTheme } from '@/theme/vintage'
import { useReadingStyle } from '@/store/readingPrefs'

/**
 * The shell for reading pages — the hadith, the Names, the reader's book,
 * Riyad as-Salihin.
 *
 * A plain white page behind the text: the explanation in Amiri, the titles
 * in Cairo Bold and dark green, small headings in brown, ayat and hadith on
 * a pale green ground — the book's own type (BOOK_PT), scaled together to
 * the size the reader chose. Colours, faces and sizes come from theme/vintage.ts.
 */
export function BookScreen({ children, backdrop }: {
  children: React.ReactNode
  pattern?: unknown
  /** A picture behind the page — a chapter's own — instead of plain white. */
  backdrop?: ImageSourcePropType
}) {
  return (
    <ThemeOverride theme={vintageTheme}>
      <StatusBar style={backdrop ? 'light' : 'dark'} />
      {/* Back and «Aa» as small panes of frosted glass. */}
      <HeaderButtonToneContext.Provider value={INK_BUTTONS}>
        <Shell backdrop={backdrop}>{children}</Shell>
      </HeaderButtonToneContext.Provider>
    </ThemeOverride>
  )
}

function Shell({ children, backdrop }: { children: React.ReactNode; backdrop?: ImageSourcePropType }) {
  return (
    <Screen
      pattern={false}
      backdrop={
        backdrop ? (
          // The chapter's picture over the whole screen, darkened toward the foot
          // where the white page rises over it.
          <View style={[StyleSheet.absoluteFill, s.picture]} pointerEvents="none">
            <Image source={backdrop} style={s.paperImage} resizeMode="cover" />
            <LinearGradient
              colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']}
              locations={[0, 0.25, 1]}
              style={StyleSheet.absoluteFill}
            />
          </View>
        ) : (
          // A white page, run on under the navigation buttons.
          <View style={[StyleSheet.absoluteFill, s.backdrop]} pointerEvents="none" />
        )
      }
    >
      {children}
    </Screen>
  )
}

/**
 * A white page standing over a picture backdrop: the reading itself, with
 * the picture showing above it and around its edge.
 */
export function WhitePage({ children }: { children: React.ReactNode }) {
  return <View style={s.whitePage}>{children}</View>
}

/** The paper behind every reading page, and under every shared card. */
export const READING_PAPER = require('../../assets/bgReading.jpg')

/* ───────────────────────── the printed page ───────────────────────── */

/** Justified as a printed page is, where the platform can. */
export const JUSTIFY: TextStyle['textAlign'] =
  Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 26)
    ? 'justify'
    : 'left' // forceRTL swaps it: this right-aligns

/**
 * One block of the book, set straight on the page — no card behind it.
 * Successive blocks are told apart by their headings alone.
 */
export function BookPaper({ children }: { children: React.ReactNode }) {
  return <View style={s.paper}>{children}</View>
}

/** The main ink — dark brown, never pure black. */
export const INK = VINTAGE.ink

/** Back and «Aa»: frosted glass on the paper, the icon in the headings' red. */
const INK_BUTTONS = { bg: 'rgba(255,250,240,0.38)', fg: VINTAGE.heading, glass: true, border: 'rgba(255,255,255,0.8)' }

/** Line height as a multiple of size. */
export const LEADING = BODY_LEADING

/** A first-line indent, the way a novel opens each paragraph. */
const INDENT = '  '

/**
 * A run of text set like the page of a novel: each paragraph on its own line,
 * first line indented, a comfortable gap between paragraphs. Dialogue lines
 * (starting with a dash) and quotations are not indented, as in print.
 */
function Paragraphs({ text, style }: { text: React.ReactNode; style: TextStyle }) {
  const from = useSaveSource()
  if (typeof text !== 'string') return <Text selectable style={[s.matn, style]}>{text}</Text>
  const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean)
  return (
    <View style={s.paras}>
      {paras.map((p, i) => (
        // Selectable: a long press picks words out to copy, as in any book app.
        // On a page that says where it is from, a tap offers to keep the
        // paragraph in «المفضلة».
        <Text
          key={i}
          selectable
          onPress={from ? () => openSave({ ...from, text: p }) : undefined}
          suppressHighlighting
          style={[s.matn, style]}
        >
          {/^[-–—«"(﴿]/.test(p) ? p : INDENT + p}
        </Text>
      ))}
    </View>
  )
}

/** The text itself — the matn — in the reader's face, size and ink. */
export function BookText({ children }: { children: React.ReactNode; size?: number }) {
  const r = useReadingStyle()
  return (
    <Paragraphs
      text={children}
      style={{ color: r.color, fontSize: r.fontSize, lineHeight: r.lineHeight, fontFamily: r.fontFamily, textAlign: JUSTIFY }}
    />
  )
}

/** The explanation under a text: the same face and size as the text. */
export function BookProse({ children }: { children: React.ReactNode }) {
  return <BookText>{children}</BookText>
}

/**
 * A heading in Cairo Bold and dark green, with a hairline running on from it
 * to the far margin. `big` is the chapter's title (عنوان الباب), otherwise
 * a lesson's (عنوان الدرس).
 */
export function BookHeading({ children, big = false }: { children: React.ReactNode; big?: boolean }) {
  const r = useReadingStyle()
  const size = r.pt(big ? BOOK_PT.chapter : BOOK_PT.lesson)
  return (
    <View style={s.headingRow}>
      <Text style={[s.heading, { fontSize: size, lineHeight: Math.round(size * 1.6), color: VINTAGE.heading, fontFamily: VINTAGE_FONTS.uiBold }]}>
        {children}
      </Text>
      <View style={[s.headingRule, { backgroundColor: VINTAGE.divider }]} />
    </View>
  )
}

/** A small heading inside the text — «مثال من الحياة», «تعمق أكثر», «ببساطة»: Cairo Bold in brown. */
export function BookLabel({ children }: { children: React.ReactNode }) {
  const r = useReadingStyle()
  const size = r.pt(BOOK_PT.label)
  return (
    <Text style={[s.label, { fontSize: size, lineHeight: Math.round(size * 1.7), color: VINTAGE.secondary, fontFamily: VINTAGE_FONTS.uiBold }]}>
      {children}
    </Text>
  )
}

/**
 * An ayah or a hadith quoted in the text: Amiri Bold, a size above the
 * explanation, on a pale green ground, its reference under it in small Cairo.
 */
export function BookQuote({ children, source }: { children: React.ReactNode; source?: React.ReactNode }) {
  const r = useReadingStyle()
  const size = r.pt(BOOK_PT.quote)
  const ref = r.pt(BOOK_PT.ref)
  const from = useSaveSource()
  const text = typeof children === 'string' ? children.trim() : children
  return (
    <View style={[s.quote, { backgroundColor: VINTAGE.quoteBg }]}>
      <Text
        selectable
        onPress={from && typeof text === 'string' ? () => openSave({ ...from, text }) : undefined}
        suppressHighlighting
        style={[s.matn, { color: VINTAGE.ink, fontSize: size, lineHeight: Math.round(size * BODY_LEADING), fontFamily: VINTAGE_FONTS.amiriBold, textAlign: JUSTIFY }]}
      >
        {text}
      </Text>
      {source ? (
        <Text style={[s.quoteRef, { fontSize: ref, lineHeight: Math.round(ref * 1.6), color: VINTAGE.muted, fontFamily: VINTAGE_FONTS.ui }]}>
          {source}
        </Text>
      ) : null}
    </View>
  )
}

/** Dates, sources, «الحديث ٣ من ٤٢» — small Cairo, as a page number is set. */
export function BookMeta({ children, center = false }: { children: React.ReactNode; center?: boolean }) {
  const r = useReadingStyle()
  const size = r.pt(BOOK_PT.pageNumber)
  return (
    <Text style={[s.meta, center && s.center, { fontSize: size, lineHeight: Math.round(size * 1.6), color: VINTAGE.muted, fontFamily: VINTAGE_FONTS.ui }]}>
      {children}
    </Text>
  )
}

/** A quiet antique-gold rule with a small diamond at its middle. */
export function AntiqueDivider() {
  return (
    <View style={s.divider}>
      <View style={[s.dividerLine, { backgroundColor: VINTAGE.divider }]} />
      <View style={[s.diamond, { borderColor: VINTAGE.accent }]} />
      <View style={[s.dividerLine, { backgroundColor: VINTAGE.divider }]} />
    </View>
  )
}

/**
 * A button on the paper: outlined in brown by default, solid brown when it
 * is the page's one main action. Cairo, as every control here.
 */
export function VintageButton({
  label, onPress, icon, solid = false, done = false,
}: {
  label: string
  onPress: () => void
  icon?: IconName
  solid?: boolean
  /** Already done: a softer outline in olive. */
  done?: boolean
}) {
  const edge = done ? vintageTheme.colors.success : VINTAGE.heading
  const fg = solid && !done ? VINTAGE.paper : edge
  return (
    <PressableScale onPress={onPress} haptic={solid ? 'Medium' : 'Light'} scaleTo={0.97}>
      <View style={[s.btn, { borderColor: edge, backgroundColor: solid && !done ? VINTAGE.heading : 'transparent' }]}>
        {icon ? <Icon name={icon} size={16} color={fg} /> : null}
        <Text style={[s.btnTxt, { color: fg }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const SCREEN = Dimensions.get('screen')

const s = StyleSheet.create({
  backdrop: { backgroundColor: '#FFFFFF' },
  picture: { backgroundColor: VINTAGE.ink },
  paperImage: {
    position: 'absolute', top: 0, left: 0,
    width: SCREEN.width,
    height: SCREEN.height,
  },
  whitePage: {
    backgroundColor: '#FFFFFF', borderRadius: 20,
    paddingVertical: 8, paddingHorizontal: 10,
    shadowColor: '#000000', shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  // Book margins: about 22 a side with the screen's own padding.
  paper: { paddingTop: 18, paddingBottom: 10, paddingHorizontal: 8 },
  matn: { writingDirection: 'rtl' },
  paras: { gap: 10 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  headingRule: { flex: 1, height: StyleSheet.hairlineWidth * 2, minWidth: 40 },
  heading: { textAlign: 'left', writingDirection: 'rtl', flexShrink: 1 },
  meta: { textAlign: 'left', writingDirection: 'rtl' },
  label: { textAlign: 'left', writingDirection: 'rtl', marginTop: 4 },
  quote: { borderRadius: 10, paddingVertical: 12, paddingHorizontal: 14, gap: 4 },
  quoteRef: { textAlign: 'left', writingDirection: 'rtl' },
  center: { textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 14, paddingHorizontal: 24 },
  dividerLine: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  diamond: { width: 7, height: 7, borderWidth: 1, transform: [{ rotate: '45deg' }] },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    borderWidth: 1.2, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 18,
  },
  btnTxt: { fontFamily: VINTAGE_FONTS.uiMedium, ...VINTAGE_TYPE.button },
})
