import React from 'react'
import { Platform, StyleSheet, Switch, Text, View } from 'react-native'
import { useReminders, type ReminderKind } from '@/store/reminders'
import { syncReminders } from '@/reminders'
import { areRemindersSupported } from '@/notifications'
import { SoundPicker } from '@/components/SoundPicker'
import { QiyamAlarmSheet } from '@/components/QiyamAlarmSheet'
import { PressableScale } from '@/components/PressableScale'
import { REMINDER_SOUNDS, soundFor } from '@/sounds'
import { Icon, type IconName } from '@/components/Icons'
import { IconBadge } from '@/components/ui'
import { SettingsGroup, SettingsRow, SettingsSwitch } from '@/components/SettingsGroup'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** Every reminder the app can send, each with its own switch and sound. */
export function RemindersSection() {
  // False inside Expo Go, where the native side of notifications is absent.
  const remindersUsable = areRemindersSupported()

  return (
    <>
      {remindersUsable ? null : (
        <SettingsGroup>
          <SettingsRow
            icon="bell"
            label="تحتاج نسخة مثبَّتة"
            desc="التذكيرات تحتاج نسخة مثبَّتة من التطبيق — لا تعمل داخل Expo Go."
          />
        </SettingsGroup>
      )}

      <ReminderRow
        kind="salawat"
        icon="heart"
        label="الصلاة على النبي ﷺ"
        desc="تذكير متكرّر خلال اليوم"
      />
      <ReminderRow
        kind="azkar"
        icon="beads"
        label="الأذكار"
        desc="لا حول ولا قوّة إلا بالله، الله أكبر، وغيرها"
      />
      <ReminderRow
        kind="adhan"
        icon="mosque"
        label="الأذان"
        desc="عند دخول وقت كل صلاة"
      />
      <ReminderRow
        kind="qiyam"
        icon="moon"
        label="قيام الليل"
        desc="في الثلث الأخير من الليل"
      />
      <AyahOfDayRow />
    </>
  )
}

/**
 * One reminder: on or off, and how often when that means anything.
 * Each reminder is its own block, its settings rows under its switch.
 *
 * Switching any of them rebuilds the whole schedule rather than adding to
 * it — see syncReminders for why.
 */
function ReminderRow({
  kind, icon, label, desc,
}: {
  kind: ReminderKind
  icon: IconName
  label: string
  desc: string
}) {
  const setting = useReminders((st) => st[kind])
  const update = useReminders((st) => st.set)
  const chosen = useReminders((st) => st.sound[kind])
  const [pickingSound, setPickingSound] = React.useState(false)

  const repeats = kind === 'salawat' || kind === 'azkar'
  const sound = soundFor(kind, chosen)
  // Shown even where there is only one recording, so every reminder can be
  // heard before it is turned on.
  const several = REMINDER_SOUNDS[kind].length > 1

  // Android alone: on iOS the system decides, and the app has no say.
  const footer = setting.enabled && Platform.OS === 'android'
    ? kind === 'qiyam'
      ? 'على صوت المنبّه، مرة واحدة — يقف أول ما تضغط أي زرار'
      : 'على صوت المنبّه — بيتسمع حتى لو الموبايل صامت'
    : undefined

  return (
    <>
      <SettingsGroup footer={footer}>
        <SettingsSwitch
          icon={icon}
          label={label}
          desc={desc}
          value={setting.enabled}
          onChange={(v) => {
            update(kind, { enabled: v })
            void syncReminders()
          }}
        />

        {/* Only the adhan is worth warning about ahead of time. */}
        {setting.enabled && kind === 'adhan' ? <PreAdhanRow /> : null}

        {/* Qiyam is the one reminder meant to wake someone, so the hour
            it rings at is its own setting rather than a fixed guess. */}
        {setting.enabled && kind === 'qiyam' ? <QiyamTimeRow /> : null}

        {setting.enabled ? (
          <SettingsRow
            icon="volume"
            label={several ? 'الصوت' : 'استمع للصوت'}
            value={sound.label}
            onPress={() => setPickingSound(true)}
          />
        ) : null}

        {setting.enabled && repeats ? (
          <SettingsRow
            icon="repeat"
            label={`${toArabicNum(setting.perDay)} مرات في اليوم`}
            right={
              <View style={s.perDaySteps}>
                <PerDayStep
                  sign="−"
                  disabled={setting.perDay <= 1}
                  onPress={() => {
                    update(kind, { perDay: setting.perDay - 1 })
                    void syncReminders()
                  }}
                />
                <PerDayStep
                  sign="+"
                  disabled={setting.perDay >= 12}
                  onPress={() => {
                    update(kind, { perDay: setting.perDay + 1 })
                    void syncReminders()
                  }}
                />
              </View>
            }
          />
        ) : null}
      </SettingsGroup>

      <SoundPicker
        kind={kind}
        title={several ? 'صوت ' + label : label}
        visible={pickingSound}
        onClose={() => setPickingSound(false)}
      />
    </>
  )
}

/**
 * آية اليوم، كإشعار.
 *
 * No sound to choose: it goes out on its own channel with the system's own
 * sound, because it is a verse to read and not a call to answer.
 */
