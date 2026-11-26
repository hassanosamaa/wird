import React, { useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator, Image, Modal, ScrollView, Share, StyleSheet, Text, View,
  useWindowDimensions, type ViewInstance,
} from 'react-native'
import { captureRef } from 'react-native-view-shot'
import { HeaderAction } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { BOOK_PAPER, INK, JUSTIFY, LEADING } from '@/components/BookScreen'

type SharingModule = typeof import('expo-sharing')

/** expo-sharing throws where its native module is absent; required on demand. */
function loadSharing(): SharingModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as SharingModule
  } catch {
    return null
  }
}

/** Two frames: long enough for a state change to reach the screen before capture. */
const nextPaint = () =>
  new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))

/**
 * The pieces a passage can be cropped by: its paragraphs, or — for a passage
 * that is one long paragraph, as most hadith are — its sentences.
 */
function splitUnits(text: string): { units: string[]; joiner: string } {
  const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean)
  if (paras.length > 1) return { units: paras, joiner: '\n' }
  // Each sentence with the mark that ends it; no lookbehind, for older engines.
  const sentences = ((paras[0] ?? '').match(/[^.!؟?:؛]+[.!؟?:؛]*/g) ?? [])
    .map((x) => x.trim())
    .filter(Boolean)
  return sentences.length > 1 ? { units: sentences, joiner: ' ' } : { units: paras, joiner: '\n' }
}

interface Props {
  /** The heading: the hadith's title, the Name, the chapter. */
  title: string
  /** The text itself. */
  text: string
  /** Where it is from — a book and its author, «الأربعون النووية»… */
  source: string
}

/**
 * The share button for a reading page, and the sheet it opens: the passage
 * printed on the same paper, in the same face, going out as that picture or
 * as plain text. The whole passage by default; «قص» lets the reader tap away
 * the paragraphs (or sentences) they don't want, and only what is left is
 * pictured or sent. Copying a few words is a long press on the page itself.
 */
export function BookShareAction({ title, text, source }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <HeaderAction icon="share" onPress={() => setOpen(true)} />
      {open ? (
        <BookShareSheet onClose={() => setOpen(false)} title={title} text={text} source={source} />
      ) : null}
    </>
  )
}

function BookShareSheet({ onClose, title, text, source }: Props & { onClose: () => void }) {
  const { colors, typography } = useTokens()
  const { height } = useWindowDimensions()
  const cardRef = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)
  const [cropping, setCropping] = useState(false)
  const [capturing, setCapturing] = useState(false)

  const { units, joiner } = useMemo(() => splitUnits(text), [text])
  const [dropped, setDropped] = useState<Set<number>>(() => new Set())

  const kept = units.filter((_, i) => !dropped.has(i))
  const nothingLeft = kept.length === 0
  const plain = `${title}\n\n${kept.join(joiner)}\n\n— ${source}`

  const toggle = (i: number) =>
    setDropped((d) => {
      const next = new Set(d)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })

  const shareText = () => {
    if (nothingLeft) return
    Share.share({ message: plain }).catch(() => {})
  }

  const shareImage = async () => {
    if (!cardRef.current || busy || nothingLeft) return
    setBusy(true)
    // The picture shows only what was kept, with none of the crop marks.
    setCapturing(true)
    try {
      await nextPaint()
      const uri = await captureRef(cardRef, { format: 'png', quality: 1 })
      const Sharing = loadSharing()
      if (Sharing && (await Sharing.isAvailableAsync())) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: title })
      } else {
        await Share.share({ message: plain })
      }
    } catch {
      await Share.share({ message: plain }).catch(() => {})
    } finally {
      setCapturing(false)
      setBusy(false)
    }
  }

  const showMarks = cropping && !capturing
  const shown = showMarks ? units.map((u, i) => ({ u, i })) : units.map((u, i) => ({ u, i })).filter(({ i }) => !dropped.has(i))

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[s.overlay, { backgroundColor: alpha('#000000', 0.6) }]}>
        <ScrollView
          style={{ maxHeight: height * 0.68 }}
          contentContainerStyle={s.scroll}
          showsVerticalScrollIndicator={false}
        >
          {/* What is captured: the card only, none of the buttons. */}
          <View ref={cardRef} collapsable={false} style={s.card}>
            <Image source={BOOK_PAPER} style={StyleSheet.absoluteFill} resizeMode="cover" />
            <View style={s.headRow}>
              <Text style={[s.head, { fontFamily: typography.arabicBookBold }]}>{title}</Text>
              <View style={s.rule} />
            </View>

            <Text style={[s.body, { fontFamily: typography.arabicBook, textAlign: JUSTIFY }]}>
              {shown.map(({ u, i }, k) => {
                const off = dropped.has(i)
                return (
                  <Text
                    key={i}
                    onPress={showMarks ? () => toggle(i) : undefined}
                    suppressHighlighting
                    style={
                      showMarks
                        ? off
                          ? s.dropped
                          : { backgroundColor: alpha(INK, 0.06) }
                        : undefined
                    }
                  >
                    {u}
                    {k < shown.length - 1 ? joiner : ''}
                  </Text>
                )
              })}
            </Text>

            <Text style={[s.source, { fontFamily: typography.arabicBook }]}>— {source}</Text>
          </View>
        </ScrollView>

        <Text style={s.tip}>
          {cropping
            ? `اضغط على أي ${joiner === '\n' ? 'فقرة' : 'جملة'} لتشيلها من الصورة، واضغط تاني لترجّعها`
            : 'لنسخ جزء من النص: اضغط عليه مطولًا في الصفحة'}
        </Text>

        <View style={s.actions}>
          <Action icon="share" label="صورة" onPress={shareImage} busy={busy} primary disabled={nothingLeft} />
          <Action icon="read" label="نص" onPress={shareText} disabled={nothingLeft} />
          {units.length > 1 ? (
            <Action
              icon={cropping ? 'check' : 'edit'}
              label={cropping ? 'تمّ' : 'قص'}
              onPress={() => setCropping((c) => !c)}
              on={cropping}
            />
          ) : null}
          <Action icon="x" label="إغلاق" onPress={onClose} />
        </View>
        {cropping && dropped.size > 0 ? (
          <PressableScale onPress={() => setDropped(new Set())} haptic="Light" scaleTo={0.96}>
            <Text style={[s.reset, { color: colors.primaryLight }]}>رجّع النص كله</Text>
          </PressableScale>
        ) : null}
      </View>
    </Modal>
  )
}

