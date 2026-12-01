import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useReminders, volumeOf, MIN_LEVEL, type ReminderKind, type VolumeKey } from '@/store/reminders'
import { useScrub } from '@/hooks/useScrub'
import { syncReminders, previewReminder, nativeLevels } from '@/reminders'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * «علو الصوت» for one reminder: a slider over the alarm volume it rings at,
 * from a tenth to the loudest.
 * The alarm service sets the alarm volume to it while the sound plays and
 * puts it back after. Changing it re-books the reminders.
 */
export function VolumeRow({ kind, volumeKey, label = 'علو الصوت', bordered = false, withTry = true }: {
  /** The reminder whose sound is tried. */
  kind: ReminderKind
  /** Whose level this is, when not the reminder's own (the dawn adhan). */
  volumeKey?: VolumeKey
  label?: string
  bordered?: boolean
  /** Its own «جرّب»; off where the screen already has one (qiyam). */
  withTry?: boolean
}) {
  const { colors, radius } = useTokens()
  const key = volumeKey ?? kind
  const volume = useReminders((s) => volumeOf(key, s.volume))
  const setVolume = useReminders((s) => s.setVolume)
  const levelsOk = nativeLevels()
  /** The bar runs MIN_LEVEL…1; a finger's 0…1 maps onto that. */
  const toLevel = (f: number) => MIN_LEVEL + f * (1 - MIN_LEVEL)
  const toFraction = (v: number) => (v - MIN_LEVEL) / (1 - MIN_LEVEL)
  // Saved, and the reminders re-booked, once the finger lifts.
  const bar = useScrub((f) => { setVolume(key, Math.round(toLevel(f) * 20) / 20); void syncReminders() })
  const shown = bar.shown != null ? toLevel(bar.shown) : volume
  const pct = Math.max(0, Math.min(100, toFraction(shown) * 100))

  return (
    <View
      style={[
        s.wrap,
        bordered && { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 12 },
      ]}
    >
      <View style={s.head}>
        <Icon name={volume < 0.5 ? 'volumeLow' : 'volumeHigh'} size={bordered ? 15 : 21} color={bordered ? colors.textSecondary : colors.textPrimary} />
        <Text style={[bordered ? s.labelSmall : s.label, s.flex, { color: bordered ? colors.textSecondary : colors.textPrimary }]}>{label}</Text>
        <Text style={[s.value, { color: colors.primary }]}>{toArabicNum(Math.round(shown * 100))}٪</Text>
      </View>
      {/* A slider, dragged from the quietest to the loudest. */}
      <View
        ref={bar.ref}
        {...bar.handlers}
        style={s.barHit}
        accessibilityRole="adjustable"
        accessibilityLabel="علو الصوت"
        accessibilityValue={{ min: 10, max: 100, now: Math.round(shown * 100) }}
      >
        <View style={[s.track, { backgroundColor: alpha(colors.textSecondary, 0.18) }]}>
          <View style={[s.fill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
        </View>
        <View style={[s.knob, { start: `${pct}%`, backgroundColor: colors.primary, borderColor: colors.surfaceSolid }]} />
      </View>
      <View style={s.ends}>
        <Icon name="volumeLow" size={14} color={colors.textSecondary} />
        <Icon name="volumeHigh" size={14} color={colors.textSecondary} />
      </View>
      {/* Heard exactly as it will ring: through the alarm, at this level. */}
      {withTry ? (
        <PressableScale onPress={() => { void previewReminder(kind, key) }} haptic="Light" scaleTo={0.97}>
          <View style={[s.try, { borderColor: colors.borderControl, borderRadius: radius.md }]}>
            <Icon name="play" size={13} color={colors.textPrimary} />
            <Text style={[s.tryTxt, { color: colors.textPrimary }]}>جرّب بالعلو ده</Text>
          </View>
        </PressableScale>
      ) : null}
      <Text style={[s.note, { color: levelsOk ? colors.textSecondary : colors.warning }]}>
        {levelsOk
          ? 'من صوت المنبّه بتاع الموبايل، وبعد ما يخلص بيرجع زي ما كان'
          : 'التحكم في العلو محتاج نسخة ١١ من التطبيق أو أحدث — نزّلها عشان يشتغل'}
      </Text>
    </View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: 10, paddingHorizontal: 16, paddingVertical: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  label: { fontSize: 15.5, fontWeight: '600', textAlign: 'left' },
  labelSmall: { fontSize: 13, fontWeight: '600', textAlign: 'left' },
  value: { fontSize: 15, fontWeight: '800' },
  // A tall touch area round a thin track, so the bar is easy to catch.
  barHit: { height: 32, justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, start: 0, borderRadius: 4 },
  knob: { position: 'absolute', width: 24, height: 24, borderRadius: 12, borderWidth: 3, marginStart: -12, top: 4 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -6 },
  note: { fontSize: 11.5, lineHeight: 17, textAlign: 'left' },
  try: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, paddingVertical: 9 },
  tryTxt: { fontSize: 13, fontWeight: '700' },
})
