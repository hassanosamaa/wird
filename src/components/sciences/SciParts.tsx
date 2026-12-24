import React from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { useSciences } from '@/store/sciences'
import type { Evidence } from '@/sciences/types'
import { evidenceText, interactiveFor, SCI_FONTS, useSciLook } from '@/sciences/interactive'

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
    <View style={[s.card, { backgroundColor: c.card }]}>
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
 * its source, a short meaning where the book has one, and «احفظ في دفتري».
 * A tap outside or on × closes it.
 */
export function EvidenceSheet({
  book, lessonId, index, e, onClose,
}: { book: string; lessonId: string; index: number; e?: Evidence; onClose: () => void }) {
  const c = useSciLook()
  const insets = useSafeAreaInsets()
  const key = `${lessonId}#${index}`
  const saved = useSciences((st) => !!st.books[book]?.notebook?.includes(key))
  const toggleNote = useSciences((st) => st.toggleNote)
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
          <SciButton
            kind={saved ? 'outline' : 'solid'}
            label={saved ? 'محفوظ في دفتري' : 'احفظ في دفتري'}
            selected={saved}
            onPress={() => toggleNote(book, key)}
          />
          </ScrollView>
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
