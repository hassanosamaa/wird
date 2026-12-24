import React from 'react'
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Extrapolation, FadeIn, SlideInDown, interpolate, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import type { Evidence } from '@/sciences/types'
import { evidenceText, glass, interactiveFor, SCI_FONTS, useSciLook, useSciPage, type SciLook } from '@/sciences/interactive'

const PAPER = require('../../../assets/sciences/paper.png')

/** Arabic text set right to left in a forced-RTL app. */
export const rtl = { writingDirection: 'rtl', textAlign: 'left' } as const

/** A button of the interactive reader: filled, outlined or quiet, never under 44. */
export function SciButton({
  label, onPress, kind = 'solid', icon, disabled, selected, style, accessibilityLabel,
}: {
  label?: string
  onPress: () => void
  kind?: 'solid' | 'outline' | 'quiet'
  icon?: IconName
  disabled?: boolean
  selected?: boolean
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
}) {
  const c = useSciLook()
  const solid = kind === 'solid'
  const fg = solid ? c.onPrimary : kind === 'outline' ? c.primary : c.text
  return (
    <PressableScale
      onPress={disabled ? undefined : onPress}
      haptic="Light"
      scaleTo={0.97}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, selected }}
      style={style}
    >
      <View
        style={[
          s.button,
          !label && s.iconButton,
          solid && { backgroundColor: c.primary },
          kind === 'outline' && { borderWidth: selected ? 2 : 1.5, borderColor: c.primary, backgroundColor: selected ? c.soft : 'transparent' },
          kind === 'quiet' && { borderWidth: 1, borderColor: c.control },
          disabled && { opacity: 0.4 },
        ]}
      >
        {icon ? <Icon name={icon} size={20} color={fg} /> : null}
        {label ? <Text style={[s.buttonText, { color: fg }]} numberOfLines={1}>{label}</Text> : null}
      </View>
    </PressableScale>
  )
}

/** An ayah or a hadith as a card: its text, its source, and what it opens. */
export function EvidenceCard({
  e, meaning, onOpen,
}: { e: Evidence; meaning?: string; onOpen: () => void }) {
  const c = useSciLook()
  const [shown, setShown] = React.useState(false)
  const tafsir = e.type === 'quran' ? e.tafsir : undefined
  // The book's own short meaning first; for an ayah without one, its tafsir.
  const text = meaning ?? tafsir
  const label = meaning ? 'المعنى' : 'التفسير'
  return (
    <View style={[s.card, glass(c)]}>
      <Text style={[rtl, s.kind, { color: c.muted }]}>{e.type === 'quran' ? 'آية' : 'حديث'}</Text>
      <EvidenceText e={e} size={22} />
      <Text style={[rtl, s.ref, { color: c.muted }]}>{e.reference}</Text>
      {shown && text ? (
        <Animated.View entering={FadeIn} style={[s.meaningBox, { borderTopColor: c.line }]}>
          {!meaning && tafsir ? <Text style={[rtl, s.kind, { color: c.primary }]}>التفسير الميسر</Text> : null}
          <Text style={[rtl, s.meaning, { color: c.text }]}>{text}</Text>
        </Animated.View>
      ) : null}
      <View style={s.row}>
        {text ? (
          <SciButton kind="quiet" label={shown ? `أخفِ ${label}` : `اعرض ${label}`} onPress={() => setShown(!shown)} style={s.flex} />
        ) : null}
        <SciButton kind="outline" label="التفاصيل" onPress={onOpen} style={s.flex} />
      </View>
    </View>
  )
}

/** The words of an evidence: an ayah in the Quran's face, a hadith in the book's. */
export function EvidenceText({ e, size }: { e: Evidence; size: number }) {
  const c = useSciLook()
  if (e.type === 'quran') {
    return (
      <Text selectable style={[s.center, { color: c.ayah, fontFamily: SCI_FONTS.quran, fontSize: size, lineHeight: Math.round(size * 2.1) }]}>
        ﴿{evidenceText(e)}﴾
      </Text>
    )
  }
  return (
    <Text selectable style={[rtl, { color: c.text, fontFamily: SCI_FONTS.body, fontSize: size - 1, lineHeight: Math.round(size * 1.85) }]}>
      «{e.text}»
    </Text>
  )
}

