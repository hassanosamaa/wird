import React, { useEffect, useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { Image } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { Step } from '@/components/AyahListenCard'
import { MAX_TIMES } from '@/hooks/useAyahVoice'
import { voiceOf } from '@/services/ayahAudio'
import { useAyahAudio } from '@/store/ayahAudio'
import { VoiceChips } from '@/components/AyahVoiceCard'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  visible: boolean
  surahName: string
  /** The ayah under the reader's eye, offered as a place to start from. */
  hereAyah: number
  /** How many ayat the surah has — the default end of the range. */
  ayahCount: number
  /**
   * The section opened from the memorization map, when there is one: the
   * range starts on it, so the reader does not set it by hand every time.
   */
  section?: { from: number; to: number } | null
  ayahTimes: number
  surahTimes: number
  onStart: (opts: { from: number; to: number; ayahTimes: number; surahTimes: number }) => void
  onClose: () => void
}

/** Asks how the whole surah should be heard: from where, and how many times over. */
export function SurahListenSheet({
  visible, surahName, hereAyah, ayahCount, section, ayahTimes, surahTimes, onStart, onClose,
}: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const voiceName = voiceOf(useAyahAudio((st) => st.voice)).name
  const insets = useSafeAreaInsets()
  const [perAyah, setPerAyah] = useState(1)
  const [rounds, setRounds] = useState(1)
  const last = Math.max(1, ayahCount)
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(last)

  // The section in focus, where the reader came from one; else the whole surah.
  const secFrom = section ? Math.max(1, Math.min(last, section.from)) : 0
  const secTo = section ? Math.max(secFrom, Math.min(last, section.to)) : 0
  useEffect(() => {
    if (!visible) return
    setPerAyah(Math.max(1, ayahTimes))
    setRounds(Math.max(1, surahTimes))
    setFrom(secFrom || 1)
    setTo(secTo || last)
  }, [visible, ayahTimes, surahTimes, last, secFrom, secTo])

  const setFromSafe = (n: number) => {
    const v = Math.max(1, Math.min(last, n))
    setFrom(v)
    if (to < v) setTo(v)
  }
  const setToSafe = (n: number) => {
    const v = Math.max(1, Math.min(last, n))
    setTo(v)
    if (from > v) setFrom(v)
  }
  const whole = from === 1 && to === last

  const clamp = (n: number) => Math.max(1, Math.min(MAX_TIMES, n))

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]} onPress={onClose}>
        <Pressable
          style={[
            s.sheet,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: insets.bottom + 14,
              ...shadows.lg,
            },
          ]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />

          <View style={s.head}>
            <Image
            source={require('../../assets/logo-mark.png')}
            style={[s.headIcon, { borderRadius: radius.md }]}
            accessibilityIgnoresInvertColors
          />
            <View style={s.headText}>
              <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}>
                {section ? 'اسمع المقطع' : 'اسمع السورة كلها'}
              </Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                {surahName} · {voiceName}، آية آية
              </Text>
            </View>
          </View>

          {/* ── Which voice ────────────────────────────────────────────── */}
          <VoiceChips />

          {/* ── Which ayat ─────────────────────────────────────────────── */}
          <View
            style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}
          >
            <View style={s.rowText}>
              <Text style={[s.rowTitle, { color: colors.textPrimary }]}>من آية</Text>
            </View>
            <Step sign="−" onPress={() => setFromSafe(from - 1)} disabled={from <= 1} />
            <NumberField value={from} onChange={setFromSafe} />
            <Step sign="+" onPress={() => setFromSafe(from + 1)} disabled={from >= last} />
          </View>
          <View
            style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}
          >
            <View style={s.rowText}>
              <Text style={[s.rowTitle, { color: colors.textPrimary }]}>لآية</Text>
            </View>
            <Step sign="−" onPress={() => setToSafe(to - 1)} disabled={to <= 1} />
            <NumberField value={to} onChange={setToSafe} />
            <Step sign="+" onPress={() => setToSafe(to + 1)} disabled={to >= last} />
          </View>
          <View style={s.choices}>
            {secFrom ? (
              <Choice
                label={`المقطع ${toArabicNum(secFrom)}–${toArabicNum(secTo)}`}
                active={from === secFrom && to === secTo}
                onPress={() => { setFrom(secFrom); setTo(secTo) }}
              />
            ) : null}
            <Choice label="السورة كلها" active={whole} onPress={() => { setFrom(1); setTo(last) }} />
            {hereAyah > 1 ? (
              <Choice
                label={`من الآية ${toArabicNum(hereAyah)} للآخر`}
                active={from === hereAyah && to === last}
                onPress={() => { setFrom(hereAyah); setTo(last) }}
              />
            ) : null}
          </View>

          {/* ── How many times ───────────────────────────────────────────── */}
          <Row
            title="تكرار كل آية"
            hint="كل آية تتقال كام مرة قبل اللي بعدها"
            value={perAyah}
            onChange={(n) => setPerAyah(clamp(n))}
          />
          <Row
            title={whole ? 'تكرار السورة' : 'تكرار المقطع'}
            hint={whole ? 'لما السورة تخلص تبدأ من أولها كام مرة' : 'لما توصل لآخر آية ترجع لأول المقطع كام مرة'}
            value={rounds}
            onChange={(n) => setRounds(clamp(n))}
          />

          <PressableScale
            onPress={() => onStart({ from, to, ayahTimes: perAyah, surahTimes: rounds })}
            haptic="Medium"
            scaleTo={0.97}
          >
            <View style={[s.start, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Icon name="play" size={16} color={colors.textOnPrimary} />
              <Text style={[s.startText, { color: colors.textOnPrimary }]}>ابدأ الاستماع</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )

  function Row({
    title, hint, value, onChange,
  }: { title: string; hint: string; value: number; onChange: (n: number) => void }) {
    return (
      <View
        style={[s.row, { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.md }]}
      >
        <View style={s.rowText}>
          <Text style={[s.rowTitle, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[s.rowHint, { color: colors.textSecondary }]}>{hint}</Text>
        </View>
        <Step sign="−" onPress={() => onChange(value - 1)} disabled={value <= 1} />
        <Text style={[s.value, { color: colors.textPrimary }]}>{toArabicNum(value)}</Text>
        <Step sign="+" onPress={() => onChange(value + 1)} disabled={value >= MAX_TIMES} />
      </View>
    )
  }

  /** The number itself, typed straight in for a long surah. */
  function NumberField({ value, onChange }: { value: number; onChange: (n: number) => void }) {
    return (
      <TextInput
        defaultValue={toArabicNum(value)}
        key={value}
        keyboardType="number-pad"
        maxLength={3}
        selectTextOnFocus
        onEndEditing={(e) => {
          const raw = e.nativeEvent.text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
          const n = parseInt(raw, 10)
          if (Number.isFinite(n)) onChange(n)
        }}
        style={[
          s.field,
          { color: colors.textPrimary, borderColor: colors.borderControl, borderRadius: radius.sm },
        ]}
      />
    )
  }

  function Choice({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
    return (
      <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97} style={s.flex}>
        <View
          style={[
            s.choice,
            {
              borderRadius: radius.md,
              borderColor: active ? colors.primary : colors.borderControl,
              backgroundColor: active ? alpha(colors.primary, 0.12) : 'transparent',
            },
          ]}
        >
          <Text style={[s.choiceText, { color: active ? colors.primary : colors.textPrimary }]}>
            {label}
          </Text>
        </View>
      </PressableScale>
    )
  }
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { padding: 16, paddingTop: 10, borderWidth, gap: 10 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  headIcon: { width: 40, height: 40 },
  headText: { flex: 1 },
  title: { fontWeight: '800' },
  sub: { fontSize: 11, marginTop: 2 },

  choices: { flexDirection: 'row', gap: 8 },
  choice: { borderWidth: 1, paddingVertical: 11, alignItems: 'center' },
  choiceText: { fontSize: 13, fontWeight: '700' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderWidth,
  },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowHint: { fontSize: 11, marginTop: 2, lineHeight: 15 },
  value: { minWidth: 30, textAlign: 'center', fontSize: 17, fontWeight: '800' },
  field: {
    minWidth: 52,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '800',
  },

  start: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
    marginTop: 4,
  },
  startText: { fontSize: 15, fontWeight: '700' },
})
