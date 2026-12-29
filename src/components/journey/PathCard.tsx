import React, { useState } from 'react'
import { I18nManager, StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useRouter } from 'expo-router'
import { useGiltInk } from '@/components/GoldFrame'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { Body, Btn, Pane, Small, Steps } from '@/components/journey/kit'
import { STAGES, STAGE_DAYS, STAGE_PASS } from '@/journey/data/stages'
import { toArabicNum } from '@/memorizeMap'
import { stagesDone, useJourney, type StageRecord } from '@/store/journey'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

const NODE = 36
/** How far the road climbs from the first stage to the last. */
const CLIMB = 48

/** What the open stage still asks for, in a line. */
export function stageLeft(r: StageRecord | undefined) {
  const days = Math.min(STAGE_DAYS, r?.days.length ?? 0)
  if (days < STAGE_DAYS) return `${toArabicNum(days)} من ${toArabicNum(STAGE_DAYS)} أيام`
  const rest = [!r?.challenge && 'التحدي', (r?.best ?? 0) < STAGE_PASS && 'الأسئلة'].filter(Boolean)
  return `الأيام تمت، فاضل ${rest.join(' و')}`
}

/** «رحلة بناء الإنسان» at the head of the journeys: its road, the stage the reader is at, and the way on. */
export function PathCard() {
  const router = useRouter()
  const { colors, spacing, typography } = useTokens()
  const stages = useJourney((s) => s.stages)
  const open = stagesDone(stages)
  const stage = STAGES[open]
  const record = stage ? stages[stage.id] : undefined
  const started = !!record && (record.days.length > 0 || record.today.ids.length > 0 || record.challenge || record.best > 0)
  const all = () => router.push('/journey/build' as never)

  return (
    <Pane>
      <PressableScale
        onPress={all}
        scaleTo={0.985}
        accessibilityLabel={`رحلة بناء الإنسان، أنجزت ${toArabicNum(open)} من ${toArabicNum(STAGES.length)} مراحل. افتح كل المراحل`}
      >
        <View style={[s.top, { gap: spacing.sm }]}>
          <Text style={[s.name, { color: colors.textSecondary, fontSize: typography.body }]}>رحلة بناء الإنسان</Text>
          <Text style={[s.all, { color: colors.primary, fontSize: typography.caption }]}>كل المراحل</Text>
          <Icon name="arrow" size={15} color={colors.primary} />
        </View>
        <Road open={open} />
      </PressableScale>
      {stage ? (
        <>
          <View>
            <Small>المرحلة {toArabicNum(open + 1)} من {toArabicNum(STAGES.length)}</Small>
            <Text accessibilityRole="header" style={[s.stage, { color: colors.textPrimary, fontFamily: typography.arabicBookBold, fontSize: typography.title }]}>{stage.title}</Text>
            <Body quiet>{stage.aim}</Body>
          </View>
          {started ? (
            <View style={{ gap: spacing.sm }}>
              <Steps done={Math.min(STAGE_DAYS, record.days.length)} all={STAGE_DAYS} />
              <Small>{stageLeft(record)}</Small>
            </View>
          ) : null}
          <Btn kind="primary" label={started ? 'كمّل المرحلة' : 'ابدأ المرحلة'} onPress={() => router.push(`/journey/build/${stage.id}` as never)} />
        </>
      ) : (
        <>
          <Body>أنجزت المراحل كلها، وتقدر ترجع لأي مرحلة في أي وقت.</Body>
          <Btn label="ارجع للمراحل" onPress={all} />
        </>
      )}
    </Pane>
  )
}

/** One stop: a tick once passed, a brighter ring where the reader is. */
export function Stop({ n, state }: { n: number; state: 'done' | 'here' | 'ahead' }) {
  const { colors, radius, typography } = useTokens()
  const ink = useGiltInk()
  const lit = state !== 'ahead'
  return (
    <View style={[s.node, { borderRadius: radius.full, borderWidth: state === 'here' ? 2 : 1, borderColor: lit ? ink.lit : colors.borderControl, backgroundColor: colors.surfaceSolid }]}>
      {lit ? <View style={[StyleSheet.absoluteFill, { borderRadius: radius.full, backgroundColor: alpha(colors.primary, 0.16) }]} /> : null}
      {state === 'done'
        ? <Icon name="check" size={15} color={colors.primary} />
        : <Text allowFontScaling={false} style={[s.num, { color: lit ? colors.primary : colors.textSecondary, fontSize: typography.body }]}>{toArabicNum(n)}</Text>}
    </View>
  )
}

/** The stages as stops on a climbing road: walked in a full line, ahead in a dashed one. */
function Road({ open }: { open: number }) {
  const ink = useGiltInk()
  const [w, setW] = useState(0)
  const h = NODE + CLIMB
  // `x` runs from the reading side; a drawing keeps its own left and right, so only it is turned.
  const at = STAGES.map((_, i) => {
    const t = i / (STAGES.length - 1)
    return { x: NODE / 2 + t * (w - NODE), y: h - NODE / 2 - t * CLIMB }
  })
  const px = (x: number) => (I18nManager.isRTL ? w - x : x)
  const line = (i: number) => {
    const a = at[i]
    const b = at[i + 1]
    const mid = px((a.x + b.x) / 2)
    return `M${px(a.x)} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${px(b.x)} ${b.y}`
  }
  return (
    <View style={[s.road, { height: h }]} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w ? (
        <>
          <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
            {at.slice(1).map((_, i) => (
              <Path key={i} d={line(i)} fill="none" stroke={i < open ? ink.lit : ink.line} strokeWidth={2} strokeDasharray={i < open ? undefined : '3 5'} />
            ))}
          </Svg>
          {at.map((p, i) => (
              <View key={STAGES[i].id} style={[s.stop, { start: p.x - NODE / 2, top: p.y - NODE / 2 }]}>
                <Stop n={i + 1} state={i < open ? 'done' : i === open ? 'here' : 'ahead'} />
              </View>
          ))}
        </>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
  name: { flex: 1, fontWeight: '700', lineHeight: 24, textAlign: 'left', writingDirection: 'rtl' },
  all: { fontWeight: '700' },
  road: { marginTop: 8 },
  stop: { position: 'absolute' },
  node: { width: NODE, height: NODE, alignItems: 'center', justifyContent: 'center' },
  num: { fontWeight: '800' },
  stage: { lineHeight: 42, textAlign: 'left', writingDirection: 'rtl' },
})
