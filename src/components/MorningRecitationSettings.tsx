import React, { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, FlatList, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SURAH_NAMES } from '@/api'
import { askDownload } from '@/downloadConsent'
import { useMorningRecitation } from '@/store/morningRecitation'
import {
  BANNA_STYLES, bannaUrl, deleteRecitation, downloadRecitation, savedKey, savedKeys, savedRecitation,
} from '@/services/morningRecitation'
import { nativeAlarmFiles, previewMorningRecitation, stopMorningRecitation, syncReminders } from '@/reminders'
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

/** «٦:٣٠ صباحًا». */
function clockLabel(hour: number, minute: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  const part = hour < 12 ? 'صباحًا' : 'مساءً'
  return `${toArabicNum(h12)}:${toArabicNum(String(minute).padStart(2, '0'))} ${part}`
}

/** Mornings people actually keep. */
const QUICK: { hour: number; minute: number }[] = [
  { hour: 5, minute: 0 },
  { hour: 5, minute: 30 },
  { hour: 6, minute: 0 },
  { hour: 6, minute: 30 },
  { hour: 7, minute: 0 },
  { hour: 8, minute: 0 },
]

/** The surahs suggested first, before the full list. */
const SUGGESTED = [67, 36, 56, 55, 18, 1]

/**
 * «ورد الصبح بصوت البنا», one glass card like the other reminders: on/off
 * and its level on top, then the hour, مرتل or مجوّد, the surah, and the
 * download it all depends on — nothing rings until the surah is saved.
 */
