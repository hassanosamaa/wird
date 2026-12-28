import React from 'react'
import { Platform, StyleSheet, Text, TextInput, View, type ImageSourcePropType } from 'react-native'
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated'
import { CoverListPage, GlassLayers, useGlass } from '@/components/CoverPage'
import { useGiltInk } from '@/components/GoldFrame'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { GlassScope, useFogPalette } from '@/components/ui'
import { duration } from '@/animations/motion'
import { JOURNEY_ART } from '@/libraryArt'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** The pieces every page of «رحلتي إلى الله» is put together from. */

const PAGE = [0]
const pageKey = () => 'page'

/** A page of sections under the journeys' cover. Its fields stay reachable with the keyboard up. */
export function JourneyPage({ title, meta, right, cover = JOURNEY_ART, children }: {
  title: string; meta: string; right?: React.ReactNode; cover?: ImageSourcePropType; children: React.ReactNode
}) {
  return (
    <GlassScope.Provider value>
      <CoverListPage
        cover={cover}
        title={title}
        meta={meta}
        right={right}
        gilt="full"
        data={PAGE}
        keyExtractor={pageKey}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        renderItem={() => <View style={s.page}>{children}</View>}
        // The one cell is the whole page: redraw it whenever the page does.
        extraData={children}
      />
    </GlassScope.Provider>
  )
}

/** A heading on the page's own ground. */
export function Head({ title, meta }: { title: string; meta?: string }) {
  const { ON_FOG } = useFogPalette()
  const { typography } = useTokens()
  return (
    <View style={s.head}>
      <Text accessibilityRole="header" style={[s.headTxt, { color: ON_FOG.text, fontSize: typography.subtitle, fontFamily: typography.arabicBookBold }]}>{title}</Text>
      {meta ? <Text style={[s.small, { color: ON_FOG.muted, fontSize: typography.caption }]}>{meta}</Text> : null}
    </View>
  )
}

/** Words on the page's own ground: what a page is for, or a note under a card. */
export function Lead({ children }: { children: React.ReactNode }) {
  const { ON_FOG } = useFogPalette()
  const { typography } = useTokens()
  return <Text style={[s.lead, { color: ON_FOG.text, fontSize: typography.body }]}>{children}</Text>
}

