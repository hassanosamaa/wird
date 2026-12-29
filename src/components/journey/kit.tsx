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
import { toArabicNum } from '@/memorizeMap'
import { LIGHT_GLASS } from '@/theme/glass'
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
  const plain = useGlass()
  const glass = useGlass(tone === 'lit' ? colors.primary : undefined)
  return (
    <View style={[s.pane, { borderRadius: radius.xl, borderColor: glass.border, padding: spacing.md }]}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* The gold is laid over the card's own ground, or the picture behind washes its words out. */}
        {tone === 'lit' ? <GlassLayers fill={plain.fill} shine={plain.shine} r={radius.xl} /> : null}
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

/**
 * The glass every button of the journeys is made of: a pale pane, lit along
 * its top, that the card under it shows through. `tint` colours the pane and
 * its rim. Goes first inside a box with `overflow: 'hidden'`.
 */
export function ButtonGlass({ tint, r }: { tint?: string; r: number }) {
  const { isDark } = useTokens()
  const { FOG_GLASS } = useFogPalette()
  const pane = isDark ? FOG_GLASS.fill : LIGHT_GLASS.frostSheen
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GlassLayers fill={tint ? alpha(tint, 0.2) : pane} shine={pane} r={r} />
    </View>
  )
}

/** A small round glass button's face, for an icon alone. */
function RoundGlass({ icon, color }: { icon: IconName; color: string }) {
  const { colors, radius } = useTokens()
  return (
    <View style={[s.round, { borderRadius: radius.full, borderColor: colors.borderControl }]}>
      <ButtonGlass r={radius.full} />
      <Icon name={icon} size={16} color={color} />
    </View>
  )
}

/** All glass. `primary` is the page's one gold-tinted button; `danger` is for deleting. */
export function Btn({ label, icon, onPress, kind = 'outline', disabled = false }: {
  label: string; icon?: IconName; onPress: () => void; kind?: 'primary' | 'outline' | 'quiet' | 'danger'; disabled?: boolean
}) {
  const { colors, radius, spacing, typography } = useTokens()
  const tint = kind === 'primary' ? colors.primary : kind === 'danger' ? colors.error : undefined
  const fg = kind === 'danger' ? colors.error : kind === 'quiet' ? colors.textSecondary : colors.textPrimary
  return (
    <PressableScale onPress={onPress} disabled={disabled} accessibilityLabel={label} accessibilityState={{ disabled }}>
      <View
        style={[
          s.btn,
          { borderRadius: radius.lg, paddingHorizontal: spacing.md },
          { borderColor: tint ?? colors.borderControl },
          disabled && s.off,
        ]}
      >
        <ButtonGlass tint={tint} r={radius.lg} />
        {icon ? <Icon name={icon} size={16} color={kind === 'primary' ? colors.primary : fg} /> : null}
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
  const { ON_FOG } = useFogPalette()
  const { colors, radius, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} scaleTo={0.95} accessibilityLabel={label} accessibilityState={{ selected: on }}>
      <View style={[s.chip, { borderRadius: radius.full, borderColor: on ? colors.primary : colors.borderControl }]}>
        <ButtonGlass tint={on ? colors.primary : undefined} r={radius.full} />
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
          <View style={s.go}><RoundGlass icon="arrow" color={colors.primary} /></View>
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
      <View style={[s.choice, { borderRadius: radius.lg, padding: spacing.md - 4, borderColor: tint ?? colors.borderControl }]}>
        <ButtonGlass tint={tint ?? undefined} r={radius.lg} />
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

/** Lines of one kind, together on one card with a hairline between them. */
export function List({ children }: { children: React.ReactNode }) {
  const { colors, spacing } = useTokens()
  return (
    <Pane>
      <View style={{ marginVertical: -spacing.sm }}>
        {React.Children.toArray(children).map((x, i) => (
          <View key={i} style={i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong }}>{x}</View>
        ))}
      </View>
    </Pane>
  )
}

/** One line of a List: its mark, its name, a quiet word under it, and at the far end how far it has gone. */
export function Line({ title, hint, leading, at, done = false, onPress }: {
  title: string; hint?: string; leading?: React.ReactNode; at?: string | null; done?: boolean; onPress: () => void
}) {
  const { colors, spacing, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} scaleTo={0.985} accessibilityLabel={[title, hint, at, done && 'تم'].filter(Boolean).join('، ')}>
      <View style={[s.line, { paddingVertical: spacing.md - 4 }]}>
        {leading}
        <View style={s.grow}>
          <Text style={[s.lineTitle, { color: colors.textPrimary, fontFamily: typography.arabicBookBold, fontSize: typography.subtitle }]}>{title}</Text>
          {hint ? <Small>{hint}</Small> : null}
        </View>
        <Trail text={at} done={done} />
      </View>
    </PressableScale>
  )
}

