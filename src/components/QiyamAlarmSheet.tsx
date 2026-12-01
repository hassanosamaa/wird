import React, { useEffect, useState } from 'react'
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { SoundPicker } from '@/components/SoundPicker'
import { useReminders } from '@/store/reminders'
import { syncReminders, previewReminder } from '@/reminders'
import { VolumeRow } from '@/components/VolumeRow'
import { exactAlarmsAllowed, askForExactAlarms } from '@/notifications'
import { soundFor } from '@/sounds'

interface Props {
  visible: boolean
  onClose: () => void
}

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The hour as it is said, not as the clock stores it. */
function clockLabel(hour: number, minute: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  const part = hour < 4 ? 'ليلًا' : hour < 12 ? 'فجرًا' : hour < 18 ? 'ظهرًا' : 'مساءً'
  return `${toArabicNum(h12)}:${toArabicNum(String(minute).padStart(2, '0'))} ${part}`
}

/** How long until that time comes round again. */
function untilLabel(hour: number, minute: number): string {
  const now = new Date()
  const target = new Date(now)
  target.setHours(hour, minute, 0, 0)
  if (target <= now) target.setDate(target.getDate() + 1)
  const mins = Math.round((target.getTime() - now.getTime()) / 60000)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h === 0) return `بعد ${toArabicNum(m)} دقيقة`
  if (m === 0) return `بعد ${toArabicNum(h)} ساعة`
  return `بعد ${toArabicNum(h)} ساعة و${toArabicNum(m)} دقيقة`
}

/** The hours someone actually sets a qiyam alarm to. */
const QUICK: { hour: number; minute: number }[] = [
  { hour: 2, minute: 0 },
  { hour: 3, minute: 0 },
  { hour: 3, minute: 30 },
  { hour: 4, minute: 0 },
  { hour: 4, minute: 30 },
]

/**
 * The alarm for qiyam al-layl.
 *
 * Separate from the rest of the reminders because it is the only one meant to
 * wake someone, and waking someone is a different promise: the hour has to be
 * one they chose and can act on. The last third of the night is the right
 * answer and it moves with the calendar, but a person who must be at work at
 * seven needs half past three whatever the almanac says — and an alarm set to
 * an hour they cannot rise at is an alarm they will switch off for good.
 */
