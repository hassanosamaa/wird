import React from 'react'
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { useSettings } from '@/store/settings'
import { useQuranStore, type NightShift } from '@/store/quran'
import { ReciterPicker } from '@/components/ReciterPicker'
import { PressableScale } from '@/components/PressableScale'
import { useReminders, type ReminderKind } from '@/store/reminders'
import { syncReminders } from '@/reminders'
import { areRemindersSupported } from '@/notifications'
import { SoundPicker } from '@/components/SoundPicker'
import { OfflineQuranCard } from '@/components/OfflineQuranCard'
import { REMINDER_SOUNDS, soundFor } from '@/sounds'
import { Icon } from '@/components/Icons'
import { useTheme, useTokens } from '@/theme/ThemeProvider'
import { type ThemeMode } from '@/theme/tokens'
import {
  Screen, ScreenHeader, SurfaceCard, SegmentedControl, SectionHeading,
  IconBadge, Stagger, type Segment,
} from '@/components/ui'

function toArabicNum(n: number) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const NIGHT_MODES: Segment<NightShift>[] = [
  { value: 'off', label: 'إيقاف', icon: 'sun' },
  { value: 'auto', label: 'تلقائي', icon: 'clock' },
  { value: 'on', label: 'دائم', icon: 'moon' },
]

const THEME_MODES: Segment<ThemeMode>[] = [
  { value: 'light', label: 'رمال', icon: 'sun' },
  { value: 'dark', label: 'ليل', icon: 'moon' },
  { value: 'sepia', label: 'ورق', icon: 'book' },
  { value: 'system', label: 'النظام', icon: 'settings' },
]