/**
 * «نافذة الدليل»: rises from the foot without leaving the page — the text,
 * its source, its tafsir, and a short meaning where the book has one.
 * A tap outside or on × closes it.
 */
export function EvidenceSheet({
  book, lessonId, index, e, onClose,
}: { book: string; lessonId: string; index: number; e?: Evidence; onClose: () => void }) {
  const c = useSciLook()
  const insets = useSafeAreaInsets()
  const key = `${lessonId}#${index}`
  const meaning = interactiveFor(book).meanings[key]
  return (
    <Modal visible={!!e} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityLabel="إغلاق نافذة الدليل" accessibilityRole="button" />
      {e ? (
        <Animated.View
          entering={SlideInDown.duration(320)}
          accessibilityViewIsModal
          style={[s.sheet, { backgroundColor: c.bg, paddingBottom: 24 + insets.bottom }]}
        >
          <View style={s.sheetHead}>
            <Text style={[rtl, s.sheetKind, { color: c.primary }]}>{e.type === 'quran' ? 'الدليل من القرآن' : 'الدليل من السنة'}</Text>
            <SciButton kind="quiet" icon="x" onPress={onClose} accessibilityLabel="إغلاق" />
          </View>
          <ScrollView contentContainerStyle={s.sheetBody} showsVerticalScrollIndicator={false}>
          <EvidenceText e={e} size={24} />
          <View style={s.sourceRow}>
            <Text style={[s.sourceLabel, { color: c.muted }]}>المصدر</Text>
            <Text style={[rtl, s.source, { color: c.text }]}>{e.reference}</Text>
          </View>
          {meaning ? (
            <Text style={[rtl, s.note, { color: c.text, backgroundColor: c.card }]}>{meaning}</Text>
          ) : null}
          {e.type === 'quran' && e.tafsir ? (
            <View style={[s.tafsirBox, { backgroundColor: c.card }]}>
              <Text style={[rtl, s.sheetKind, { color: c.primary }]}>التفسير الميسر</Text>
              <Text selectable style={[rtl, s.tafsir, { color: c.text }]}>{e.tafsir}</Text>
            </View>
          ) : null}
          </ScrollView>
        </Animated.View>
      ) : null}
    </Modal>
  )
}

/** A term of the book's glossary, opened from the text: the word and its definition, as the book gives them. */
export function GlossSheet({ item, onClose }: { item: { term: string; definition: string } | null; onClose: () => void }) {
  const c = useSciLook()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={!!item} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }]} onPress={onClose} accessibilityLabel="إغلاق المصطلح" accessibilityRole="button" />
      {item ? (
        <Animated.View
          entering={SlideInDown.duration(280)}
          accessibilityViewIsModal
          style={[s.sheet, { backgroundColor: c.bg, paddingBottom: 24 + insets.bottom }]}
        >
          <View style={s.sheetHead}>
            <Text style={[rtl, s.sheetKind, { color: c.primary }]}>من معجم الكتاب</Text>
            <SciButton kind="quiet" icon="x" onPress={onClose} accessibilityLabel="إغلاق" />
          </View>
          <View style={[s.sheetBody, { paddingBottom: 8 }]}>
            <Text style={[rtl, { color: c.primary, fontFamily: SCI_FONTS.bodyBold, fontSize: 28, lineHeight: 48 }]}>{item.term}</Text>
            <Text selectable style={[rtl, { color: c.text, fontFamily: SCI_FONTS.body, fontSize: 21, lineHeight: 38 }]}>{item.definition}</Text>
          </View>
        </Animated.View>
      ) : null}
    </Modal>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  center: { textAlign: 'center', writingDirection: 'rtl' },
  button: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  iconButton: { width: 48, paddingHorizontal: 0 },
  buttonText: { fontFamily: SCI_FONTS.uiBold, fontSize: 15 },
  card: { borderRadius: 18, padding: 18, gap: 10 },
  kind: { fontFamily: SCI_FONTS.uiBold, fontSize: 12 },
  ref: { fontFamily: SCI_FONTS.ui, fontSize: 13 },
  meaningBox: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 4 },
  meaning: { fontFamily: SCI_FONTS.ui, fontSize: 15, lineHeight: 27 },
  sheet: {
    position: 'absolute', start: 0, end: 0, bottom: 0, maxHeight: '82%',
    borderTopStartRadius: 26, borderTopEndRadius: 26, paddingTop: 10, paddingHorizontal: 22, gap: 14,
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 20, shadowOffset: { width: 0, height: -8 }, elevation: 16,
  },
  tafsirBox: { borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16, gap: 4 },
  tafsir: { fontFamily: SCI_FONTS.ui, fontSize: 15, lineHeight: 27 },
  sheetBody: { gap: 14, paddingBottom: 4 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetKind: { fontFamily: SCI_FONTS.uiBold, fontSize: 14 },
  sourceRow: { flexDirection: 'row', gap: 12, alignItems: 'baseline' },
  sourceLabel: { fontFamily: SCI_FONTS.ui, fontSize: 13 },
  source: { flex: 1, fontFamily: SCI_FONTS.uiMedium, fontSize: 14 },
  note: { fontFamily: SCI_FONTS.body, fontSize: 18, lineHeight: 33, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, overflow: 'hidden' },
})

