import React from 'react'
import { Dimensions, Image, Platform, StyleSheet, Text, View, type TextStyle } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { Screen, HeaderButtonToneContext } from '@/components/ui'
import { ThemeScope, useTokens } from '@/theme/ThemeProvider'

/**
 * The shell for reading pages — the hadith, the Names, the reader's book,
 * Riyad as-Salihin.
 *
 * A sheet of old book paper behind the text (`bgBook.jpg`), shown as it
 * is, and the page always in the sepia scope whatever the app is set to:
 * dark brown ink on cream, set in Amiri — the Bulaq press face — the way an
 * Arabic novel or a religious book is printed.
 */
export function BookScreen({ children }: { children: React.ReactNode; pattern?: unknown }) {
  return (
    <ThemeScope mode="sepia">
      <StatusBar style="dark" />
      {/* Back and share as solid ink circles, the paper's own colour inside. */}
      <HeaderButtonToneContext.Provider value={INK_BUTTONS}>
        <Shell>{children}</Shell>
      </HeaderButtonToneContext.Provider>
    </ThemeScope>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <Screen
      pattern={false}
      backdrop={
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* The paper is the page, binding shade and all: nothing over it.
              Sized to the whole physical screen rather than to this view, so
              it runs on under the navigation buttons instead of stopping
              short and leaving a pale strip below them. */}
          <Image
            source={BOOK_PAPER}
            style={s.paperImage}
            // The whole sheet, edge to edge — the light falling across its
            // top corner included. "cover" scaled it past the screen and cut
            // that corner off; the picture is a phone's shape already, so
            // fitting it exactly barely stretches it.
            resizeMode="stretch"
          />
        </View>
      }
    >
      {children}
    </Screen>
  )
}

/** The sheet of paper every reading page — and every shared card — is printed on. */
export const BOOK_PAPER = require('../../assets/bgBook.jpg')

/* ───────────────────────── the printed page ───────────────────────── */

/** Justified as a printed page is, where the platform can. */
export const JUSTIFY: TextStyle['textAlign'] =
  Platform.OS === 'ios' || (Platform.OS === 'android' && Number(Platform.Version) >= 26)
    ? 'justify'
    : 'left' // forceRTL swaps it: this right-aligns

/**
 * One block of the book, set straight on the page — no card behind it.
 * Successive blocks are told apart by their ornamented headings alone.
 */
export function BookPaper({ children }: { children: React.ReactNode }) {
  return <View style={s.paper}>{children}</View>
}

/**
 * Printer's black: not pure #000, which glares on cream, but the near-black
 * of ink soaked into paper — what a printed Arabic novel reads in.
 */
export const INK = '#16110B'

const INK_BUTTONS = { bg: '#16110B', fg: '#F3E7CF' }

/** The line spacing of a printed page: close, but with room for the marks. */
export const LEADING = 1.8

/** A first-line indent, the way a novel opens each paragraph. */
const INDENT = '  '

/**
 * A run of text set like the page of a novel: each paragraph on its own line
 * with its first line indented and almost no gap between paragraphs — the
 * page reads as one continuous block, not a stack of cards. Dialogue lines
 * (starting with a dash) and quotations are not indented, as in print.
 */
function Paragraphs({ text, style }: { text: React.ReactNode; style: TextStyle }) {
  if (typeof text !== 'string') return <Text selectable style={[s.matn, style]}>{text}</Text>
  const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean)
  return (
    <View style={s.paras}>
      {paras.map((p, i) => (
        // Selectable: a long press picks words out to copy, as in any book app.
        <Text key={i} selectable style={[s.matn, style]}>
          {/^[-–—«"(﴿]/.test(p) ? p : INDENT + p}
        </Text>
      ))}
    </View>
  )
}

/** The text itself — the matn — in the book face, justified, in printer's black. */
export function BookText({ children, size = 22 }: { children: React.ReactNode; size?: number }) {
  const { typography } = useTokens()
  return (
    <Paragraphs
      text={children}
      style={{
        color: INK,
        fontSize: size,
        lineHeight: Math.round(size * LEADING),
        fontFamily: typography.arabicBook,
        textAlign: JUSTIFY,
      }}
    />
  )
}

/** Commentary under the text: the same face and ink, a step smaller. */
export function BookProse({ children }: { children: React.ReactNode }) {
  const { typography } = useTokens()
  return (
    <Paragraphs
      text={children}
      style={{
        color: INK,
        fontSize: 20,
        lineHeight: Math.round(20 * LEADING),
        fontFamily: typography.arabicBook,
        textAlign: JUSTIFY,
      }}
    />
  )
}

/**
 * A heading as a novel sets one: on the reading side, in the bold cut, with
 * a thin rule running on from it to the far margin.
 */
export function BookHeading({ children, big = false }: { children: React.ReactNode; big?: boolean }) {
  const { typography } = useTokens()
  return (
    <View style={s.headingRow}>
      <Text
        style={[
          s.heading,
          {
            color: INK,
            fontFamily: typography.arabicBookBold,
            fontSize: big ? 24 : 20,
            lineHeight: big ? 42 : 36,
          },
        ]}
      >
        {children}
      </Text>
      <View style={[s.headingRule, { backgroundColor: INK }]} />
    </View>
  )
}

const SCREEN = Dimensions.get('screen')

const s = StyleSheet.create({
  paperImage: {
    position: 'absolute', top: 0, left: 0,
    width: SCREEN.width,
    height: SCREEN.height,
  },
  // Book margins: wider than the app's usual 16 a side.
  paper: { paddingTop: 18, paddingBottom: 10, paddingHorizontal: 14 },
  matn: { writingDirection: 'rtl' },
  // Paragraphs follow on closely, as printed; the indent marks each one.
  paras: { gap: 4 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  // A solid rule in the same ink: a half-tone one read as a pale, almost white line on the cream.
  headingRule: { flex: 1, height: 1.2, minWidth: 40, opacity: 0.85 },
  heading: { textAlign: 'left', writingDirection: 'rtl', flexShrink: 1 },
})
