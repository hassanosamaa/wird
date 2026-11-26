import React from 'react'
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native'
import { Image } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { MAX_TIMES, type VoiceSession } from '@/hooks/useAyahVoice'
import { voiceOf } from '@/services/ayahAudio'
import { useAyahAudio } from '@/store/ayahAudio'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

interface Props {
  session: VoiceSession
  surahName: string
  ayahCount: number
  onToggle: () => void
  onSkip: (by: 1 | -1) => void
  onAyahTimes: (n: number) => void
  onRangeTimes: (n: number) => void
  onClose: () => void
}

/**
 * The card that stays on the mushaf while Al-Husary is reciting.
 *
 * It shows which ayah is being heard and how many times, and lets the count be
 * changed while it plays — a reader repeating to memorise decides "once more"
 * half way through, not before.
 */
export function AyahListenCard({
  session, surahName, ayahCount, onToggle, onSkip, onAyahTimes, onRangeTimes, onClose,
}: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const voiceName = voiceOf(useAyahAudio((st) => st.voice)).name
  const insets = useSafeAreaInsets()
  const surahMode = session.mode === 'surah'

  const status = session.loading
    ? 'جارٍ التحميل…'
    : session.paused
      ? 'متوقّف مؤقتًا'
      : session.ayahTimes > 1
        ? `السماع ${toArabicNum(session.rep)} من ${toArabicNum(session.ayahTimes)}`
        : voiceName

  return (
    <View
      style={[
        s.card,
        {
          backgroundColor: colors.surfaceSolid,
          borderColor: colors.border,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          paddingBottom: insets.bottom + 12,
          ...shadows.lg,
        },
      ]}
    >
      {/* ── What is playing ─────────────────────────────────────────── */}
      <View style={s.head}>
        <Image
            source={require('../../assets/listen-mark.png')}
            style={[s.headIcon, { borderRadius: radius.md }]}
            accessibilityIgnoresInvertColors
          />
        <View style={s.headText}>
          <Text
            style={[s.title, { color: colors.textPrimary, fontSize: typography.body }]}
            numberOfLines={1}
          >
            {surahName} · الآية {toArabicNum(session.ayah)}
          </Text>
          <Text style={[s.sub, { color: colors.textSecondary }]} numberOfLines={1}>
            {surahMode
              ? `${session.from === 1 && session.to >= ayahCount
                ? 'السورة كلها'
                : `آية ${toArabicNum(session.from)}–${toArabicNum(session.to)}`}${session.rangeTimes > 1
                ? ` · المرة ${toArabicNum(session.round)} من ${toArabicNum(session.rangeTimes)}`
                : ''} · ${status}`
              : status}
          </Text>
        </View>
        <PressableScale onPress={onClose} haptic="Light" scaleTo={0.9} accessibilityLabel="إيقاف الاستماع">
          <View style={[s.closeBtn, { borderColor: colors.borderControl }]}>
            <Icon name="x" size={16} color={colors.textSecondary} />
          </View>
        </PressableScale>
      </View>

      {/* ── Controls ─────────────────────────────────────────────────── */}
      <View style={s.controls}>
        <Round
          icon="prev"
          label="الآية السابقة"
          onPress={() => onSkip(-1)}
          disabled={session.ayah <= 1}
        />
        <PressableScale
          onPress={onToggle}
          haptic="Medium"
          scaleTo={0.92}
          accessibilityLabel={session.paused ? 'تشغيل' : 'إيقاف مؤقت'}
        >
          <View style={[s.play, { backgroundColor: colors.primary }]}>
            {session.loading ? (
              <ActivityIndicator color={colors.textOnPrimary} />
            ) : (
              <Icon name={session.paused ? 'play' : 'pause'} size={24} color={colors.textOnPrimary} />
            )}
          </View>
        </PressableScale>
        <Round
          icon="next"
          label="الآية التالية"
          onPress={() => onSkip(1)}
          disabled={session.ayah >= ayahCount}
        />
      </View>

      {/* ── Counts ───────────────────────────────────────────────────── */}
      <View style={[s.counts, { borderTopColor: colors.separator }]}>
        <Counter label="تكرار الآية" value={session.ayahTimes} onChange={onAyahTimes} />
        {surahMode ? (
          <Counter
            label={session.from === 1 && session.to >= ayahCount ? 'تكرار السورة' : 'تكرار المقطع'}
            value={session.rangeTimes}
            onChange={onRangeTimes}
          />
        ) : null}
      </View>
    </View>
  )
}

/** Previous / next. The skip glyphs are mirrored so "next" points the way Arabic reads. */
function Round({
  icon, label, onPress, disabled,
}: { icon: IconName; label: string; onPress: () => void; disabled: boolean }) {
  const { colors } = useTokens()
  return (
    <PressableScale
      onPress={onPress}
      haptic="Light"
      scaleTo={0.9}
      disabled={disabled}
      accessibilityLabel={label}
    >
      <View style={[s.round, { borderColor: colors.borderControl, opacity: disabled ? 0.35 : 1 }]}>
        <View style={s.mirror}>
          <Icon name={icon} size={18} color={colors.textPrimary} />
        </View>
      </View>
    </PressableScale>
  )
}

function Counter({
  label, value, onChange,
}: { label: string; value: number; onChange: (n: number) => void }) {
  const { colors } = useTokens()
  return (
    <View style={s.counter}>
      <Icon name="repeat" size={15} color={colors.textSecondary} />
      <Text style={[s.counterLabel, { color: colors.textPrimary }]} numberOfLines={1}>
        {label}
      </Text>
      <Step sign="−" onPress={() => onChange(value - 1)} disabled={value <= 1} />
      <Text style={[s.counterValue, { color: colors.textPrimary }]}>{toArabicNum(value)}</Text>
      <Step sign="+" onPress={() => onChange(value + 1)} disabled={value >= MAX_TIMES} />
    </View>
  )
}

export function Step({
  sign, onPress, disabled,
}: { sign: '−' | '+'; onPress: () => void; disabled: boolean }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} disabled={disabled}>
      <View
        style={[
          s.step,
          { backgroundColor: colors.surface, borderColor: colors.borderControl, opacity: disabled ? 0.35 : 1 },
        ]}
      >
        <Text style={[s.stepSign, { color: colors.textPrimary }]}>{sign}</Text>
      </View>
    </PressableScale>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  card: {
    position: 'absolute',
    start: 0,
    end: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 14,
    borderWidth,
    zIndex: 30,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headIcon: { width: 40, height: 40 },
  headText: { flex: 1 },
  title: { fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },

  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    marginTop: 12,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  mirror: { transform: [{ scaleX: -1 }] },
  play: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },

  counts: { marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
  counter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  counterLabel: { flex: 1, fontSize: 14, fontWeight: '700' },
  counterValue: { minWidth: 30, textAlign: 'center', fontSize: 17, fontWeight: '800' },
  step: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  stepSign: { fontSize: 19, fontWeight: '700', lineHeight: 22 },
})
