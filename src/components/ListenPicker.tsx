import React, { useEffect, useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'

export const MAX_LISTEN = 99

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  visible: boolean
  ayahNum: number
  /** The count last chosen, so the dialog opens where the reader left it. */
  current: number
  onConfirm: (times: number) => void
  onClose: () => void
}

/**
 * Asks how many times to play one ayah.
 *
 * Nothing but a number between a minus and a plus. It had a keyboard field and
 * a row of common counts as well, which is a lot of dialog for a question
 * whose answer is almost always within a couple of taps of where it opens.
 */
export function ListenPicker({ visible, ayahNum, current, onConfirm, onClose }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const [times, setTimes] = useState(1)

  // Reopening starts from the last answer, not from wherever it was left.
  useEffect(() => {
    if (visible) setTimes(current > 0 ? Math.min(current, MAX_LISTEN) : 1)
  }, [visible, current])

  const step = (delta: number) =>
    setTimes((n) => Math.max(1, Math.min(MAX_LISTEN, n + delta)))

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* Tapping the dimmed area is the quickest way out. */}
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
        onPress={onClose}
      >
        <Pressable
          style={[
            s.card,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderRadius: radius.lg,
              ...shadows.lg,
            },
          ]}
          onPress={() => {}}
        >
          <Text
            style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
          >
            تكرار الآية {toArabicNum(ayahNum)}
          </Text>

          {/* ── − number + ─────────────────────────────────────────────── */}
          <View style={s.row}>
            <Step sign="−" onPress={() => step(-1)} disabled={times <= 1} />

            <View style={s.count}>
              <Text style={[s.number, { color: colors.textPrimary }]}>
                {toArabicNum(times)}
              </Text>
              <Text style={[s.unit, { color: colors.textSecondary }]}>
                {times === 1 ? 'مرة' : 'مرات'}
              </Text>
            </View>

            <Step sign="+" onPress={() => step(1)} disabled={times >= MAX_LISTEN} />
          </View>

          {/* ── Confirm ───────────────────────────────────────────────── */}
          <PressableScale onPress={() => onConfirm(times)} haptic="Medium" scaleTo={0.97}>
            <View style={[s.confirm, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Icon name="play" size={15} color={colors.textOnPrimary} />
              <Text style={[s.confirmText, { color: colors.textOnPrimary }]}>استمع</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

/** A round − or + beside the count. */
function Step({
  sign, onPress, disabled,
}: {
  sign: '−' | '+'
  onPress: () => void
  disabled: boolean
}) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} disabled={disabled}>
      <View
        style={[
          s.step,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: disabled ? 0.35 : 1,
          },
        ]}
      >
        <Text style={[s.stepSign, { color: colors.textPrimary }]}>{sign}</Text>
      </View>
    </PressableScale>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 300, padding: 18, borderWidth },

  title: { fontWeight: '800', textAlign: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 18,
  },
  step: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
  },
  stepSign: { fontSize: 24, fontWeight: '700', lineHeight: 28 },

  count: { flex: 1, alignItems: 'center' },
  number: { fontSize: 38, fontWeight: '800', lineHeight: 44 },
  unit: { fontSize: 12, fontWeight: '600', marginTop: -2 },

  confirm: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
  },
  confirmText: { fontSize: 15, fontWeight: '700' },
})
