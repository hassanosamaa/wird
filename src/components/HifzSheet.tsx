import React, { useEffect, useMemo, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SURAH_NAMES } from '@/api'
import { hifzOfSurah } from '@/hifz'
import { ayahCountOf, toArabicNum } from '@/memorizeMap'
import { useMemorize } from '@/store/memorize'
import { Step } from '@/components/AyahListenCard'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'

/** Marks a surah memorized — all of it, or from one ayah to another. */
export function HifzSheet({ surah, onClose }: { surah: number | null; onClose: () => void }) {
  return (
    <Modal visible={surah != null} transparent animationType="slide" onRequestClose={onClose}>
      {surah != null ? <Body key={surah} surah={surah} onClose={onClose} /> : null}
    </Modal>
  )
}

function Body({ surah, onClose }: { surah: number; onClose: () => void }) {
  const { colors, radius, shadows, spacing, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const memorized = useMemorize((s) => s.memorized)
  const loose = useMemorize((s) => s.loose)
  const setAyahs = useMemorize((s) => s.setAyahs)
  const total = ayahCountOf(surah)
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(total)

  const have = useMemo(() => hifzOfSurah({ memorized, loose }, surah), [memorized, loose, surah])
  let inRange = 0
  for (let n = from; n <= to; n++) if (have.has(n)) inRange++
  const size = to - from + 1
  const whole = size === total

  const clamp = (n: number) => Math.max(1, Math.min(total, n))
  const changeFrom = (n: number) => { const v = clamp(n); setFrom(v); if (to < v) setTo(v) }
  const changeTo = (n: number) => { const v = clamp(n); setTo(v); if (from > v) setFrom(v) }

  const apply = (on: boolean) => {
    setAyahs(surah, from, to, on)
    onClose()
  }
  const what = whole ? 'السورة كلها' : size === 1 ? 'الآية' : 'الآيات دي'

  return (
    <View style={s.fill}>
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
        onPress={onClose}
        accessibilityLabel="إغلاق"
      />
      <View
        style={{
          backgroundColor: colors.surfaceSolid,
          borderTopStartRadius: radius.card,
          borderTopEndRadius: radius.card,
          padding: spacing.md,
          paddingBottom: insets.bottom + spacing.md,
          gap: spacing.md,
          ...shadows.lg,
        }}
      >
        <View>
          <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}>
            حفظ سورة {SURAH_NAMES[surah]}
          </Text>
          <Text style={[s.start, { color: colors.textSecondary, fontSize: typography.caption }]}>
            {have.size === total
              ? 'محفوظة كاملة'
              : `محفوظ ${toArabicNum(have.size)} من ${toArabicNum(total)} آية`}
          </Text>
        </View>

        <Bound label="من آية" value={from} max={total} onChange={changeFrom} />
        <Bound label="إلى آية" value={to} max={total} onChange={changeTo} />
        {!whole ? (
          <PressableScale onPress={() => { setFrom(1); setTo(total) }} haptic="Light">
            <Text style={[s.link, { color: colors.primary, fontSize: typography.body, padding: spacing.sm }]}>
              اختار السورة كلها
            </Text>
          </PressableScale>
        ) : null}

        {inRange < size ? (
          <PressableScale onPress={() => apply(true)} haptic="Medium" scaleTo={0.97}>
            <View style={[s.btn, { backgroundColor: colors.primary, borderColor: colors.primary, borderRadius: radius.lg, padding: spacing.md }]}>
              <Text style={[s.btnTxt, { color: colors.textOnPrimary, fontSize: typography.body }]}>حفظت {what}</Text>
            </View>
          </PressableScale>
        ) : null}
        {inRange > 0 ? (
          <PressableScale onPress={() => apply(false)} haptic="Light" scaleTo={0.97}>
            <View style={[s.btn, { borderColor: colors.borderControl, borderRadius: radius.lg, padding: spacing.md }]}>
              <Text style={[s.btnTxt, { color: colors.textPrimary, fontSize: typography.body }]}>
                شيل علامة الحفظ من {what}
              </Text>
            </View>
          </PressableScale>
        ) : null}
      </View>
    </View>
  )
}

function Bound({ label, value, max, onChange }: {
  label: string; value: number; max: number; onChange: (n: number) => void
}) {
  const { colors, radius, spacing, typography } = useTokens()
  const [text, setText] = useState(toArabicNum(value))
  useEffect(() => setText(toArabicNum(value)), [value])

  // Read as it is typed, so a button pressed with the keyboard still up
  // acts on the number on screen.
  const type = (raw: string) => {
    const digits = raw.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '')
    setText(toArabicNum(digits))
    const n = Number(digits)
    if (n >= 1) onChange(n)
    if (n > max) setText(toArabicNum(max))
  }

  return (
    <View style={[s.row, { gap: spacing.sm }]}>
      <Text style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}>{label}</Text>
      <Step sign="−" onPress={() => onChange(value - 1)} disabled={value <= 1} />
      <TextInput
        value={text}
        onChangeText={type}
        onBlur={() => setText(toArabicNum(value))}
        keyboardType="number-pad"
        maxLength={3}
        selectTextOnFocus
        accessibilityLabel={label}
        style={[s.field, {
          color: colors.textPrimary, borderColor: colors.borderControl, borderRadius: radius.sm,
          fontSize: typography.bodyLarge, padding: spacing.sm,
        }]}
      />
      <Step sign="+" onPress={() => onChange(value + 1)} disabled={value >= max} />
    </View>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  title: { fontWeight: '800', textAlign: 'start' },
  start: { textAlign: 'start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1, fontWeight: '700', textAlign: 'start' },
  field: { width: 72, borderWidth: 1, textAlign: 'center', fontWeight: '800' },
  link: { textAlign: 'center', fontWeight: '700' },
  btn: { alignItems: 'center', borderWidth: 1 },
  btnTxt: { fontWeight: '800' },
})
