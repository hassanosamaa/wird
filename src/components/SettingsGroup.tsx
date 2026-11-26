import React from 'react'
import { Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { GlassScope, Screen, ScreenHeader, SettingsScope, useSettingsScope } from '@/components/ui'
import { CoverBackdrop, GlassLayers, READING_COVER, useGlass } from '@/components/CoverPage'
import { StandaloneTabBar } from '@/components/GlassTabBar'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'

/**
 * The settings look: a large title, bold section headings, and each section
 * one rounded block of rows — an icon, a label, and at the far end a value
 * with an arrow or a switch — split by hairlines that start after the icon.
 */
export { SettingsScope, useSettingsScope }

/**
 * A card's glass, for blocks a page draws itself: a see-through fill and a
 * pale edge. Pair with `<GlassLayers>` inside for the shine along the top.
 */
export function useSettingsCard() {
  const glass = useGlass()
  return {
    style: {
      backgroundColor: glass.fill,
      borderColor: glass.border,
      borderWidth: Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1,
    },
    shine: glass.shine,
  }
}

/** The large title and the quiet line under it, as a page or a list header shows it. */
export function SettingsTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors } = useTokens()
  return (
    <View style={s.titleWrap}>
      <Text style={[s.bigTitle, { color: colors.textPrimary }]}>{title}</Text>
      {subtitle ? <Text style={[s.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
    </View>
  )
}

/**
 * A page in the settings look. Scrolls its children by default; pass
 * `scroll={false}` for a page that brings its own list, and put
 * `<SettingsTitle>` at the top of that list.
 */
export function SettingsPage({
  title, subtitle, right, onBack, scroll = true, children,
}: {
  title: string
  subtitle?: string
  /** Actions beside back, at the top. */
  right?: React.ReactNode
  onBack?: (() => void) | false
  scroll?: boolean
  children: React.ReactNode
}) {
  return (
    <SettingsScope.Provider value>
      {/* Every card here is glass, over the reading picture blurred behind the page. */}
      <GlassScope.Provider value>
      <Screen pattern={false} backdrop={<CoverBackdrop cover={READING_COVER} />}>
        <ScreenHeader title="" right={right} onBack={onBack} />
        {scroll ? (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.page}>
            <SettingsTitle title={title} subtitle={subtitle} />
            {children}
          </ScrollView>
        ) : children}
        {/* The app's own tabs, here too, so a settings page is never a dead end. */}
        <StandaloneTabBar />
      </Screen>
      </GlassScope.Provider>
    </SettingsScope.Provider>
  )
}

/** The page gutter, for lists that bring their own scroll. */
export const SETTINGS_GUTTER = 18

export function SettingsGroup({ title, footer, children }: {
  title?: string
  footer?: string
  children: React.ReactNode
}) {
  const { colors } = useTokens()
  const card = useSettingsCard()
  // Hairlines between rows, never above the first.
  const rows = React.Children.toArray(children).filter(Boolean)
  return (
    <View style={s.group}>
      {title ? <Text style={[s.heading, { color: colors.textPrimary }]}>{title}</Text> : null}
      <View style={[s.block, card.style]}>
        <GlassLayers fill="transparent" shine={card.shine} r={18} />
        {rows.map((row, i) => (
          <React.Fragment key={i}>
            {i > 0 ? <View style={[s.rule, { backgroundColor: colors.separator }]} /> : null}
            {row}
          </React.Fragment>
        ))}
      </View>
      {footer ? <Text style={[s.footer, { color: colors.textSecondary }]}>{footer}</Text> : null}
    </View>
  )
}

/** A row that opens something or cycles a value: icon, label, value, arrow. */
export function SettingsRow({ icon, iconColor, label, value, onPress, right, desc }: {
  icon: IconName
  /** Tints the icon, for rows whose state is their colour (done, missed, next). */
  iconColor?: string
  label: string
  value?: string
  onPress?: () => void
  /** Replaces the value and arrow. */
  right?: React.ReactNode
  desc?: string
}) {
  const { colors } = useTokens()
  const body = (
    <View style={s.row}>
      <Icon name={icon} size={21} color={iconColor ?? colors.textPrimary} />
      <View style={s.flex}>
        <Text style={[s.label, { color: colors.textPrimary }]} numberOfLines={1}>{label}</Text>
        {desc ? <Text style={[s.desc, { color: colors.textSecondary }]} numberOfLines={2}>{desc}</Text> : null}
      </View>
      {right ?? (
        <>
          {value ? (
            <Text style={[s.value, { color: colors.textSecondary }]} numberOfLines={1}>{value}</Text>
          ) : null}
          {onPress ? <Icon name="arrow" size={15} color={colors.iconInactive} /> : null}
        </>
      )}
    </View>
  )
  if (!onPress) return body
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.985}>
      {body}
    </PressableScale>
  )
}

export function SettingsSwitch({ icon, label, desc, value, onChange }: {
  icon: IconName
  label: string
  desc?: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  const { colors } = useTokens()
  return (
    <SettingsRow
      icon={icon}
      label={label}
      desc={desc}
      right={
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ false: colors.separator, true: colors.primary }}
          thumbColor="#FFFFFF"
          ios_backgroundColor={colors.separator}
        />
      }
    />
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: 18, paddingBottom: 200 },
  titleWrap: { marginTop: 4, marginBottom: 6 },
  bigTitle: { fontSize: 32, fontWeight: '800', textAlign: 'left' },
  subtitle: { fontSize: 13, marginTop: 4, textAlign: 'left' },
  group: { marginTop: 26 },
  heading: { fontSize: 19, fontWeight: '800', textAlign: 'left', marginBottom: 12 },
  block: { borderRadius: 18, overflow: 'hidden' },
  rule: { height: StyleSheet.hairlineWidth, marginStart: 52 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 56, paddingVertical: 12 },
  label: { fontSize: 15.5, fontWeight: '600', textAlign: 'left' },
  desc: { fontSize: 12, marginTop: 2, lineHeight: 17, textAlign: 'left' },
  value: { fontSize: 14, maxWidth: 140 },
  footer: { fontSize: 12, lineHeight: 18, marginTop: 8, paddingHorizontal: 6, textAlign: 'left' },
})
