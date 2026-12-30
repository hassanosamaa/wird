import React from 'react'
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useReminders, type SoundKey } from '@/store/reminders'
import { useAyahAudio } from '@/store/ayahAudio'
import { voiceOf } from '@/services/ayahAudio'
import { AYAH_TOPICS, type AyahTopic } from '@/data/themedAyahs'
import { syncReminders, nativeLevels, nativeAlarmFiles, ayahHours } from '@/reminders'
import { areRemindersSupported, ensureNotificationPermission } from '@/notifications'
import { SoundPicker } from '@/components/SoundPicker'
import { QiyamAlarmSheet } from '@/components/QiyamAlarmSheet'
import { MorningRecitationRow } from '@/components/MorningRecitationSettings'
import { FajrTawashihRow, MaghribIbtihalatRow } from '@/components/FajrTawashihSettings'
import { MixerIntro, ReminderCard } from '@/components/VolumeMixer'
import { PressableScale } from '@/components/PressableScale'
import { ADHAN_KEYS, adhanFor, DUA_AFTER_ADHAN, isAdhanKey, REMINDER_SOUNDS, soundFor } from '@/sounds'
import { adhanUrl, downloadAdhan, savedAdhan } from '@/services/adhanFiles'
import { askDownload } from '@/downloadConsent'
import { PRAYERS } from '@/prayers'
import { Icon, type IconName } from '@/components/Icons'
import { IconBadge } from '@/components/ui'
import { SettingsGroup, SettingsRow, SettingsSwitch } from '@/components/SettingsGroup'
import { AdhanAlarm } from '../../modules/adhan-alarm'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Every reminder the app can send, each a glass card of its own holding all
 * of it: on/off, loudness, and its voice and other settings.
 */
export function RemindersSection() {
  // False inside Expo Go, where the native side of notifications is absent.
  const remindersUsable = areRemindersSupported()
  const { colors } = useTokens()
  const router = useRouter()
  // Loudness is Android's alone; elsewhere the cards carry no level line.
  const volume = Platform.OS === 'android' && nativeLevels()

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

      <MixerIntro />

      <Text style={[s.section, { color: colors.primary }]}>الأذان</Text>
      <SettingsGroup>
        <ReminderCard vkey="adhan" volume={volume}>
          <SoundLine kind="adhan" label="الأذان" />
          <PrayerVoicesLine />
          <PreAdhanLine />
          {/* A downloaded file, which only the later builds can play. */}
          {nativeAlarmFiles() ? <DuaLine /> : null}
          <IqamaLine />
        </ReminderCard>
      </SettingsGroup>
      <SettingsGroup>
        <ReminderCard vkey="fajr" volume={volume}>
          <SoundLine kind="fajr" label="أذان الفجر" />
        </ReminderCard>
      </SettingsGroup>
      <SettingsGroup>
        <SettingsRow
          icon="clock"
          label="عدّل مواقيت الصلاة"
          desc="قدّم أو أخّر أي أذان بالدقيقة، زي مسجدك"
          onPress={() => router.push('/prayer?edit=1' as never)}
        />
      </SettingsGroup>

      <Text style={[s.section, { color: colors.primary }]}>تنبيهات خفيفة</Text>
      {/* The adhkar and the salawat in one: a switch, and a voice to hear. */}
      <SettingsGroup>
        <ReminderCard vkey="azkar" volume={volume}>
          <SoundLine kind="azkar" label="الأذكار" />
        </ReminderCard>
      </SettingsGroup>
      <AyahCard />
      <SettingsGroup>
        <ReminderCard vkey="qiyam" volume={volume}>
          <QiyamTimeLine />
          <SoundLine kind="qiyam" label="قيام الليل" />
        </ReminderCard>
      </SettingsGroup>

      <Text style={[s.section, { color: colors.primary }]}>غير كده</Text>
      <FajrTawashihRow />
      <MaghribIbtihalatRow />
      <MorningRecitationRow />
      {Platform.OS === 'android' && AdhanAlarm?.showPrayerBar ? <PrayerBarRow /> : null}
    </>
  )
}

/** The next prayer and the time left to it, kept in the notification shade. */
function PrayerBarRow() {
  const on = useReminders((st) => st.prayerBar)
  const setOn = useReminders((st) => st.setPrayerBar)
  return (
    <SettingsGroup>
      <SettingsSwitch
        icon="clock"
        label="الصلاة الجاية في الإشعارات"
        desc="إشعار ثابت فوق بالصلاة الجاية والوقت الباقي عليها"
        value={on}
        onChange={(v) => {
          setOn(v)
          if (v) void ensureNotificationPermission().then(() => syncReminders())
          else void syncReminders()
        }}
      />
    </SettingsGroup>
  )
}