export default function SettingsScreen() {
  const { mode, setMode } = useTheme()
  // False inside Expo Go, where the native side of notifications is absent.
  const remindersUsable = areRemindersSupported()
  const { colors, typography } = useTokens()
  const {
    language, wifiOnlyDownload, autoPlayNext,
    setLanguage, setWifiOnly, setAutoPlayNext,
  } = useSettings()
  const {
    keepAwake, setKeepAwake, nightShift, setNightShift,
    readerBrightness, setReaderBrightness,
  } = useQuranStore()

  return (
    <Screen>
      <ScreenHeader title="الإعدادات" subtitle="المظهر واللغة والتفضيلات" />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
        {/* ── Appearance ─────────────────────────────────────────────── */}
        <SectionHeading title="المظهر" />
        <Stagger index={0}>
          <SurfaceCard style={s.card} padding={16}>
            <View style={s.rowHead}>
              <IconBadge icon="moon" size={38} color={colors.secondary} />
              <View style={s.flex}>
                <Text style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}>
                  سمة التطبيق
                </Text>
                <Text style={[s.desc, { color: colors.textSecondary }]}>
                  «ورقي» يريح العين أثناء القراءة الطويلة
                </Text>
              </View>
            </View>
            <SegmentedControl
              segments={THEME_MODES}
              selected={mode}
              onSelect={setMode}
              style={s.segments}
            />
          </SurfaceCard>
        </Stagger>

        {/* ── Language ───────────────────────────────────────────────── */}
        <SectionHeading title="اللغة" />
        <Stagger index={1}>
          <SurfaceCard style={s.card} padding={16}>
            <View style={s.rowHead}>
              <IconBadge icon="share" size={38} />
              <View style={s.flex}>
                <Text style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}>
                  لغة المحتوى
                </Text>
                <Text style={[s.desc, { color: colors.textSecondary }]}>
                  لغة أسماء القراء والسور القادمة من الخادم
                </Text>
              </View>
            </View>
            <SegmentedControl
              segments={[
                { value: 'ar' as const, label: 'عربي' },
                { value: 'eng' as const, label: 'English' },
              ]}
              selected={language}
              onSelect={setLanguage}
              style={s.segments}
            />
          </SurfaceCard>
        </Stagger>

        {/* ── Downloads & playback ───────────────────────────────────── */}
        <SectionHeading title="راحة القراءة" />
        <SurfaceCard padding={0}>
          <ToggleRow
            icon="sun"
            label="إبقاء الشاشة مضاءة"
            desc="أثناء فتح المصحف فقط"
            value={keepAwake}
            onChange={setKeepAwake}
          />
        </SurfaceCard>

        <SurfaceCard padding={16}>
          <Text style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}>
            تدفئة الألوان ليلًا
          </Text>
          <Text style={[s.desc, { color: colors.textSecondary, marginBottom: 12 }]}>
            في الوضع التلقائي تتدرّج التدفئة بعد المغرب وتزول عند الشروق
          </Text>
          <SegmentedControl
            segments={NIGHT_MODES}
            selected={nightShift}
            onSelect={setNightShift}
          />
        </SurfaceCard>

        <SurfaceCard padding={0}>
          <ToggleRow
            icon="settings"
            label="سطوع مخصص للقراءة"
            desc={
              readerBrightness == null
                ? "يُترك السطوع لإعداد الجهاز"
                : "يُطبَّق عند فتح المصحف ويعود للنظام عند الخروج"
            }
            value={readerBrightness != null}
            onChange={(v) => setReaderBrightness(v ? 0.6 : null)}
          />
        </SurfaceCard>

        {readerBrightness != null ? (
          <SurfaceCard padding={16}>
            <View style={s.toggleRow}>
              <View style={s.flex}>
                <Text style={[s.label, { color: colors.textPrimary, fontSize: typography.body }]}>
                  مستوى السطوع
                </Text>
                <Text style={[s.desc, { color: colors.textSecondary }]}>
                  {Math.round(readerBrightness * 100)}٪
                </Text>
              </View>
              <View style={s.stepBtns}>
                <BrightnessStep
                  label="−"
                  onPress={() => setReaderBrightness(readerBrightness - 0.1)}
                />
                <BrightnessStep
                  label="+"
                  onPress={() => setReaderBrightness(readerBrightness + 0.1)}
                />
              </View>
            </View>
          </SurfaceCard>
        ) : null}

        {/* Which voice the reader uses when an ayah is played from the page. */}
        <SectionHeading title="التذكيرات" />

        {remindersUsable ? null : (
          <SurfaceCard padding={16}>
            <Text style={[s.desc, { color: colors.textSecondary }]}>
              التذكيرات تحتاج نسخة مثبَّتة من التطبيق — لا تعمل داخل Expo Go.
            </Text>
          </SurfaceCard>
        )}

        <SurfaceCard padding={0}>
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
        </SurfaceCard>

        <SectionHeading title="القارئ" />
        <Stagger index={2}>
          <ReciterPicker />
        </Stagger>

        {/* Reading with no connection: the whole book, fetched ahead of time. */}
        <SectionHeading title="القراءة بدون إنترنت" />
        <Stagger index={2}>
          <OfflineQuranCard />
        </Stagger>

        <SectionHeading title="التحميل والتشغيل" />
        <Stagger index={2}>
          <SurfaceCard style={s.card} padding={0}>
            <ToggleRow
              icon="download"
              label="تحميل عبر الواي فاي فقط"
              desc="يمنع استهلاك بيانات الجوال"
              value={wifiOnlyDownload}
              onChange={setWifiOnly}
            />
            <View style={[s.divider, { backgroundColor: colors.separator }]} />
            <ToggleRow
              icon="next"
              label="تشغيل التالي تلقائيًا"
              desc="ينتقل إلى التسجيل التالي بعد الانتهاء"
              value={autoPlayNext}
              onChange={setAutoPlayNext}
            />
          </SurfaceCard>
        </Stagger>

        {/* ── About ──────────────────────────────────────────────────── */}
        <View style={s.about}>
          <Text style={[s.appName, { color: colors.textPrimary }]}>
            وِرد
          </Text>
          <Text style={[s.version, { color: colors.textSecondary }]}>
            الإصدار ١٫٠٫٠ · البيانات من mp3quran.net
          </Text>
        </View>
      </ScrollView>
    </Screen>
  )
}