function AyahOfDayRow() {
  const enabled = useReminders((st) => st.ayahEnabled)
  const hour = useReminders((st) => st.ayahHour)
  const setEnabled = useReminders((st) => st.setAyahEnabled)
  const setHour = useReminders((st) => st.setAyahHour)

  const HOURS = [5, 6, 7, 8, 9, 10]

  return (
    <SettingsGroup>
      <SettingsSwitch
        icon="book"
        label="آية اليوم"
        desc="آية واحدة كل صباح، وتفتح في المصحف"
        value={enabled}
        onChange={(v) => {
          setEnabled(v)
          void syncReminders()
        }}
      />

      {enabled ? (
        <ChoiceRow
          icon="clock"
          label="تصلك الساعة"
          choices={HOURS}
          active={hour}
          labelOf={(h) => toArabicNum(h)}
          onPick={(h) => { setHour(h); void syncReminders() }}
        />
      ) : null}
    </SettingsGroup>
  )
}

function QiyamTimeRow() {
  const mode = useReminders((st) => st.qiyamMode)
  const hour = useReminders((st) => st.qiyamHour)
  const minute = useReminders((st) => st.qiyamMinute)
  const [open, setOpen] = React.useState(false)

  const reads = mode === 'fixed'
    ? toArabicNum(hour) + ':' + toArabicNum(minute).padStart(2, '٠')
    : 'الثلث الأخير'

  return (
    <>
      <SettingsRow icon="alarm" label="وقت المنبّه" value={reads} onPress={() => setOpen(true)} />
      <QiyamAlarmSheet visible={open} onClose={() => setOpen(false)} />
    </>
  )
}

/** How long before the adhan the warning goes out. */
function PreAdhanRow() {
  const minutes = useReminders((st) => st.preAdhanMinutes)
  const setMinutes = useReminders((st) => st.setPreAdhanMinutes)

  const CHOICES = [0, 5, 10, 15, 30]

  return (
    <ChoiceRow
      icon="clock"
      label="تنبيه قبل الأذان"
      choices={CHOICES}
      active={minutes}
      labelOf={(n) => (n === 0 ? 'بدون' : toArabicNum(n))}
      onPick={(n) => { setMinutes(n); void syncReminders() }}
    />
  )
}

/**
 * A settings row whose value is picked from a few chips, laid out under the
 * label so the row keeps the icon-and-label rhythm of its neighbours.
 */
function ChoiceRow({
  icon, label, choices, active, labelOf, onPick,
}: {
  icon: IconName
  label: string
  choices: number[]
  active: number
  labelOf: (n: number) => string
  onPick: (n: number) => void
}) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.choiceRow}>
      <Icon name={icon} size={21} color={colors.textPrimary} />
      <View style={s.flex}>
        <Text style={[s.choiceLabel, { color: colors.textPrimary }]}>{label}</Text>
        <View style={s.chips}>
          {choices.map((n) => {
            const on = active === n
            return (
              <PressableScale key={n} onPress={() => onPick(n)} haptic="Light" scaleTo={0.92}>
                <View
                  style={[
                    s.chip,
                    {
                      borderRadius: radius.sm,
                      borderColor: on ? colors.primary : colors.border,
                      backgroundColor: on ? alpha(colors.primary, 0.12) : 'transparent',
                    },
                  ]}
                >
                  <Text style={[s.chipText, { color: on ? colors.primary : colors.textSecondary }]}>
                    {labelOf(n)}
                  </Text>
                </View>
              </PressableScale>
            )
          })}
        </View>
      </View>
    </View>
  )
}

function PerDayStep({
  sign, onPress, disabled,
}: {
  sign: string
  onPress: () => void
  disabled: boolean
}) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.88} disabled={disabled}>
      <View
        style={[
          s.perDayBtn,
          {
            backgroundColor: colors.surface2,
            borderColor: colors.border,
            opacity: disabled ? 0.35 : 1,
          },
        ]}
      >
        <Text style={[s.perDaySign, { color: colors.textPrimary }]}>{sign}</Text>
      </View>
    </PressableScale>
  )
}

export function ToggleRow({
  icon, label, desc, value, onChange,
}: {
  icon: React.ComponentProps<typeof IconBadge>['icon']
  label: string
  desc?: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  const { colors, typography } = useTokens()
  return (
    <View style={s.toggleRow}>
      <IconBadge icon={icon} size={38} />
      <View style={s.flex}>
        <Text style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}>
          {label}
        </Text>
        {desc ? (
          <Text style={[s.desc, { color: colors.textSecondary }]}>{desc}</Text>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.separator, true: colors.primary }}
        thumbColor={colors.textOnPrimary}
        ios_backgroundColor={colors.separator}
      />
    </View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  label: { fontWeight: '600', textAlign: 'left' },
  desc: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  // Same metrics as SettingsRow, so the hairlines and icons line up.
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  choiceLabel: { fontSize: 15.5, fontWeight: '600', textAlign: 'left' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 40,
    alignItems: 'center',
  },
  chipText: { fontSize: 12, fontWeight: '700', lineHeight: 17 },
  perDaySteps: { flexDirection: 'row', gap: 8 },
  perDayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  perDaySign: { fontSize: 18, fontWeight: '700', lineHeight: 22 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
})
