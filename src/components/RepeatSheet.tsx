import React, { useEffect, useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'

export const MAX_REPEAT = 99

export type RepeatTarget = 'surah' | 'ayah'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  visible: boolean
  /** The surah playing, for naming what would be repeated. */
  surahName: string
  /** The verse under the reciter, or null when there is no timing for it. */
  ayahNum: number | null
  /** What is set now, so the sheet opens where it was left. */
  current: { target: RepeatTarget; times: number } | null
  onConfirm: (target: RepeatTarget, times: number) => void
  onClear: () => void
  onClose: () => void
}

/**
 * What to repeat, and how many times.
 *
 * Two questions on one sheet because they are never asked apart: a count with
 * nothing to count, or a target with no number, is half an instruction.
 *
 * The verse is only offered when one is known. Which verse the reciter is on
 * comes from published ayah timings, and plenty of recordings have none — on
 * those the row is there but disabled, so it is clear the choice exists and
 * why it cannot be taken.
 */
export function RepeatSheet({
  visible, surahName, ayahNum, current, onConfirm, onClear, onClose,
}: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const [target, setTarget] = useState<RepeatTarget>('surah')
  const [times, setTimes] = useState(3)

  useEffect(() => {
    if (!visible) return
    setTarget(current?.target ?? (ayahNum != null ? 'ayah' : 'surah'))
    setTimes(current?.times ?? 3)
  }, [visible, current, ayahNum])

  const step = (delta: number) =>
    setTimes((n) => Math.max(2, Math.min(MAX_REPEAT, n + delta)))

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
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
            التكرار
          </Text>

          {/* ── what ──────────────────────────────────────────────────── */}
          <Choice
            icon="book"
            title="السورة"
            hint={surahName}
            active={target === 'surah'}
            onPress={() => setTarget('surah')}
          />
          <Choice
            icon="repeat"
            title="الآية"
            hint={
              ayahNum != null
                ? `الآية ${toArabicNum(ayahNum)}`
                : 'هذا القارئ لا يوفّر توقيت الآيات'
            }
            active={target === 'ayah'}
            disabled={ayahNum == null}
            onPress={() => setTarget('ayah')}
          />

          {/* ── how many ──────────────────────────────────────────────── */}
          <View style={s.row}>
            <Step sign="−" onPress={() => step(-1)} disabled={times <= 2} />
            <View style={s.count}>
              <Text style={[s.number, { color: colors.textPrimary }]}>
                {toArabicNum(times)}
              </Text>
              <Text style={[s.unit, { color: colors.textSecondary }]}>مرات</Text>
            </View>
            <Step sign="+" onPress={() => step(1)} disabled={times >= MAX_REPEAT} />
          </View>

          <PressableScale
            onPress={() => onConfirm(target, times)}
            haptic="Medium"
            scaleTo={0.97}
          >
            <View
              style={[s.confirm, { backgroundColor: colors.primary, borderRadius: radius.md }]}
            >
              <Icon name="repeat" size={15} color={colors.textOnPrimary} />
              <Text style={[s.confirmText, { color: colors.textOnPrimary }]}>
                كرّر {target === 'surah' ? 'السورة' : 'الآية'} {toArabicNum(times)} مرات
              </Text>
            </View>
          </PressableScale>

          {/* Only worth showing when there is something to stop. */}
          {current ? (
            <PressableScale onPress={onClear} haptic="Light" scaleTo={0.98}>
              <View style={s.stopWrap}>
                <Icon name="x" size={13} color={colors.error} />
                <Text style={[s.stop, { color: colors.error }]}>إيقاف التكرار</Text>
              </View>
            </PressableScale>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function Choice({
  icon, title, hint, active, onPress, disabled = false,
}: {
  icon: 'book' | 'repeat'
  title: string
  hint: string
  active: boolean
  onPress: () => void
  disabled?: boolean
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98} disabled={disabled}>
      <View
        style={[
          s.choice,
          {
            backgroundColor: active ? alpha(colors.primary, 0.1) : colors.surface,
            borderColor: active ? alpha(colors.primary, 0.4) : colors.border,
            borderRadius: radius.md,
            opacity: disabled ? 0.45 : 1,
          },
        ]}
      >
        <Icon name={icon} size={17} color={active ? colors.primary : colors.textSecondary} />
        <View style={s.choiceText}>
          <Text style={[s.choiceTitle, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[s.choiceHint, { color: colors.textSecondary }]} numberOfLines={1}>
            {hint}
          </Text>
        </View>
        {active ? <Icon name="check" size={16} color={colors.primary} /> : null}
      </View>
    </PressableScale>
  )
}

function Step({ sign, onPress, disabled }: { sign: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} disabled={disabled}>
      <View
        style={[
          s.step,
          { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.35 : 1 },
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
  card: { width: '100%', maxWidth: 330, padding: 18, borderWidth, gap: 8 },

  title: { fontWeight: '800', textAlign: 'center', marginBottom: 6 },

  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderWidth,
  },
  choiceText: { flex: 1 },
  choiceTitle: { fontSize: 14, fontWeight: '700' },
  choiceHint: { fontSize: 11, marginTop: 2 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 6,
  },
  step: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
  },
  stepSign: { fontSize: 22, fontWeight: '700', lineHeight: 26 },
  count: { flex: 1, alignItems: 'center' },
  number: { fontSize: 34, fontWeight: '800', lineHeight: 40 },
  unit: { fontSize: 11, fontWeight: '600', marginTop: -2 },

  confirm: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
  },
  confirmText: { fontSize: 14, fontWeight: '700' },

  stopWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 10,
  },
  stop: { fontSize: 12, fontWeight: '600' },
})