/**
 * The page under the glass: paper running into a cooler tint, and two soft
 * glows — gold and blue — that drift slowly as the page scrolls, so the
 * frosted cards above have light to catch. Fixed behind the scroll; drawn
 * once, moved on the UI thread.
 */
export function GlassBackdrop({ y, look }: { y?: SharedValue<number>; look?: SciLook }) {
  const base = useSciLook()
  const c = look ?? base
  const paper = useSciPage() === 'day'
  const { width: W, height: H } = useWindowDimensions()
  const drift = useAnimatedStyle(() => ({
    transform: [{ translateY: y ? interpolate(y.value, [0, 6000], [0, -H * 0.35], Extrapolation.CLAMP) : 0 }],
  }))
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={[c.bg, c.bg2]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {/* By day, the grain of paper under the glass: a small tile, repeated. */}
      {paper ? <Image source={PAPER} resizeMode="repeat" style={StyleSheet.absoluteFill} /> : null}
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, width: W, height: H * 1.4 }, drift]}>
        <Svg width={W} height={H * 1.4}>
          <Defs>
            <RadialGradient id="ga" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c.glowA} stopOpacity={c.glowAlphaA} />
              <Stop offset="1" stopColor={c.glowA} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id="gb" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={c.glowB} stopOpacity={c.glowAlphaB} />
              <Stop offset="1" stopColor={c.glowB} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={W * 0.85} cy={H * 0.28} r={W * 0.75} fill="url(#ga)" />
          <Circle cx={W * 0.1} cy={H * 0.85} r={W * 0.8} fill="url(#gb)" />
          <Circle cx={W * 0.9} cy={H * 1.25} r={W * 0.6} fill="url(#ga)" />
        </Svg>
      </Animated.View>
    </View>
  )
}

const APath = Animated.createAnimatedComponent(Path)

/**
 * A tick box whose tick is drawn as a stroke when it is checked — pen to
 * paper rather than a mark that appears. Without motion it is simply there.
 */
export function DrawnCheck({ on, color, ink, size = 26 }: { on: boolean; color: string; ink: string; size?: number }) {
  const reduced = useReducedMotion()
  const LEN = 22
  const drawn = useSharedValue(on ? 1 : 0)
  React.useEffect(() => {
    drawn.value = reduced ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: on ? 320 : 120 })
  }, [on, reduced])
  const props = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - drawn.value) }))
  const fill = useAnimatedStyle(() => ({ opacity: drawn.value }))
  return (
    <View style={{ width: size, height: size, borderRadius: 6, borderWidth: 1.5, borderColor: color, overflow: 'hidden' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color }, fill]} />
      <Svg width={size - 3} height={size - 3} viewBox="0 0 24 24">
        <APath d="M5 12.5l4.5 4.5L19 7.5" stroke={ink} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={LEN} animatedProps={props} />
      </Svg>
    </View>
  )
}