function Action({
  icon, label, onPress, busy = false, primary = false, on = false, disabled = false,
}: {
  icon: IconName
  label: string
  onPress: () => void
  busy?: boolean
  primary?: boolean
  on?: boolean
  disabled?: boolean
}) {
  const { colors, radius } = useTokens()
  const fg = primary ? '#F3E7CF' : on ? colors.textOnPrimary : colors.textPrimary
  return (
    <View style={{ flex: 1, opacity: disabled ? 0.45 : 1 }}>
      <PressableScale onPress={disabled ? () => {} : onPress} haptic="Light" scaleTo={0.95}>
        <View
          style={[
            s.action,
            {
              borderRadius: radius.md,
              backgroundColor: primary ? INK : on ? colors.primary : colors.surfaceSolid,
              borderColor: primary ? INK : on ? colors.primary : colors.borderControl,
            },
          ]}
        >
          {busy ? <ActivityIndicator color={fg} /> : <Icon name={icon} size={17} color={fg} />}
          <Text style={[s.actionTxt, { color: fg }]}>{label}</Text>
        </View>
      </PressableScale>
    </View>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 16, gap: 12 },
  scroll: { flexGrow: 0 },
  card: { overflow: 'hidden', borderRadius: 14, paddingVertical: 26, paddingHorizontal: 24, gap: 14 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  head: { color: INK, fontSize: 21, lineHeight: 38, textAlign: 'left', writingDirection: 'rtl', flexShrink: 1 },
  rule: { flex: 1, height: 1.2, minWidth: 30, backgroundColor: INK, opacity: 0.85 },
  body: { color: INK, fontSize: 18, lineHeight: Math.round(18 * LEADING), writingDirection: 'rtl' },
  dropped: { color: alpha(INK, 0.28), textDecorationLine: 'line-through' },
  source: { color: INK, opacity: 0.7, fontSize: 14, textAlign: 'left', writingDirection: 'rtl' },
  tip: { color: '#FFFFFF', fontSize: 12.5, textAlign: 'center', opacity: 0.9, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    borderWidth: 1, paddingVertical: 12, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  actionTxt: { fontSize: 13.5, fontWeight: '700' },
  reset: { fontSize: 13, fontWeight: '700', textAlign: 'center', paddingVertical: 4 },
})