export function QiyamAlarmSheet({ visible, onClose }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const {
    qiyam, qiyamMode, qiyamHour, qiyamMinute, sound,
    set, setQiyamMode, setQiyamHour, setQiyamMinute,
  } = useReminders()

  const [pickingSound, setPickingSound] = useState(false)
  const [previewing, setPreviewing] = useState(false)

  /**
   * Whether Android will let the alarm ring on the minute.
   *
   * Null while it is being asked, and on anything where the question does not
   * arise — iOS, Android before 12, or a build made before the permission was
   * declared. Only `false` is worth saying out loud.
   */
  const [exact, setExact] = useState<boolean | null>(null)
  useEffect(() => {
    if (!visible) return
    let alive = true
    void exactAlarmsAllowed().then((ok) => { if (alive) setExact(ok) })
    return () => { alive = false }
  }, [visible])

  const allowExact = async () => {
    const granted = await askForExactAlarms()
    setExact(granted)
    // Booked again either way: a schedule made without the permission is a
    // schedule the system is free to move, and now it may not be.
    commit()
  }

  const fixed = qiyamMode === 'fixed'
  const chosen = soundFor('qiyam', sound.qiyam)

  /** Every change re-books with the system; nothing is kept as a wish only. */
  const commit = () => {
    void syncReminders()
  }

  const step = (field: 'hour' | 'minute', by: number) => {
    if (field === 'hour') setQiyamHour(qiyamHour + by)
    else setQiyamMinute(qiyamMinute + by)
    setQiyamMode('fixed')
    commit()
  }

  const hear = async () => {
    setPreviewing(true)
    await previewReminder('qiyam')
    setPreviewing(false)
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
        onPress={onClose}
      >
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
            <View
              style={[
                s.headIcon,
                { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md },
              ]}
            >
              <Icon name="alarm" size={18} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text
                style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
              >
                منبّه قيام الليل
              </Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                {qiyam.enabled
                  ? fixed
                    ? untilLabel(qiyamHour, qiyamMinute)
                    : 'يتبع الثلث الأخير من الليل'
                  : 'المنبّه مُطفأ'}
              </Text>
            </View>
            <Switch
              value={qiyam.enabled}
              onValueChange={(v) => {
                set('qiyam', { enabled: v })
                commit()
              }}
              trackColor={{ false: colors.border, true: alpha(colors.primary, 0.5) }}
              thumbColor={qiyam.enabled ? colors.primary : colors.surface}
            />
          </View>

          <ScrollView
            style={s.body}
            contentContainerStyle={s.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {/* ── Which clock the alarm keeps ───────────────────────────── */}
            <View style={s.modes}>
              <ModeBtn
                label="الثلث الأخير"
                note="يتغيّر مع الليل"
                active={!fixed}
                onPress={() => {
                  setQiyamMode('lastThird')
                  commit()
                }}
              />
              <ModeBtn
                label="وقت أحدّده"
                note="نفس الساعة كل ليلة"
                active={fixed}
                onPress={() => {
                  setQiyamMode('fixed')
                  commit()
                }}
              />
            </View>

            {fixed ? (
              <>
                <View
                  style={[
                    s.clock,
                    { borderColor: colors.border, borderRadius: radius.md },
                  ]}
                >
                  {/* Minutes to the start, hours to the end — the Arabic
                      clock reads right to left like everything else here. */}
                  <Unit
                    value={String(qiyamMinute).padStart(2, '0')}
                    caption="دقيقة"
                    onUp={() => step('minute', 5)}
                    onDown={() => step('minute', -5)}
                  />
                  <Text style={[s.colon, { color: colors.textSecondary }]}>:</Text>
                  <Unit
                    value={String(qiyamHour).padStart(2, '0')}
                    caption="ساعة"
                    onUp={() => step('hour', 1)}
                    onDown={() => step('hour', -1)}
                  />
                </View>

                <Text style={[s.reads, { color: colors.primary }]}>
                  {clockLabel(qiyamHour, qiyamMinute)}
                </Text>

                <View style={s.quick}>
                  {QUICK.map((q) => {
                    const on = q.hour === qiyamHour && q.minute === qiyamMinute
                    return (
                      <PressableScale
                        key={`${q.hour}-${q.minute}`}
                        onPress={() => {
                          setQiyamHour(q.hour)
                          setQiyamMinute(q.minute)
                          commit()
                        }}
                        haptic="Light"
                        scaleTo={0.94}
                      >
                        <View
                          style={[
                            s.quickBtn,
                            {
                              borderColor: on ? colors.primary : colors.border,
                              backgroundColor: on
                                ? alpha(colors.primary, 0.12)
                                : 'transparent',
                              borderRadius: radius.sm,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              s.quickText,
                              { color: on ? colors.primary : colors.textSecondary },
                            ]}
                          >
                            {toArabicNum(q.hour)}:
                            {toArabicNum(String(q.minute).padStart(2, '0'))}
                          </Text>
                        </View>
                      </PressableScale>
                    )
                  })}
                </View>
              </>
            ) : (
              <Text style={[s.note, { color: colors.textSecondary }]}>
                يُحسب من مواقيت مدينتك: ما بين منتصف الليل والفجر، آخر ثلثه.
                يتقدّم ويتأخّر قليلًا كل ليلة.
              </Text>
            )}

            {/* ── What kind of sound this is ────────────────────────────── */}
            <View style={[s.row, { borderColor: colors.border, borderRadius: radius.md }]}>
              <Icon name="alarm" size={15} color={colors.textSecondary} />
              <View style={s.flex}>
                <Text style={[s.rowLabel, { color: colors.textSecondary }]}>
                  يرنّ مرة واحدة، والتسجيل كله لآخره
                </Text>
                <Text style={[s.rowNote, { color: colors.textSecondary }]}>
                  على صوت المنبّه — بيتسمع حتى لو الموبايل صامت
                </Text>
              </View>
            </View>

            {/* ── The sound that does the waking ────────────────────────── */}
            <PressableScale
              onPress={() => setPickingSound(true)}
              haptic="Light"
              scaleTo={0.98}
            >
              <View
                style={[s.row, { borderColor: colors.border, borderRadius: radius.md }]}
              >
                <Icon name="volume" size={15} color={colors.textSecondary} />
                <Text style={[s.rowLabel, { color: colors.textSecondary }]}>الصوت</Text>
                <View style={s.flex} />
                <Text style={[s.rowValue, { color: colors.primary }]}>
                  {chosen.label}
                </Text>
              </View>
            </PressableScale>

            {/* ── How loud: the alarm volume it rings at ─────────────────── */}
            <VolumeRow kind="qiyam" bordered withTry={false} />

            <PressableScale onPress={hear} haptic="Light" scaleTo={0.98} disabled={previewing}>
              <View style={[s.row, { borderColor: colors.border, borderRadius: radius.md }]}>
                <Icon name="play" size={14} color={colors.textSecondary} />
                <Text style={[s.rowLabel, { color: colors.textSecondary }]}>
                  {previewing ? 'بيشتغل…' : 'جرّب الصوت بالعلو ده'}
                </Text>
              </View>
            </PressableScale>

            {/* Only shown where there is something to do about it: on a
                build that declares the permission, on Android 12 and up,
                and only while it is still denied. */}
            {exact === false ? (
              <PressableScale onPress={allowExact} haptic="Light" scaleTo={0.98}>
                <View
                  style={[
                    s.row,
                    {
                      borderColor: colors.warning,
                      borderRadius: radius.md,
                      backgroundColor: alpha(colors.warning, 0.08),
                    },
                  ]}
                >
                  <Icon name="alarm" size={15} color={colors.warning} />
                  <View style={s.flex}>
                    <Text style={[s.rowLabel, { color: colors.warning }]}>
                      اسمح بالمنبّهات الدقيقة
                    </Text>
                    <Text style={[s.rowNote, { color: colors.textSecondary }]}>
                      بدونها قد يتأخّر المنبّه دقائق لتوفير البطارية — اضغط هنا
                    </Text>
                  </View>
                  <View style={s.chevron}>
                    <Icon name="chevron" size={14} color={colors.warning} />
                  </View>
                </View>
              </PressableScale>
            ) : null}

            <Text style={[s.warn, { color: colors.textSecondary }]}>
              يرنّ على صوت المنبّه مرة واحدة، ويُشغّل التسجيل لآخره. يقف أول ما
              تضغط أي زرار أو تلمس الإشعار، ومش بيتكرّر.
            </Text>
          </ScrollView>

          <SoundPicker
            kind="qiyam"
            title="صوت قيام الليل"
            visible={pickingSound}
            onClose={() => setPickingSound(false)}
          />

          <PressableScale onPress={onClose} haptic="Light" scaleTo={0.97}>
            <View style={[s.done, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Icon name="check" size={16} color={colors.textOnPrimary} />
              <Text style={[s.doneText, { color: colors.textOnPrimary }]}>تم</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function ModeBtn({
  label, note, active, onPress,
}: {
  label: string
  note: string
  active: boolean
  onPress: () => void
}) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.97} style={s.flex}>
      <View
        style={[
          s.mode,
          {
            borderColor: active ? colors.primary : colors.border,
            backgroundColor: active ? alpha(colors.primary, 0.1) : 'transparent',
            borderRadius: radius.md,
          },
        ]}
      >
        <Text
          style={[s.modeLabel, { color: active ? colors.primary : colors.textPrimary }]}
        >
          {label}
        </Text>
        <Text style={[s.modeNote, { color: colors.textSecondary }]}>
          {note}
        </Text>
      </View>
    </PressableScale>
  )
}

/** One half of the clock: a number with an arrow above and below it. */
function Unit({
  value, caption, onUp, onDown,
}: {
  value: string
  caption: string
  onUp: () => void
  onDown: () => void
}) {
  const { colors } = useTokens()
  return (
    <View style={s.unit}>
      <Pressable onPress={onUp} hitSlop={10} style={s.arrow}>
        <View style={s.up}>
          <Icon name="chevron" size={16} color={colors.textSecondary} />
        </View>
      </Pressable>
      <Text style={[s.unitValue, { color: colors.textPrimary }]}>
        {toArabicNum(value)}
      </Text>
      <Text style={[s.unitCaption, { color: colors.textSecondary }]}>{caption}</Text>
      <Pressable onPress={onDown} hitSlop={10} style={s.arrow}>
        <Icon name="chevron" size={16} color={colors.textSecondary} />
      </Pressable>
    </View>
  )
}

/** One step of a count, sized to be hit without looking. */
function StepBtn({ sign, onPress }: { sign: string; onPress: () => void }) {
  const { colors, radius } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.9}>
      <View
        style={[
          s.stepBtn,
          { borderColor: colors.borderControl, borderRadius: radius.sm },
        ]}
      >
        <Text style={[s.stepSign, { color: colors.textPrimary }]}>{sign}</Text>
      </View>
    </PressableScale>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', padding: 16, paddingTop: 10, borderWidth, gap: 10 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 11, marginTop: 2, textAlign: 'left' },

  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 10, paddingBottom: 4 },

  modes: { flexDirection: 'row', gap: 8 },
  mode: { borderWidth, paddingVertical: 11, paddingHorizontal: 10, gap: 2 },
  modeLabel: { fontSize: 13, fontWeight: '700', textAlign: 'center', lineHeight: 18 },
  modeNote: { fontSize: 10, textAlign: 'center', lineHeight: 14 },

  clock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth,
    paddingVertical: 10,
  },
  unit: { alignItems: 'center', minWidth: 76 },
  arrow: { paddingVertical: 2, alignItems: 'center' },
  up: { transform: [{ rotate: '180deg' }] },
  unitValue: { fontSize: 36, fontWeight: '800', lineHeight: 44 },
  unitCaption: { fontSize: 10, lineHeight: 14 },
  colon: { fontSize: 28, fontWeight: '800', marginBottom: 10 },

  reads: { fontSize: 13, fontWeight: '700', textAlign: 'center', lineHeight: 18 },

  quick: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  quickBtn: { borderWidth, paddingHorizontal: 10, paddingVertical: 7, minWidth: 52 },
  quickText: { fontSize: 12, fontWeight: '700', textAlign: 'center', lineHeight: 17 },

  note: { fontSize: 11, lineHeight: 19, textAlign: 'left' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth,
    paddingHorizontal: 12,
    minHeight: 46,
    paddingVertical: 12,
  },
  rowLabel: { fontSize: 12, lineHeight: 17, textAlign: 'left' },
  rowNote: { fontSize: 10, lineHeight: 15, marginTop: 2, textAlign: 'left' },
  rowValue: { fontSize: 12, fontWeight: '700', lineHeight: 17, maxWidth: '55%' },

  steps: { flexDirection: 'row', gap: 6 },
  stepBtn: {
    width: 30,
    height: 30,
    borderWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSign: { fontSize: 16, fontWeight: '800', lineHeight: 20 },

  warn: { fontSize: 10, lineHeight: 17, textAlign: 'left' },
  chevron: { transform: [{ rotate: '90deg' }] },

  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 48,
    paddingVertical: 13,
    marginTop: 2,
  },
  doneText: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
})