/** A Mark with a number in it, for lines that come in order. */
export function Num({ n }: { n: number }) {
  const { colors, radius, typography } = useTokens()
  const ink = useGiltInk()
  return (
    <View style={[s.mark, { borderRadius: radius.md, borderColor: ink.rim, backgroundColor: alpha(colors.primary, 0.12) }]}>
      <Text style={[s.num, { color: colors.primary, fontSize: typography.body }]}>{toArabicNum(n)}</Text>
    </View>
  )
}

/** The head of a journey's list: what it is, how far the reader has gone, and the one to go to next. */
export function StartCard({ lead, done, all, next, started = done > 0, onNext }: {
  lead: string; done: number; all: number; next?: string; started?: boolean; onNext: () => void
}) {
  return (
    <Pane>
      <Body>{lead}</Body>
      {done ? <><Steps done={done} all={all} /><Small>{toArabicNum(done)} من {toArabicNum(all)}</Small></> : null}
      {next ? <Btn kind="primary" label={`${started ? 'كمّل' : 'ابدأ'}: ${next}`} onPress={onNext} /> : <Title>خلّصتهم كلهم، وتقدر ترجع لأي واحد.</Title>}
    </Pane>
  )
}

/** One thing still asked for, or done: a ring that fills with a tick. */
export function Need({ label, done }: { label: string; done: boolean }) {
  const { colors, radius, typography } = useTokens()
  return (
    <View style={s.need} accessible accessibilityLabel={`${label}، ${done ? 'تم' : 'لسه'}`}>
      <View style={[s.ring, { borderRadius: radius.full, borderColor: done ? colors.primary : colors.borderControl, backgroundColor: done ? alpha(colors.primary, 0.18) : 'transparent' }]}>
        {done ? <Icon name="check" size={12} color={colors.primary} /> : null}
      </View>
      <Text style={[s.body, s.grow, { color: done ? colors.textSecondary : colors.textPrimary, fontSize: typography.body }]}>{label}</Text>
    </View>
  )
}

/** The top of a card that can be deleted: its words, and a small bin at the far end. */
export function Kept({ children, label, onDelete }: { children: React.ReactNode; label: string; onDelete: () => void }) {
  const { colors } = useTokens()
  return (
    <View style={s.kept}>
      <View style={s.grow}>{children}</View>
      <PressableScale onPress={onDelete} scaleTo={0.9} accessibilityLabel={label}>
        <View style={s.bin}><RoundGlass icon="trash" color={colors.error} /></View>
      </PressableScale>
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
  btn: { minHeight: 46, borderWidth: 1, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  btnTxt: { fontWeight: '700' },
  off: { opacity: 0.45 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  round: { width: 34, height: 34, borderWidth: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, borderWidth: 1, overflow: 'hidden', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipTxt: { fontWeight: '600' },
  grow: { flex: 1 },
  tick: { flexDirection: 'row', alignItems: 'center' },
  tickIn: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  box: { width: 26, height: 26, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  struck: { textDecorationLine: 'line-through' },
  go: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  choice: { borderWidth: 1, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  field: { borderWidth: 1, lineHeight: 26, writingDirection: 'rtl' },
  mark: { width: 42, height: 42, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  trail: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trailTxt: { fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // The face is bold in itself; asking for more would have the phone thicken it.
  lineTitle: { lineHeight: 30, textAlign: 'left', writingDirection: 'rtl' },
  num: { fontWeight: '800' },
  need: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ring: { width: 22, height: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  kept: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  // Drawn into the card's own padding, so it is full size to the finger and small to the eye.
  bin: { width: 44, height: 44, marginTop: -8, marginEnd: -8, alignItems: 'center', justifyContent: 'center' },
  steps: { flexDirection: 'row', gap: 5 },
  step: { flex: 1, height: 6 },
})