export function MorningRecitationRow() {
  const { colors } = useTokens()
  const m = useMorningRecitation()
  const [pickingSurah, setPickingSurah] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const cancelRef = useRef<(() => void) | null>(null)
  // Re-read from disk after every download or delete.
  const [diskTick, setDiskTick] = useState(0)

  const saved = useMemo(
    () => savedRecitation(m.style, m.surah) != null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [m.style, m.surah, diskTick],
  )
  const surahName = SURAH_NAMES[m.surah] ?? ''
  const native = Platform.OS === 'android'
  const onAlarm = native && nativeAlarmFiles()

  useEffect(() => () => cancelRef.current?.(), [])

  const resync = () => void syncReminders()

  const download = async () => {
    if (progress != null) return
    const ok = await askDownload({ what: `سورة ${surahName} بصوت البنا`, url: bannaUrl(m.style, m.surah) })
    if (!ok) return
    setProgress(0)
    const job = downloadRecitation(m.style, m.surah, (f) => setProgress(f < 0 ? 0 : f))
    cancelRef.current = job.cancel
    job.promise
      .then(() => {
        setDiskTick((t) => t + 1)
        resync()
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : ''
        if (!/abort/i.test(msg)) showAlert('تعذّر التحميل', 'اتأكد إن النت شغّال وجرّب تاني.')
      })
      .finally(() => {
        cancelRef.current = null
        setProgress(null)
      })
  }

  const remove = () => {
    deleteRecitation(m.style, m.surah)
    setDiskTick((t) => t + 1)
    resync()
  }

  const tryIt = () => {
    if (playing) {
      stopMorningRecitation()
      setPlaying(false)
      return
    }
    if (previewMorningRecitation()) setPlaying(true)
    else showAlert('مش متاح هنا', 'التجربة بتشتغل في النسخة المثبّتة على أندرويد.')
  }

  const hint = saved
    ? onAlarm
      ? 'بتشتغل كل يوم على صوت المنبّه بالعلو اللي فوق، حتى لو الموبايل صامت. أي زرار في الموبايل يوقفها.'
      : 'بتشتغل كل يوم على صوت الوسائط وواطية، ولو صوت الوسائط مقفول خالص بتعلّيه شوية لحد ما تخلص. أي زرار في الموبايل يوقفها.'
    : 'لازم تحمّل السورة الأول — من غير تحميل مش هتشتغل الصبح.'

  return (
    <>
      <SettingsGroup>
        <ReminderCard
          vkey="morning"
          volume={native}
          note={native && !onAlarm ? 'علو الصوت ده هيشتغل من نسخة ١٦' : undefined}
        >
          <TimeLine
            hour={m.hour}
            minute={m.minute}
            onChange={(h, min) => { m.setTime(h, min); resync() }}
          />
          <ChipsLine
            icon="headphones"
            label="التلاوة"
            items={BANNA_STYLES.map((x) => ({ key: x.id, label: x.label }))}
            active={m.style}
            onPick={(k) => { m.setStyle(k as 'r1' | 'r2'); resync() }}
          />
          <Pressable onPress={() => setPickingSurah(true)} style={({ pressed }) => [s.line, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="mushaf" size={16} color={colors.textSecondary} />
            <Text style={[s.lineLabel, { color: colors.textPrimary }]}>السورة</Text>
            <Text style={[s.lineValue, { color: colors.primary }]}>سورة {surahName}</Text>
            <View style={s.lineChev}>
              <Icon name="chevron" size={13} color={colors.textSecondary} />
            </View>
          </Pressable>

          {progress != null ? (
            <View style={s.line}>
              <Icon name="download" size={16} color={colors.textSecondary} />
              <Text style={[s.lineLabel, { color: colors.textPrimary }]}>
                بيحمّل… {toArabicNum(Math.round(progress * 100))}٪
              </Text>
              <PressableScale onPress={() => cancelRef.current?.()} haptic="Light" scaleTo={0.9}>
                <View style={[s.pill, { borderColor: colors.borderControl }]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[s.pillTxt, { color: colors.textSecondary }]}>إلغاء</Text>
                </View>
              </PressableScale>
            </View>
          ) : saved ? (
            <View style={s.line}>
              <Icon name="check" size={16} color={colors.success} />
              <Text style={[s.lineLabel, { color: colors.textPrimary }]}>متحمّلة على الموبايل</Text>
              <View style={s.actions}>
                {native ? (
                  <SmallBtn icon={playing ? 'x' : 'play'} label={playing ? 'إيقاف' : 'جرّب'} onPress={tryIt} />
                ) : null}
                <SmallBtn icon="trash" label="امسح" onPress={remove} />
              </View>
            </View>
          ) : (
            <Pressable onPress={download} style={({ pressed }) => [s.line, { opacity: pressed ? 0.6 : 1 }]}>
              <Icon name="download" size={16} color={colors.warning} />
              <Text style={[s.lineLabel, { color: colors.textPrimary }]}>حمّل سورة {surahName}</Text>
              <Text style={[s.lineValue, { color: colors.primary }]}>مرة واحدة بس</Text>
            </Pressable>
          )}

          <Text style={[s.hint, { color: saved ? colors.textSecondary : colors.warning }]}>{hint}</Text>
        </ReminderCard>
      </SettingsGroup>

      <SurahPicker
        visible={pickingSurah}
        style={m.style}
        current={m.surah}
        diskTick={diskTick}
        onPick={(n) => { m.setSurah(n); setPickingSurah(false); resync() }}
        onClose={() => setPickingSurah(false)}
      />
    </>
  )
}

/** The hour: − / time / + a five-minute step, and the usual mornings as chips. */
function TimeLine({ hour, minute, onChange }: {
  hour: number
  minute: number
  onChange: (hour: number, minute: number) => void
}) {
  const { colors, radius } = useTokens()
  const shift = (by: number) => {
    const total = (hour * 60 + minute + by + 1440) % 1440
    onChange(Math.floor(total / 60), total % 60)
  }
  return (
    <View style={s.lineCol}>
      <View style={s.line}>
        <Icon name="clock" size={16} color={colors.textSecondary} />
        <Text style={[s.lineLabel, { color: colors.textPrimary }]}>الساعة</Text>
        <View style={s.stepper}>
          <Step sign="−" onPress={() => shift(-5)} />
          <Text style={[s.time, { color: colors.primary }]}>{clockLabel(hour, minute)}</Text>
          <Step sign="+" onPress={() => shift(5)} />
        </View>
      </View>
      <View style={s.chips}>
        {QUICK.map((q) => {
          const on = q.hour === hour && q.minute === minute
          return (
            <PressableScale key={`${q.hour}-${q.minute}`} onPress={() => onChange(q.hour, q.minute)} haptic="Light" scaleTo={0.92}>
              <View style={[s.chip, { borderRadius: radius.sm, borderColor: on ? colors.primary : colors.borderControl, backgroundColor: on ? alpha(colors.primary, 0.14) : 'transparent' }]}>
                <Text style={[s.chipTxt, { color: on ? colors.primary : colors.textSecondary }]}>
                  {toArabicNum(q.hour)}:{toArabicNum(String(q.minute).padStart(2, '0'))}
                </Text>
              </View>
            </PressableScale>
          )
        })}
      </View>
    </View>
  )
}

function ChipsLine({ icon, label, items, active, onPick }: {
  icon: IconName
  label: string
  items: { key: string; label: string }[]
  active: string
  onPick: (key: string) => void
}) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.line}>
      <Icon name={icon} size={16} color={colors.textSecondary} />
      <Text style={[s.lineLabel, { color: colors.textPrimary }]}>{label}</Text>
      <View style={s.actions}>
        {items.map((it) => {
          const on = it.key === active
          return (
            <PressableScale key={it.key} onPress={() => onPick(it.key)} haptic="Light" scaleTo={0.92}>
              <View style={[s.chip, s.chipWide, { borderRadius: radius.sm, borderColor: on ? colors.primary : colors.borderControl, backgroundColor: on ? alpha(colors.primary, 0.14) : 'transparent' }]}>
                <Text style={[s.chipTxt, { color: on ? colors.primary : colors.textSecondary }]}>{it.label}</Text>
              </View>
            </PressableScale>
          )
        })}
      </View>
    </View>
  )
}

