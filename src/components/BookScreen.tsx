import React from 'react'
import { Dimensions, Image, useWindowDimensions, StyleSheet, Text, View, type ImageSourcePropType, type TextStyle } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { Screen, HeaderButtonToneContext } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { ThemeOverride } from '@/theme/ThemeProvider'
import { BOOK_PT, VINTAGE, VINTAGE_FONTS, VINTAGE_TYPE, vintageTheme } from '@/theme/vintage'
import { useReadingStyle } from '@/store/readingPrefs'

/**
 * The shell around the books — their lists, and what shows when a page is not
 * found — and the pieces their pages are set from. The books themselves are
 * read a page at a time in BookReader. Colours, faces and sizes come from
 * theme/vintage.ts. «علوم شرعية» has its own look and takes nothing from here.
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

/** «٢ / ٦» for a sheet's foot, or «٢» while the total is not known. */
export function pageOf(n: number, total?: number) {
  return (total == null ? `${n}` : `${n} / ${total}`).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The main ink — brown-black, never pure black. */
export const INK = VINTAGE.ink

/** Back and «Aa»: frosted glass on the paper, the icon in brown. */
const INK_BUTTONS = { bg: 'rgba(255,250,240,0.38)', fg: VINTAGE.control, glass: true, border: 'rgba(255,255,255,0.8)' }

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

/** One of the small round buttons that close a chapter. */
export interface BookActionProps {
  icon: IconName
  /** A word or two under it. */
  caption: string
  /** What it does in full, for a screen reader; the caption where left out. */
  label?: string
  onPress: () => void
  /** The page's one main action. */
  solid?: boolean
  /** Already done: in olive. */
  done?: boolean
}

function BookAction({ icon, caption, label = caption, onPress, solid = false, done = false }: BookActionProps) {
  const edge = done ? vintageTheme.colors.success : VINTAGE.control
  const full = solid || done
  return (
    <PressableScale onPress={onPress} haptic={solid ? 'Medium' : 'Light'} scaleTo={0.92} accessibilityLabel={label}>
      <View style={s.action}>
        <View style={[s.disc, { borderColor: edge, backgroundColor: full ? edge : 'transparent' }]}>
          <Icon name={done ? 'check' : icon} size={20} color={full ? VINTAGE.paper : edge} />
        </View>
        <Text style={[s.caption, { color: edge }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{caption}</Text>
      </View>
    </PressableScale>
  )
}

/** The chapter's closing row: its actions as icons, and a line on where it stands. */
export function BookActions({ actions, meta }: { actions: (BookActionProps | null | false)[]; meta?: string }) {
  return (
    <View style={s.closing}>
      <View style={s.actions}>
        {actions.map((a) => (a ? <BookAction key={a.icon} {...a} /> : null))}
      </View>
      {meta ? <BookMeta center>{meta}</BookMeta> : null}
    </View>
  )
}

/** The room `BookActions` takes with this `meta`, a little to spare; up to four actions keep to one row. */
export const actionsHeight = (meta = '') => 96 + Math.ceil(meta.length / 36) * 30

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
  // forceRTL swaps 'left': this right-aligns.
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  pointText: { flex: 1 },
  bullet: { width: BULLET, height: BULLET, backgroundColor: VINTAGE.accent, transform: [{ rotate: '45deg' }] },
  title: { textAlign: 'center', writingDirection: 'rtl', color: VINTAGE.heading, fontFamily: VINTAGE_FONTS.title, marginBottom: 20 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  headingRule: { flex: 1, height: StyleSheet.hairlineWidth * 2, minWidth: 40 },
  heading: { textAlign: 'left', writingDirection: 'rtl', flexShrink: 1 },
  meta: { textAlign: 'left', writingDirection: 'rtl' },
  label: { textAlign: 'left', writingDirection: 'rtl', marginTop: 4 },
  center: { textAlign: 'center' },
  closing: { gap: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  action: { width: 76, alignItems: 'center', gap: 4 },
  disc: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center' },
  caption: { fontFamily: VINTAGE_FONTS.uiMedium, fontSize: 12, lineHeight: 20 },
})
