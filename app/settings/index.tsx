import React from 'react'
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { useSettings } from '@/store/settings'
import { useTheme, useTokens } from '@/theme/ThemeProvider'
import { type ThemeMode } from '@/theme/tokens'
import {
  Screen, ScreenHeader, SurfaceCard, SegmentedControl, SectionHeading,
  IconBadge, Stagger, type Segment,
} from '@/components/ui'

const THEME_MODES: Segment<ThemeMode>[] = [
  { value: 'light', label: 'فاتح', icon: 'sun' },
  { value: 'dark', label: 'داكن', icon: 'moon' },
  { value: 'sepia', label: 'ورقي', icon: 'book' },
  { value: 'system', label: 'النظام', icon: 'settings' },
]

export default function SettingsScreen() {
  const { mode, setMode } = useTheme()
  const { colors, typography } = useTokens()
  const {
    language, wifiOnlyDownload, autoPlayNext,
    setLanguage, setWifiOnly, setAutoPlayNext,
  } = useSettings()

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