/** A card for reading or doing: glass, as the rows are. */
export function Pane({ children, tone }: { children: React.ReactNode; tone?: 'lit' }) {
  const { colors, radius, spacing } = useTokens()
  const glass = useGlass(tone === 'lit' ? colors.primary : undefined)
  return (
    <View style={[s.pane, { borderRadius: radius.xl, borderColor: glass.border, padding: spacing.md }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <GlassLayers fill={glass.fill} shine={glass.shine} r={radius.xl} />
      </View>
      {children}
    </View>
  )
}

/** Fades in what an answer or a tap brings up. */
export function Reveal({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion()
  return <Animated.View entering={reduced ? undefined : FadeIn.duration(duration.slow)} style={s.reveal}>{children}</Animated.View>
}

export function Title({ children }: { children: React.ReactNode }) {
  const { colors, typography } = useTokens()
  return <Text style={[s.title, { color: colors.textPrimary, fontSize: typography.bodyLarge }]}>{children}</Text>
}
export function Body({ children, quiet = false }: { children: React.ReactNode; quiet?: boolean }) {
  const { colors, typography } = useTokens()
  return <Text style={[s.body, { color: quiet ? colors.textSecondary : colors.textPrimary, fontSize: typography.body }]}>{children}</Text>
}
export function Small({ children }: { children: React.ReactNode }) {
  const { colors, typography } = useTokens()
  return <Text style={[s.small, { color: colors.textSecondary, fontSize: typography.caption }]}>{children}</Text>
}

/** `primary` is the page's one filled button; `danger` is for deleting. */
export function Btn({ label, icon, onPress, kind = 'outline', disabled = false }: {
  label: string; icon?: IconName; onPress: () => void; kind?: 'primary' | 'outline' | 'quiet' | 'danger'; disabled?: boolean
}) {
  const { colors, radius, spacing, typography } = useTokens()
  const fg = kind === 'primary' ? colors.textOnPrimary : kind === 'danger' ? colors.error : kind === 'quiet' ? colors.textSecondary : colors.textPrimary
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityState={{ disabled }}>
      <View
        style={[
          s.btn,
          { borderRadius: radius.lg, paddingHorizontal: spacing.md },
          kind === 'primary' ? { backgroundColor: colors.primary } : kind === 'quiet' ? null : { borderWidth: 1, borderColor: colors.borderControl },
          disabled && s.off,
        ]}
      >
        {icon ? <Icon name={icon} size={16} color={fg} /> : null}
        <Text style={[s.btnTxt, { color: fg, fontSize: typography.body }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

export function Row({ children }: { children: React.ReactNode }) {
  return <View style={s.wrap}>{children}</View>
}

/** One of several to pick from; `on` also wears a tick, so it is never colour alone. */
export function Chip({ label, on = false, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const { colors, radius, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} scaleTo={0.95} accessibilityLabel={label} accessibilityState={{ selected: on }}>
      <View style={[s.chip, { borderRadius: radius.full, backgroundColor: on ? FOG_GLASS.onFill : FOG_GLASS.fill, borderColor: on ? FOG_GLASS.onRim : colors.borderControl }]}>
        {on ? <Icon name="check" size={13} color={colors.primary} /> : null}
        <Text style={[s.chipTxt, { color: ON_FOG.text, fontSize: typography.body }]}>{label}</Text>
      </View>
    </PressableScale>
  )
}

/** A task to tick: a gold tick and a line through its words when done. */
export function Tick({ label, done, onPress, onOpen }: { label: string; done: boolean; onPress: () => void; onOpen?: () => void }) {
  const { colors, radius, typography } = useTokens()
  return (
    <View style={s.tick}>
      <PressableScale onPress={onPress} scaleTo={0.98} style={s.grow} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: done }}>
        <View style={s.tickIn}>
          <View style={[s.box, { borderRadius: radius.sm, borderColor: done ? colors.primary : colors.borderControl, backgroundColor: done ? alpha(colors.primary, 0.18) : 'transparent' }]}>
            {done ? <Icon name="check" size={15} color={colors.primary} /> : null}
          </View>
          <Text style={[s.body, s.grow, { color: done ? colors.textSecondary : colors.textPrimary, fontSize: typography.body }, done && s.struck]}>{label}</Text>
        </View>
      </PressableScale>
      {onOpen ? (
        <PressableScale onPress={onOpen} scaleTo={0.9} accessibilityLabel={`افتح: ${label}`}>
          <View style={s.go}><Icon name="arrow" size={16} color={colors.primary} /></View>
        </PressableScale>
      ) : null}
    </View>
  )
}

/** One answer of several. `mark` shows once it is known which was right. */
export function Choice({ label, mark, onPress, disabled = false }: {
  label: string; mark?: 'right' | 'wrong' | 'picked'; onPress: () => void; disabled?: boolean
}) {
  const { colors, radius, spacing, typography } = useTokens()
  const tint = mark === 'right' ? colors.success : mark === 'wrong' ? colors.error : mark === 'picked' ? colors.primary : null
  return (
    <PressableScale onPress={onPress} disabled={disabled} scaleTo={0.98} accessibilityLabel={`${label}${mark === 'right' ? '، صح' : mark === 'wrong' ? '، غلط' : ''}`} accessibilityState={{ disabled, selected: !!mark }}>
      <View style={[s.choice, { borderRadius: radius.lg, padding: spacing.md - 4, borderColor: tint ?? colors.borderControl, backgroundColor: tint ? alpha(tint, 0.14) : 'transparent' }]}>
        <Text style={[s.body, s.grow, { color: colors.textPrimary, fontSize: typography.body }]}>{label}</Text>
        {tint ? <Icon name={mark === 'wrong' ? 'x' : 'check'} size={16} color={tint} /> : null}
      </View>
    </PressableScale>
  )
}

export function Field({ value, onChangeText, placeholder, lines = 4, max = 2000 }: {
  value: string; onChangeText: (t: string) => void; placeholder: string; lines?: number; max?: number
}) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    // In a View of its own: on the web a bare input is drawn under the card's glass.
    <View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel={placeholder}
        multiline={lines > 1}
        maxLength={max}
        textAlignVertical={lines > 1 ? 'top' : 'center'}
        // Right, not start: see SearchField.
        textAlign="right"
        underlineColorAndroid="transparent"
        style={[
          s.field,
          { borderRadius: radius.lg, borderColor: colors.borderControl, color: colors.textPrimary, fontSize: typography.body, padding: spacing.md - 4, minHeight: lines > 1 ? lines * 26 : 48 },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
      />
    </View>
  )
}

/** The square at a row's start: the journey's own mark. */
export function Mark({ icon, dim = false }: { icon: IconName; dim?: boolean }) {
  const { colors, radius } = useTokens()
  const ink = useGiltInk()
  return (
    <View style={[s.mark, { borderRadius: radius.md, borderColor: ink.rim, backgroundColor: alpha(colors.primary, 0.12) }]}>
      <Icon name={icon} size={20} color={dim ? colors.textSecondary : colors.primary} />
    </View>
  )
}

/** A row's far end: how far the reader is, then the arrow. */
export function Trail({ text, done = false }: { text?: string | null; done?: boolean }) {
  const { colors, typography } = useTokens()
  return (
    <View style={s.trail}>
      {text ? <Text style={[s.trailTxt, { color: colors.primary, fontSize: typography.caption }]}>{text}</Text> : null}
      <Icon name={done ? 'check' : 'arrow'} size={15} color={done ? colors.primary : colors.textSecondary} />
    </View>
  )
}

/** Small steps along a line, filled as far as it has gone. */
export function Steps({ done, all }: { done: number; all: number }) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.steps}>
      {Array.from({ length: all }, (_, i) => (
        <View key={i} style={[s.step, { borderRadius: radius.xs, backgroundColor: i < done ? colors.primary : colors.waveTrack }]} />
      ))}
    </View>
  )
}

const s = StyleSheet.create({
  page: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 12, paddingHorizontal: 4 },
  headTxt: { flexShrink: 1, lineHeight: 30, textAlign: 'left' },
  lead: { lineHeight: 26, textAlign: 'left', writingDirection: 'rtl', paddingHorizontal: 4 },
  pane: { overflow: 'hidden', borderWidth: Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1, gap: 12 },
  reveal: { gap: 12 },
  title: { fontWeight: '800', lineHeight: 27, textAlign: 'left', writingDirection: 'rtl' },
  body: { lineHeight: 26, textAlign: 'left', writingDirection: 'rtl' },
  small: { lineHeight: 19, textAlign: 'left', writingDirection: 'rtl' },
  btn: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnTxt: { fontWeight: '700' },
  off: { opacity: 0.45 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipTxt: { fontWeight: '600' },
  grow: { flex: 1 },
  tick: { flexDirection: 'row', alignItems: 'center' },
  tickIn: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  box: { width: 26, height: 26, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  struck: { textDecorationLine: 'line-through' },
  go: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  choice: { borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  field: { borderWidth: 1, lineHeight: 26, writingDirection: 'rtl' },
  mark: { width: 42, height: 42, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  trail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trailTxt: { fontWeight: '700' },
  steps: { flexDirection: 'row', gap: 5 },
  step: { flex: 1, height: 6 },
})