/** «قد قامت الصلاة» after each adhan — 20 min at Fajr, 10 at Maghrib, 15 otherwise: on or off. */
function IqamaLine() {
  const { colors } = useTokens()
  const on = useReminders((st) => st.iqama)
  const setOn = useReminders((st) => st.setIqama)
  return (
    <View style={s.line}>
      <Icon name="mosque" size={16} color={colors.textSecondary} />
      <Text style={[s.lineLabel, { color: colors.textPrimary }]}>الإقامة بعد الأذان (الفجر ٢٠ د · المغرب ١٠ د · الباقي ١٥ د)</Text>
      <Switch
        value={on}
        onValueChange={(v) => { setOn(v); void syncReminders() }}
        trackColor={{ false: colors.separator, true: colors.primary }}
        thumbColor={colors.textOnPrimary}
        ios_backgroundColor={colors.separator}
        accessibilityLabel="الإقامة بعد الأذان (الفجر ٢٠ د · المغرب ١٠ د · الباقي ١٥ د)"
      />
    </View>
  )
}

/** The dua as each adhan ends. Turning it on downloads the recording the first time. */
function DuaLine() {
  const { colors } = useTokens()
  const on = useReminders((st) => st.duaAfterAdhan)
  const setOn = useReminders((st) => st.setDuaAfterAdhan)
  /** How far the download has got, 0 to 1; -1 for one that did not finish; null for none. */
  const [load, setLoad] = React.useState<number | null>(null)
  const busy = load !== null && load >= 0

  const turn = async (want: boolean) => {
    if (busy) return
    if (want && !savedAdhan(DUA_AFTER_ADHAN.id)) {
      if (!(await askDownload({ what: DUA_AFTER_ADHAN.label, url: adhanUrl(DUA_AFTER_ADHAN) }))) return
      setLoad(0)
      try {
        await downloadAdhan(DUA_AFTER_ADHAN.id, setLoad)
      } catch {
        setLoad(-1)
        return
      }
    }
    setLoad(null)
    setOn(want)
    void syncReminders()
  }

  return (
    <View>
      <View style={s.line}>
        <Icon name="heart" size={16} color={colors.textSecondary} />
        <Text style={[s.lineLabel, { color: colors.textPrimary }]}>الدعاء بعد الأذان</Text>
        <Switch
          value={on || busy}
          disabled={busy}
          onValueChange={(v) => void turn(v)}
          trackColor={{ false: colors.separator, true: colors.primary }}
          thumbColor={colors.textOnPrimary}
          ios_backgroundColor={colors.separator}
          accessibilityLabel="الدعاء بعد الأذان"
        />
      </View>
      {load !== null ? (
        <Text style={[s.hint, s.hintIndent, { color: load < 0 ? colors.warning : colors.textSecondary }]}>
          {load < 0 ? 'التحميل ما كملش — جرّب تاني' : `بيتحمّل… ${toArabicNum(Math.round(load * 100))}٪`}
        </Text>
      ) : null}
    </View>
  )
}

/** A voice for each prayer on its own, folded away until asked for. Fajr's is in its own card. */
function PrayerVoicesLine() {
  const sounds = useReminders((st) => st.sound)
  const [open, setOpen] = React.useState(false)
  const own = ADHAN_KEYS.filter((key) => key !== 'adhan' && key !== 'fajr' && sounds[key]).length
  return (
    <>
      <Line
        icon="prayers"
        label="صوت لكل صلاة"
        value={open ? 'اقفل' : own ? 'مختلف' : 'نفس الصوت'}
        onPress={() => setOpen((v) => !v)}
      />
      {open ? (
        <View style={s.nested}>
          {PRAYERS.filter((p) => p.key !== 'Fajr').map((p) => (
            <SoundLine key={p.key} kind={p.key.toLowerCase() as SoundKey} label={'أذان ' + p.label} name={p.label} />
          ))}
        </View>
      ) : null}
    </>
  )
}

/** A small line in a card: icon, name, and what it is set to; a tap opens it. */
function Line({ icon, label, value, onPress }: { icon: IconName; label: string; value: string; onPress: () => void }) {
  const { colors } = useTokens()
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.line, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={16} color={colors.textSecondary} />
      <Text style={[s.lineLabel, { color: colors.textPrimary }]}>{label}</Text>
      <Text style={[s.lineValue, { color: colors.primary }]}>{value}</Text>
      <View style={s.lineChev}>
        <Icon name="chevron" size={13} color={colors.textSecondary} />
      </View>
    </Pressable>
  )
}