/** A plus/minus pair, matching the font steppers used in the reader. */
function BrightnessStep({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors, radius } = useTokens()
  return (
    <Pressable
      onPress={onPress}
      style={[
        s.stepBtn,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.md,
        },
      ]}
    >
      <Text style={[s.stepGlyph, { color: colors.textPrimary }]}>{label}</Text>
    </Pressable>
  )
}

/**
 * One reminder: on or off, and how often when that means anything.
 *
 * Switching any of them rebuilds the whole schedule rather than adding to
 * it — see syncReminders for why.
 */
function ReminderRow({
  kind, icon, label, desc,
}: {
  kind: ReminderKind
  icon: React.ComponentProps<typeof IconBadge>['icon']
  label: string
  desc: string
}) {
  const { colors, radius, typography } = useTokens()
  const setting = useReminders((st) => st[kind])
  const update = useReminders((st) => st.set)
  const chosen = useReminders((st) => st.sound[kind])
  const [pickingSound, setPickingSound] = React.useState(false)

  const repeats = kind === 'salawat' || kind === 'azkar'
  const sound = soundFor(kind, chosen)
  // Shown even where there is only one recording. There is nothing to choose
  // between then, but there is still something to listen to, and hiding the
  // row left the salawat and the dhikr as the only two reminders nobody could
  // hear before turning them on.
  const several = REMINDER_SOUNDS[kind].length > 1

  return (
    <View>
      <ToggleRow
        icon={icon}
        label={label}
        desc={desc}
        value={setting.enabled}
        onChange={(v) => {
          update(kind, { enabled: v })
          void syncReminders()
        }}
      />

      {setting.enabled ? (
        <PressableScale
          onPress={() => setPickingSound(true)}
          haptic="Light"
          scaleTo={0.98}
        >
          <View
            style={[
              s.soundRow,
              { borderColor: colors.border, borderRadius: radius.md },
            ]}
          >
            <Icon name="volume" size={15} color={colors.textSecondary} />
            <Text style={[s.desc, { color: colors.textSecondary }]}>
              {several ? 'الصوت' : 'استمع للصوت'}
            </Text>
            <View style={s.flex} />
            <Text style={[s.soundName, { color: colors.primary }]} numberOfLines={1}>
              {sound.label}
            </Text>
          </View>
        </PressableScale>
      ) : null}

      <SoundPicker
        kind={kind}
        title={several ? 'صوت ' + label : label}
        visible={pickingSound}
        onClose={() => setPickingSound(false)}
      />

      {setting.enabled && repeats ? (
        <View style={s.perDayRow}>
          <Text style={[s.desc, { color: colors.textSecondary }]}>
            {toArabicNum(setting.perDay)} مرات في اليوم
          </Text>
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
        </View>
      ) : null}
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
            backgroundColor: colors.surface,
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

function ToggleRow({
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
  content: { paddingBottom: 140 },
  card: { marginHorizontal: 16 },
  flex: { flex: 1 },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  segments: { marginTop: 14 },
  label: { fontWeight: '600', textAlign: 'right' },
  desc: { fontSize: 12, marginTop: 2, textAlign: 'right' },
  stepBtns: { flexDirection: 'row', gap: 8 },
  stepBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  stepGlyph: { fontSize: 17, fontWeight: '700' },

  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  soundName: { fontSize: 13, fontWeight: '700', maxWidth: 190, textAlign: 'left' },
  perDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    marginTop: -6,
  },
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
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  about: { alignItems: 'center', marginTop: 36, gap: 5 },
  appName: { fontSize: 14, fontWeight: '700' },
  version: { fontSize: 11 },
})
