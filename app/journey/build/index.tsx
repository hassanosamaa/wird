import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useGiltInk } from '@/components/GoldFrame'
import { PressableScale } from '@/components/PressableScale'
import { Body, Btn, JourneyPage, Lead, Pane, Small, Steps, Trail } from '@/components/journey/kit'
import { Stop, stageLeft } from '@/components/journey/PathCard'
import { STAGES, STAGE_DAYS } from '@/journey/data/stages'
import { toArabicNum } from '@/memorizeMap'
import { stagesDone, useJourney } from '@/store/journey'
import { useTokens } from '@/theme/ThemeProvider'

/** «رحلة بناء الإنسان»: the six stages down one road, each opened by finishing the one before. */
export default function BuildScreen() {
  const router = useRouter()
  const { colors, spacing, typography } = useTokens()
  const ink = useGiltInk()
  const stages = useJourney((s) => s.stages)
  const open = stagesDone(stages)
  return (
    <JourneyPage title="رحلة بناء الإنسان" meta={`أنجزت ${toArabicNum(open)} من ${toArabicNum(STAGES.length)} مراحل`}>
      <Lead>كل مرحلة فيها مهام كل يوم، وتحدي، وكتب ومقاطع وأسئلة. المرحلة اللي بعدها بتتفتح لما تنجز دي، مش بالنقاط.</Lead>
      <Pane>
        <View>
          {STAGES.map((x, i) => {
            const state = i < open ? 'done' : i === open ? 'here' : 'ahead'
            const last = i === STAGES.length - 1
            const go = () => router.push(`/journey/build/${x.id}` as never)
            const days = Math.min(STAGE_DAYS, stages[x.id]?.days.length ?? 0)
            const row = (
              <View style={s.row}>
                <View style={s.rail}>
                  <Stop n={i + 1} state={state} />
                  {last ? null : <View style={[s.road, { backgroundColor: i < open ? ink.lit : ink.line }]} />}
                </View>
                <View style={[s.words, { gap: spacing.xs, paddingBottom: last ? 0 : spacing.lg }]}>
                  <Text style={[s.title, { color: state === 'ahead' ? colors.textSecondary : colors.textPrimary, fontFamily: typography.arabicBookBold, fontSize: state === 'here' ? typography.title : typography.subtitle }]}>{x.title}</Text>
                  {state === 'here' ? (
                    <View style={{ gap: spacing.md - 4 }}>
                      <Body quiet>{x.aim}</Body>
                      <Steps done={days} all={STAGE_DAYS} />
                      <Small>{stageLeft(stages[x.id])}</Small>
                      <Btn kind="primary" label="افتح المرحلة" onPress={go} />
                    </View>
                  ) : <Small>{state === 'done' ? 'أنجزتها، وتقدر ترجع لها' : `تتفتح بعد «${STAGES[i - 1].title}»`}</Small>}
                </View>
                {state === 'done' ? <View style={s.end}><Trail /></View> : null}
              </View>
            )
            return state === 'done'
              ? <PressableScale key={x.id} onPress={go} scaleTo={0.985} accessibilityLabel={`${x.title}، أنجزتها`}>{row}</PressableScale>
              : <View key={x.id}>{row}</View>
          })}
        </View>
      </Pane>
    </JourneyPage>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center' },
  road: { flex: 1, width: 2 },
  words: { flex: 1 },
  title: { lineHeight: 36, textAlign: 'left', writingDirection: 'rtl' },
  end: { height: 36, justifyContent: 'center' },
})