/** The voice it rings in, chosen in the sound sheet; `name` for the line where several stand together. */
function SoundLine({ kind, label, name }: { kind: SoundKey; label: string; name?: string }) {
  const sounds = useReminders((st) => st.sound)
  const [open, setOpen] = React.useState(false)
  const several = isAdhanKey(kind) || REMINDER_SOUNDS[kind].length > 1
  const value = isAdhanKey(kind) && kind !== 'adhan' && !sounds[kind]
    ? 'زي الصوت الأساسي'
    : isAdhanKey(kind) ? adhanFor(kind, sounds).label : soundFor(kind, sounds[kind]).label
  return (
    <>
      <Line icon="volume" label={name ?? (several ? 'الصوت' : 'اسمع الصوت')} value={value} onPress={() => setOpen(true)} />
      <SoundPicker kind={kind} title={several ? 'صوت ' + label : label} visible={open} onClose={() => setOpen(false)} />
    </>
  )
}

/** When the qiyam alarm rings: the last third, or an hour of one's own. */
function QiyamTimeLine() {
  const mode = useReminders((st) => st.qiyamMode)
  const hour = useReminders((st) => st.qiyamHour)
  const minute = useReminders((st) => st.qiyamMinute)
  const [open, setOpen] = React.useState(false)
  const reads = mode === 'fixed'
    ? toArabicNum(hour) + ':' + toArabicNum(minute).padStart(2, '٠')
    : 'الثلث الأخير'
  return (
    <>
      <Line icon="alarm" label="وقت المنبّه" value={reads} onPress={() => setOpen(true)} />
      <QiyamAlarmSheet visible={open} onClose={() => setOpen(false)} />
    </>
  )
}

/** How long before the adhan the warning goes out. */
function PreAdhanLine() {
  const { colors, radius } = useTokens()
  const minutes = useReminders((st) => st.preAdhanMinutes)
  const setMinutes = useReminders((st) => st.setPreAdhanMinutes)
  const CHOICES = [0, 5, 10, 15, 30]
  return (
    <View style={s.lineCol}>
      <View style={s.line}>
        <Icon name="clock" size={16} color={colors.textSecondary} />
        <Text style={[s.lineLabel, { color: colors.textPrimary }]}>تنبيه قبل الأذان بـ (دقايق)</Text>
      </View>
      <View style={s.chipsSmall}>
        {CHOICES.map((n) => {
          const on = minutes === n
          return (
            <PressableScale key={n} onPress={() => { setMinutes(n); void syncReminders() }} haptic="Light" scaleTo={0.92}>
              <View style={[s.chipSmall, { borderRadius: radius.sm, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? alpha(colors.primary, 0.14) : 'transparent' }]}>
                <Text style={[s.chipSmallTxt, { color: on ? colors.primary : colors.textSecondary }]}>
                  {n === 0 ? 'بدون' : toArabicNum(n)}
                </Text>
              </View>
            </PressableScale>
          )
        })}
      </View>
    </View>
  )
}

/**
 * «آيات في يومك»: verses by topic, one to five times a day. From the
 * alarm service they come recited in the mushaf's chosen voice, at their
 * own level; otherwise as a plain notification with the verse to read.
 */
function AyahCard() {
  const { colors } = useTokens()
  const android = Platform.OS === 'android'
  const perDay = useReminders((st) => st.ayahPerDay ?? 1)
  const hour = useReminders((st) => st.ayahHour)
  const setPerDay = useReminders((st) => st.setAyahPerDay)
  const setHour = useReminders((st) => st.setAyahHour)
  const voice = useAyahAudio((st) => st.voice)

  const step = (d: number) => {
    setPerDay(perDay + d)
    void syncReminders()
  }
  const hours = ayahHours(perDay, hour)

  return (
    <SettingsGroup>
      <ReminderCard
        vkey="ayah"
        volume={android}
        note={android && !nativeAlarmFiles() ? 'علو الصوت ده هيشتغل من نسخة ١٦' : undefined}
      >
        <View style={s.line}>
          <Icon name="repeat" size={16} color={colors.textSecondary} />
          <Text style={[s.lineLabel, { color: colors.textPrimary }]}>عدد المرات</Text>
          <Text style={[s.lineValue, { color: colors.primary }]}>{toArabicNum(perDay)} في اليوم</Text>
          <View style={s.steps}>
            <PerDayStep sign="−" disabled={perDay <= 1} onPress={() => step(-1)} />
            <PerDayStep sign="+" disabled={perDay >= 5} onPress={() => step(1)} />
          </View>
        </View>

        {perDay === 1 ? (
          <SmallChips
            icon="clock"
            label="الساعة"
            items={[5, 6, 7, 8, 9, 10].map((h) => ({ key: String(h), label: hourLabel(h) }))}
            isOn={(k) => Number(k) === hour}
            onPick={(k) => { setHour(Number(k)); void syncReminders() }}
          />
        ) : (
          <View style={s.line}>
            <Icon name="clock" size={16} color={colors.textSecondary} />
            <Text style={[s.lineLabel, { color: colors.textPrimary }]}>المواعيد</Text>
            <Text style={[s.lineValue, { color: colors.primary }]}>{hours.map(hourLabel).join(' · ')}</Text>
          </View>
        )}

        <TopicsLine />

        {android ? (
          <View style={s.lineCol}>
            <View style={s.line}>
              <Icon name="headphones" size={16} color={colors.textSecondary} />
              <Text style={[s.lineLabel, { color: colors.textPrimary }]}>بصوت</Text>
              <Text style={[s.lineValue, { color: colors.primary }]}>{voiceOf(voice).name}</Text>
            </View>
            <Text style={[s.hint, s.hintIndent, { color: colors.textSecondary }]}>من القارئ اللي اخترته في المصحف</Text>
          </View>
        ) : null}
      </ReminderCard>
    </SettingsGroup>
  )
}

