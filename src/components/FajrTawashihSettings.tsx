import React, { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useFajrTawashih, TAWASHIH_LEADS } from '@/store/fajrTawashih'
import { deleteTawashih, downloadTawashih, savedTawashih } from '@/services/fajrTawashih'
import { previewTawashih, stopMorningRecitation, syncReminders } from '@/reminders'
import { showAlert } from '@/components/AppAlert'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { SettingsGroup } from '@/components/SettingsGroup'
import { ReminderCard } from '@/components/VolumeMixer'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * «تواشيح الفجر», a card like the other reminders: on/off and its level on
 * top, then how long before Fajr, and the recording. Turning it on downloads
 * the recording at once, so before dawn it plays with no connection; nothing
 * rings until it is on the phone. Android only: it is played by the alarm
 * service.
 */
export function FajrTawashihRow() {
  const { colors, radius } = useTokens()
  const t = useFajrTawashih()
  const [saved, setSaved] = useState(() => savedTawashih() != null)
  const [progress, setProgress] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)

  const download = useCallback(() => {
    setFailed(false)
    setProgress(0)
    downloadTawashih((f) => setProgress(f < 0 ? 0 : f))
      .then(() => {
        setSaved(true)
        void syncReminders()
      })
      .catch(() => setFailed(true))
      .finally(() => setProgress(null))
  }, [])

  // On, and not on the phone yet: fetch it now, while there is a connection.
  useEffect(() => {
    if (t.enabled && !saved && progress == null && !failed) download()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.enabled, saved])

  if (Platform.OS !== 'android') return null

  const remove = () => {
    deleteTawashih()
    setSaved(false)
    // Off too, or the card would fetch it straight back.
    t.setEnabled(false)
    void syncReminders()
  }

  const tryIt = () => {
    if (playing) {
      stopMorningRecitation()
      setPlaying(false)
      return
    }
    if (previewTawashih()) setPlaying(true)
    else showAlert('مش متاح هنا', 'التجربة بتشتغل في النسخة المثبّتة على أندرويد.')
  }

  return (
    <SettingsGroup>
      <ReminderCard vkey="tawashih">
        <View style={s.line}>
          <Icon name="clock" size={16} color={colors.textSecondary} />
          <Text style={[s.lineLabel, { color: colors.textPrimary }]}>قبل الفجر بـ</Text>
          <View style={s.actions}>
            {TAWASHIH_LEADS.map((m) => {
              const on = m === t.minutesBefore
              return (
                <PressableScale
                  key={m}
                  onPress={() => { t.setMinutesBefore(m); void syncReminders() }}
                  haptic="Light"
                  scaleTo={0.92}
                >
                  <View style={[s.chip, { borderRadius: radius.sm, borderColor: on ? colors.primary : colors.borderControl, backgroundColor: on ? alpha(colors.primary, 0.14) : 'transparent' }]}>
                    <Text style={[s.chipTxt, { color: on ? colors.primary : colors.textSecondary }]}>
                      {toArabicNum(m)} د
                    </Text>
                  </View>
                </PressableScale>
              )
            })}
          </View>
        </View>

        {progress != null ? (
          <View style={s.line}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[s.lineLabel, { color: colors.textPrimary }]}>
              بيحمّل التواشيح… {toArabicNum(Math.round(progress * 100))}٪
            </Text>
          </View>
        ) : saved ? (
          <View style={s.line}>
            <Icon name="check" size={16} color={colors.success} />
            <Text style={[s.lineLabel, { color: colors.textPrimary }]}>متحمّلة على الموبايل</Text>
            <View style={s.actions}>
              <SmallBtn icon={playing ? 'x' : 'play'} label={playing ? 'إيقاف' : 'جرّب'} onPress={tryIt} />
              <SmallBtn icon="trash" label="امسح" onPress={remove} />
            </View>
          </View>
        ) : (
          <Pressable onPress={download} style={({ pressed }) => [s.line, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="download" size={16} color={colors.warning} />
            <Text style={[s.lineLabel, { color: colors.textPrimary }]}>
              {failed ? 'التحميل ما كملش — اضغط تاني' : 'حمّل التواشيح'}
            </Text>
            <Text style={[s.lineValue, { color: colors.primary }]}>مرة واحدة بس</Text>
          </Pressable>
        )}

        <Text style={[s.hint, { color: saved ? colors.textSecondary : colors.warning }]}>
          {saved
            ? 'بتشتغل كل يوم قبل الفجر على صوت المنبّه بالعلو اللي فوق، حتى لو الموبايل صامت ومن غير نت. أي زرار في الموبايل يوقفها.'
            : 'محتاجة نت مرة واحدة بس عشان تتحمّل — من غير تحميل مش هتشتغل.'}
        </Text>
      </ReminderCard>
    </SettingsGroup>
  )
}

function SmallBtn({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View style={[s.pill, { borderColor: colors.borderControl }]}>
        <Icon name={icon} size={13} color={colors.textPrimary} />
        <Text style={[s.pillTxt, { color: colors.textPrimary }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  lineLabel: { flex: 1, fontSize: 12.5, fontWeight: '600', textAlign: 'left' },
  lineValue: { fontSize: 12, fontWeight: '700', flexShrink: 1, textAlign: 'left' },
  hint: { fontSize: 11, lineHeight: 16, textAlign: 'left', paddingVertical: 6 },
  actions: { flexDirection: 'row', gap: 6 },
  chip: { borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, minWidth: 40, alignItems: 'center' },
  chipTxt: { fontSize: 11.5, fontWeight: '700', lineHeight: 16 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  pillTxt: { fontSize: 11.5, fontWeight: '700' },
})
