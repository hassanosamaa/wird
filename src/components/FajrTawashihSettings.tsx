import React, { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { RECITAL_STORES, type RecitalKind } from '@/store/fajrTawashih'
import { askDownload } from '@/downloadConsent'
import { deleteRecital, downloadRecital, recitalUrl, savedRecital } from '@/services/fajrTawashih'
import { previewRecital, stopMorningRecitation, syncReminders } from '@/reminders'
import { showAlert } from '@/components/AppAlert'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { SettingsGroup } from '@/components/SettingsGroup'
import { ReminderCard } from '@/components/VolumeMixer'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** What each card says: the prayer it leads into, and what the recording is called. */
const WORDS: Record<RecitalKind, { prayer: string; noun: string; vkey: 'tawashih' | 'ibtihalat' }> = {
  fajr: { prayer: 'الفجر', noun: 'التواشيح', vkey: 'tawashih' },
  maghrib: { prayer: 'المغرب', noun: 'الابتهالات', vkey: 'ibtihalat' },
}

export const FajrTawashihRow = () => <RecitalRow kind="fajr" />
export const MaghribIbtihalatRow = () => <RecitalRow kind="maghrib" />

/**
 * «تواشيح الفجر» or «ابتهالات قبل المغرب», a card like the other reminders:
 * on/off and its level on top, when it plays (its own length before the
 * prayer, ending with the adhan), and the recording. Turning it on asks to
 * download the recording, so it plays with no connection; nothing rings until
 * it is on the phone. Android only: it is played by the alarm service.
 */
function RecitalRow({ kind }: { kind: RecitalKind }) {
  const { colors } = useTokens()
  const t = RECITAL_STORES[kind]()
  const w = WORDS[kind]
  const [saved, setSaved] = useState(() => savedRecital(kind) != null)
  const [progress, setProgress] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)

  const download = useCallback(async (): Promise<boolean> => {
    const ok = await askDownload({
      what: WORDS[kind].noun,
      url: recitalUrl(kind),
      note: 'من غير تحميلها مش هتشتغل في وقتها.',
    })
    if (!ok) return false
    setFailed(false)
    setProgress(0)
    downloadRecital(kind, (f) => setProgress(f < 0 ? 0 : f))
      .then(() => {
        setSaved(true)
        void syncReminders()
      })
      .catch(() => setFailed(true))
      .finally(() => setProgress(null))
    return true
  }, [kind])

  // On, and not on the phone yet: asked for now, while there is a connection.
  // Said no to, it goes back off: without the file it would never sound.
  useEffect(() => {
    if (t.enabled && !saved && progress == null && !failed) {
      void download().then((ok) => { if (!ok) t.setEnabled(false) })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.enabled, saved])

  if (Platform.OS !== 'android') return null

  const remove = () => {
    deleteRecital(kind)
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
    if (previewRecital(kind)) setPlaying(true)
    else showAlert('مش متاح هنا', 'التجربة بتشتغل في النسخة المثبّتة على أندرويد.')
  }

  return (
    <SettingsGroup>
      <ReminderCard vkey={w.vkey}>
        <View style={s.line}>
          <Icon name="clock" size={16} color={colors.textSecondary} />
          <Text style={[s.lineLabel, { color: colors.textPrimary }]}>
            {t.seconds
              ? `بتبدأ قبل ${w.prayer} بـ${clock(t.seconds)} وتخلص مع الأذان`
              : `بتبدأ قبل ${w.prayer} بطولها بالظبط وتخلص مع الأذان`}
          </Text>
        </View>

        {progress != null ? (
          <View style={s.line}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={[s.lineLabel, { color: colors.textPrimary }]}>
              بيحمّل {w.noun}… {toArabicNum(Math.round(progress * 100))}٪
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
          <Pressable onPress={() => void download()} style={({ pressed }) => [s.line, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="download" size={16} color={colors.warning} />
            <Text style={[s.lineLabel, { color: colors.textPrimary }]}>
              {failed ? 'التحميل ما كملش — اضغط تاني' : `حمّل ${w.noun}`}
            </Text>
            <Text style={[s.lineValue, { color: colors.primary }]}>مرة واحدة بس</Text>
          </Pressable>
        )}

        <Text style={[s.hint, { color: saved ? colors.textSecondary : colors.warning }]}>
          {saved
            ? `بتشتغل كل يوم قبل ${w.prayer} على صوت المنبّه بالعلو اللي فوق، حتى لو الموبايل صامت ومن غير نت. أي زرار في الموبايل يوقفها.`
            : 'محتاجة نت مرة واحدة بس عشان تتحمّل — من غير تحميل مش هتشتغل.'}
        </Text>
      </ReminderCard>
    </SettingsGroup>
  )
}

/** A length as the reader reads it: «٢٣:٠٥ د». */
function clock(seconds: number): string {
  return `${toArabicNum(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`)} د`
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
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  pillTxt: { fontSize: 11.5, fontWeight: '700' },
})