/** «٩ ص», «٦ م». */
function hourLabel(h: number): string {
  return `${toArabicNum(h % 12 === 0 ? 12 : h % 12)} ${h < 12 ? 'ص' : 'م'}`
}

/** Which topics the verses come from: several at once, never none. */
function TopicsLine() {
  const topics = useReminders((st) => st.ayahTopics)
  const toggle = useReminders((st) => st.toggleAyahTopic)
  return (
    <SmallChips
      icon="heart"
      label="المواضيع"
      items={AYAH_TOPICS.map((t) => ({ key: t.id, label: t.label }))}
      isOn={(k) => topics.includes(k as AyahTopic)}
      onPick={(k) => { toggle(k as AyahTopic); void syncReminders() }}
    />
  )
}

/** A small line's label with its chips under it, like the warning before the adhan. */
function SmallChips({ icon, label, items, isOn, onPick }: {
  icon: IconName
  label: string
  items: { key: string; label: string }[]
  isOn: (key: string) => boolean
  onPick: (key: string) => void
}) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.lineCol}>
      <View style={s.line}>
        <Icon name={icon} size={16} color={colors.textSecondary} />
        <Text style={[s.lineLabel, { color: colors.textPrimary }]}>{label}</Text>
      </View>
      <View style={s.chipsSmall}>
        {items.map((it) => {
          const on = isOn(it.key)
          return (
            <PressableScale key={it.key} onPress={() => onPick(it.key)} haptic="Light" scaleTo={0.92}>
              <View style={[s.chipSmall, { borderRadius: radius.sm, borderColor: on ? colors.primary : colors.borderControl, backgroundColor: on ? alpha(colors.primary, 0.14) : 'transparent' }]}>
                <Text style={[s.chipSmallTxt, { color: on ? colors.primary : colors.textSecondary }]}>{it.label}</Text>
              </View>
            </PressableScale>
          )
        })}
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
  section: { fontSize: 13.5, fontWeight: '800', textAlign: 'left', marginTop: 18, marginBottom: -4 },
  hint: { fontSize: 11, lineHeight: 16, textAlign: 'left', paddingVertical: 6 },
  nested: { paddingStart: 24 },
  hintIndent: { paddingStart: 24, paddingTop: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9 },
  lineCol: { paddingBottom: 6 },
  lineLabel: { flex: 1, fontSize: 12.5, fontWeight: '600', textAlign: 'left' },
  lineValue: { fontSize: 12, fontWeight: '700', flexShrink: 1, textAlign: 'left' },
  lineChev: { transform: [{ rotate: '90deg' }] },
  steps: { flexDirection: 'row', gap: 6 },
  chipsSmall: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingStart: 24 },
  chipSmall: { borderWidth: 1, paddingHorizontal: 9, paddingVertical: 4, minWidth: 36, alignItems: 'center' },
  chipSmallTxt: { fontSize: 11.5, fontWeight: '700', lineHeight: 16 },
  sectionSub: { fontSize: 12.5, marginTop: 4, textAlign: 'left' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 12 },
  headTile: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  headTitle: { fontSize: 14.5, fontWeight: '800', textAlign: 'left' },
  headDesc: { fontSize: 11, lineHeight: 16, marginTop: 1, textAlign: 'left' },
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
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  perDaySign: { fontSize: 16, fontWeight: '700', lineHeight: 20 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
})