function Step({ sign, onPress }: { sign: string; onPress: () => void }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88}>
      <View style={[s.step, { backgroundColor: colors.surface2, borderColor: colors.border }]}>
        <Text style={[s.stepTxt, { color: colors.textPrimary }]}>{sign}</Text>
      </View>
    </PressableScale>
  )
}

function SmallBtn({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View style={[s.pill, { borderColor: colors.border }]}>
        <Icon name={icon} size={13} color={colors.textPrimary} />
        <Text style={[s.pillTxt, { color: colors.textPrimary }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

/** All 114, the usual morning surahs first; a tick on the ones already saved. */
function SurahPicker({ visible, style, current, diskTick, onPick, onClose }: {
  visible: boolean
  style: 'r1' | 'r2'
  current: number
  diskTick: number
  onPick: (surah: number) => void
  onClose: () => void
}) {
  const { colors } = useTokens()
  const insets = useSafeAreaInsets()
  const have = useMemo(
    () => (visible ? savedKeys() : new Set<string>()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, diskTick],
  )
  const order = useMemo(() => {
    const rest = Array.from({ length: 114 }, (_, i) => i + 1).filter((n) => !SUGGESTED.includes(n))
    return [...SUGGESTED, ...rest]
  }, [])

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[s.overlay, { backgroundColor: colors.overlay }]} onPress={onClose}>
        <Pressable
          style={[s.sheet, { backgroundColor: colors.surfaceSolid, paddingBottom: 12 + insets.bottom }]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />
          <Text style={[s.sheetTitle, { color: colors.textPrimary }]}>اختار السورة</Text>
          <FlatList
            data={order}
            keyExtractor={(n) => String(n)}
            renderItem={({ item: n, index }) => {
              const on = n === current
              const isSaved = have.has(savedKey(style, n))
              return (
                <>
                  {index === SUGGESTED.length ? (
                    <Text style={[s.sectionHint, { color: colors.textSecondary }]}>كل السور</Text>
                  ) : null}
                  <PressableScale onPress={() => onPick(n)} haptic="Light" scaleTo={0.98}>
                    <View style={[s.surahRow, on && { backgroundColor: alpha(colors.primary, 0.1) }]}>
                      <Text style={[s.surahNum, { color: colors.textSecondary }]}>{toArabicNum(n)}</Text>
                      <Text style={[s.surahName, { color: on ? colors.primary : colors.textPrimary }]}>
                        سورة {SURAH_NAMES[n]}
                      </Text>
                      {isSaved ? <Icon name="check" size={15} color={colors.success} /> : null}
                    </View>
                  </PressableScale>
                </>
              )
            }}
            ListHeaderComponent={
              <Text style={[s.sectionHint, { color: colors.textSecondary }]}>مقترحة للصبح</Text>
            }
            style={s.list}
          />
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  lineCol: { paddingBottom: 6 },
  lineLabel: { flex: 1, fontSize: 12.5, fontWeight: '600', textAlign: 'left' },
  lineValue: { fontSize: 12, fontWeight: '700', flexShrink: 1, textAlign: 'left' },
  lineChev: { transform: [{ rotate: '90deg' }] },
  hint: { fontSize: 11, lineHeight: 16, textAlign: 'left', paddingVertical: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  time: { fontSize: 12.5, fontWeight: '800', minWidth: 78, textAlign: 'center' },
  step: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  stepTxt: { fontSize: 16, fontWeight: '700', lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingStart: 24 },
  chip: { borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4, minWidth: 36, alignItems: 'center' },
  chipWide: { paddingHorizontal: 14 },
  chipTxt: { fontSize: 11.5, fontWeight: '700', lineHeight: 16 },
  actions: { flexDirection: 'row', gap: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  pillTxt: { fontSize: 11.5, fontWeight: '700' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 10, maxHeight: '80%' },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  sheetTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  list: { paddingHorizontal: 12 },
  sectionHint: { fontSize: 12, fontWeight: '700', textAlign: 'left', paddingHorizontal: 8, marginTop: 10, marginBottom: 4 },
  surahRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, paddingVertical: 12, borderRadius: 12 },
  surahNum: { width: 28, fontSize: 12.5, fontWeight: '700', textAlign: 'center' },
  surahName: { flex: 1, fontSize: 16, fontWeight: '600', textAlign: 'left' },
})
