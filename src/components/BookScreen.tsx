import React, { useState } from 'react'
import { Dimensions, Image, useWindowDimensions, StyleSheet, Text, View, type ImageSourcePropType, type TextStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Screen, HeaderButtonToneContext } from '@/components/ui'
import { openSave, useSaveSource } from '@/components/SaveSheet'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { ThemeOverride } from '@/theme/ThemeProvider'
import { BODY_LEADING, BOOK_PT, VINTAGE, VINTAGE_FONTS, VINTAGE_TYPE, vintageTheme } from '@/theme/vintage'
import { useReadingStyle } from '@/store/readingPrefs'
import { PaperFrame } from '@/components/PaperFrame'

/**
 * The shell for reading pages — the hadith, the Names, the reader's book,
 * Riyad as-Salihin.
 *
 * Sheets of aged paper in a gold frame (BookPaper): the text in Amiri Bold, a
 * gold diamond before each paragraph, the title in gold under the app's
 * logo, ayat and hadith on a warm tan ground — all scaled together to the
 * size the reader chose. Colours, faces and sizes come from theme/vintage.ts.
 * «علوم شرعية» has its own look and takes nothing from here.
 */
export function BookScreen({ children, backdrop }: {
  children: React.ReactNode
  pattern?: unknown
  /** A picture behind the page — a chapter's own — instead of the plain paper. */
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
          // The paper's plain colour, run on under the navigation buttons.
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

/* ───────────────────────── the printed page ───────────────────────── */

/**
 * One sheet of the book: the framed paper, as wide as the screen and as tall
 * as its text. `page` is the number at its foot, «٢ / ٦».
 */
export function BookPaper({ children, page }: { children: React.ReactNode; page?: string }) {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const screen = useWindowDimensions()
  // The frame grows with the sheet's width, so on a tablet its margins do too.
  const k = Math.max(1, (size.width || screen.width) / 386)
  return (
    <View
      style={[s.paper, { paddingTop: 58 * k, paddingBottom: 48 * k, paddingHorizontal: 34 * k }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout
        setSize((was) => (was.width === width && was.height === height ? was : { width, height }))
      }}
    >
      <PaperFrame width={size.width} height={size.height} />
      {children}
      {page ? <View style={s.page}><BookMeta>{page}</BookMeta></View> : null}
    </View>
  )
}

/** «٢ / ٦» for a sheet's foot. */
export function pageOf(n: number, total: number) {
  return `${n} / ${total}`.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The main ink — brown-black, never pure black. */
export const INK = VINTAGE.ink

/** Back and «Aa»: frosted glass on the paper, the icon in brown. */
const INK_BUTTONS = { bg: 'rgba(255,250,240,0.38)', fg: VINTAGE.control, glass: true, border: 'rgba(255,255,255,0.8)' }

/** Line height as a multiple of size. */
export const LEADING = BODY_LEADING

/** One point on the page: a gold diamond on its first line, the text beside it. */
export function BookPoint({ children }: { children: React.ReactNode }) {
  const r = useReadingStyle()
  return (
    <View style={s.point}>
      <View style={[s.bullet, { marginTop: Math.round((r.lineHeight - BULLET) / 2) }]} />
      <View style={s.pointText}>{children}</View>
    </View>
  )
}

const TASHKEEL = /[\u064B-\u0652\u0670\u0640]/g
const ORDINAL = /^(ال(أول|أولى|ثاني|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر|حادي|حادية)ة?( عشرة?)?|أولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا|ثامنا|تاسعا|عاشرا)$/

/** The length of the ordinal a paragraph opens with, colon included — «الثاني:» — or 0. */
function ordinalEnd(p: string) {
  const colon = p.indexOf(':')
  if (colon < 1 || colon > 40) return 0
  return ORDINAL.test(p.slice(0, colon).replace(TASHKEEL, '').trim()) ? colon + 1 : 0
}

/**
 * A run of text, each paragraph a point of its own. A dash that listed the
 * paragraph gives way to the diamond, and an ordinal opening it is in gold.
 */
function Paragraphs({ text, style }: { text: React.ReactNode; style: TextStyle }) {
  const from = useSaveSource()
  if (typeof text !== 'string') return <Text selectable style={[s.matn, style]}>{text}</Text>
  const paras = text.split(/\n+/).map((p) => p.trim().replace(/^–\s+/, '')).filter(Boolean)
  return (
    <View style={s.paras}>
      {paras.map((p, i) => {
        const lead = ordinalEnd(p)
        // Selectable: a long press picks words out to copy, as in any book app.
        // On a page that says where it is from, a tap offers to keep the
        // paragraph in «المفضلة».
        return (
          <BookPoint key={i}>
            <Text
              selectable
              onPress={from ? () => openSave({ ...from, text: p }) : undefined}
              suppressHighlighting
              style={[s.matn, style]}
            >
              {lead ? <Text style={{ color: VINTAGE.heading }}>{p.slice(0, lead)}</Text> : null}
              {p.slice(lead)}
            </Text>
          </BookPoint>
        )
      })}
    </View>
  )
}

/** The text itself — the matn — in the reader's face, size and ink. */
export function BookText({ children }: { children: React.ReactNode; size?: number }) {
  const r = useReadingStyle()
  return (
    <Paragraphs
      text={children}
      style={{ color: r.color, fontSize: r.fontSize, lineHeight: r.lineHeight, fontFamily: r.fontFamily }}
    />
  )
}

/** The explanation under a text: the same face and size as the text. */
export function BookProse({ children }: { children: React.ReactNode }) {
  return <BookText>{children}</BookText>
}

/**
 * A heading in gold. `big` is the sheet's title (عنوان الباب), small and
 * centred under the logo; otherwise a lesson's (عنوان الدرس), in the
 * text's own face and size with a hairline running on to the far margin.
 */
export function BookHeading({ children, big = false }: { children: React.ReactNode; big?: boolean }) {
  const r = useReadingStyle()
  const size = r.pt(big ? BOOK_PT.chapter : BOOK_PT.lesson)
  if (big) {
    return (
      <Text style={[s.title, { fontSize: size, lineHeight: Math.round(size * 1.8) }]}>{children}</Text>
    )
  }
  return (
    <View style={s.headingRow}>
      <Text style={[s.heading, { fontSize: size, lineHeight: Math.round(size * 1.6), color: VINTAGE.heading, fontFamily: VINTAGE_FONTS.amiriBold }]}>
        {children}
      </Text>
      <View style={[s.headingRule, { backgroundColor: VINTAGE.divider }]} />
    </View>
  )
}

/** A small heading inside the text — «مثال من الحياة», «تعمق أكثر», «ببساطة»: Amiri Bold in brown. */
export function BookLabel({ children }: { children: React.ReactNode }) {
  const r = useReadingStyle()
  const size = r.pt(BOOK_PT.label)
  return (
    <Text style={[s.label, { fontSize: size, lineHeight: Math.round(size * 1.7), color: VINTAGE.secondary, fontFamily: VINTAGE_FONTS.amiriBold }]}>
      {children}
    </Text>
  )
}

/**
 * An ayah or a hadith quoted in the text: Amiri Bold, a size above the
 * explanation, on a warm tan ground, its reference under it in small Cairo.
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
        style={[s.matn, { color: VINTAGE.ink, fontSize: size, lineHeight: Math.round(size * BODY_LEADING), fontFamily: VINTAGE_FONTS.amiriBold }]}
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

/** Dates, sources, «الحديث ٣ من ٤٢», «٢ / ٦» — small Amiri Bold in brown. */
export function BookMeta({ children, center = false }: { children: React.ReactNode; center?: boolean }) {
  const r = useReadingStyle()
  const size = r.pt(BOOK_PT.pageNumber)
  return (
    <Text style={[s.meta, center && s.center, { fontSize: size, lineHeight: Math.round(size * 1.6), color: VINTAGE.muted, fontFamily: VINTAGE_FONTS.amiriBold }]}>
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
  const edge = done ? vintageTheme.colors.success : VINTAGE.control
  const fg = solid && !done ? VINTAGE.paper : edge
  return (
    <PressableScale onPress={onPress} haptic={solid ? 'Medium' : 'Light'} scaleTo={0.97}>
      <View style={[s.btn, { borderColor: edge, backgroundColor: solid && !done ? VINTAGE.control : 'transparent' }]}>
        {icon ? <Icon name={icon} size={16} color={fg} /> : null}
        <Text style={[s.btnTxt, { color: fg }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const SCREEN = Dimensions.get('screen')
/** The diamond's side, and the gap between points: 16 of the design's 1080. */
const BULLET = 6

const s = StyleSheet.create({
  backdrop: { backgroundColor: VINTAGE.paper },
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
  // Out over the page's own 16 of padding, edge to edge; the text then clears
  // the logo at the top and the frame's lines at the sides (BookPaper's padding).
  paper: { marginHorizontal: -16, minHeight: 200, backgroundColor: VINTAGE.paper },
  page: { marginTop: 14 },
  // forceRTL swaps 'left': this right-aligns.
  matn: { writingDirection: 'rtl', textAlign: 'left' },
  paras: { gap: BULLET },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  pointText: { flex: 1 },
  bullet: { width: BULLET, height: BULLET, backgroundColor: VINTAGE.accent, transform: [{ rotate: '45deg' }] },
  title: { textAlign: 'center', writingDirection: 'rtl', color: VINTAGE.heading, fontFamily: VINTAGE_FONTS.title, marginBottom: 20 },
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
