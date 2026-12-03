import React, { useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { G as EMBER, GameButton as EmberButton, GameCard as EmberCard, GameChip as EmberChip, GameScreen as EmberScreen, gameSheet as emberSheet } from '@/components/games/GameTheme'
import { WORLDS, grade, stageOf, type Outcome, type Round } from '@/games/worlds'
import { useGames, worldProgress } from '@/store/games'
import { Scramble } from '@/components/games/Scramble'
import { WordSearch } from '@/components/games/WordSearch'
import { FillBlank } from '@/components/games/FillBlank'
import { Crossword } from '@/components/games/Crossword'
import { OrderCards } from '@/components/games/OrderCards'
import { MapPin } from '@/components/games/MapPin'
import { MatchPairs } from '@/components/games/MatchPairs'
import { Quiz } from '@/components/games/Quiz'
import { toArabicNum } from '@/components/games/GameKit'
import { GamePlaque } from '@/components/games/GameTheme'

/** «محاولة واحدة», «محاولتين», «٣ محاولات», «١٩ محاولة»: Arabic counts its nouns. */
function slips(n: number): string {
  if (n === 1) return 'محاولة واحدة غلط'
  if (n === 2) return 'محاولتين غلط'
  if (n <= 10) return `${toArabicNum(n)} محاولات غلط`
  return `${toArabicNum(n)} محاولة غلط`
}

function Game({ round, quran, onDone }: { round: Round; quran: boolean; onDone: (o: Outcome) => void }) {
  switch (round.kind) {
    case 'scramble': return <Scramble words={round.words} onDone={onDone} />
    case 'wordsearch': return <WordSearch words={round.words} onDone={onDone} />
    case 'fillblank': return <FillBlank items={round.items} quran={quran} onDone={onDone} />
    case 'crossword': return <Crossword clues={round.clues} onDone={onDone} />
    case 'order': return <OrderCards sets={round.sets} onDone={onDone} />
    case 'map': return <MapPin places={round.places} stories={round.stories} onDone={onDone} />
    case 'match': return <MatchPairs pairs={round.pairs} onDone={onDone} />
    case 'quiz': return <Quiz items={round.items} onDone={onDone} />
  }
}

/** One stage: the game, then its stars and the way on. */
export default function PlayScreen() {
  const router = useRouter()
  const { stage: id } = useLocalSearchParams<{ stage: string }>()
  const found = stageOf(id ?? '')
  const record = useGames((s) => s.record)
  const stars = useGames((s) => s.stars)

  // A new round for each try: «العب تاني» deals fresh words and questions.
  const [attempt, setAttempt] = useState(0)
  const round = useMemo(() => found?.stage.build(), [found, attempt])
  const [result, setResult] = useState<{ stars: number; passed: boolean; outcome: Outcome; finishedWorld: boolean } | null>(null)

  if (!found || !round) return <EmberScreen>{null}</EmberScreen>
  const { world, stage, index } = found
  const nextStage = world.stages[index + 1]
  const nextWorld = WORLDS[WORLDS.findIndex((w) => w.id === world.id) + 1]

  const done = (outcome: Outcome) => {
    const g = grade(stage.kind, outcome)
    const before = worldProgress(stars, world.id).done
    if (g.passed) record(stage.id, g.stars)
    const after = worldProgress(useGames.getState().stars, world.id).done
    setResult({ ...g, outcome, finishedWorld: !before && after })
  }

  const again = () => { setResult(null); setAttempt((a) => a + 1) }

  return (
    <EmberScreen right={<EmberChip label={`${world.name} · ${toArabicNum(index + 1)}`} tone="gold" />}>
      <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          // The word search is played by dragging: a scrolling page would take the drag.
          scrollEnabled={round.kind !== 'wordsearch' || !!result}
        >
          <GamePlaque title={stage.title} how={stage.how} />

          {result ? (
            <EmberCard style={s.result}>
              {/* Passed: a gold seal. Not yet: an empty ring to fill next time. */}
              <View style={[s.seal, result.passed ? s.sealOn : s.sealOff]}>
                {result.passed ? <Text style={s.sealTick}>✓</Text> : null}
              </View>
              <Text style={[s.verdict, { color: EMBER.text }]}>
                {result.finishedWorld ? `خلّصت ${world.name}!${nextWorld ? ` واتفتحت ${nextWorld.name}` : ""}` : result.passed ? 'أحسنت!' : 'قربت، حاول تاني'}
              </Text>
              <Text style={[s.detail, { color: EMBER.muted }]}>
                {stage.kind === 'quiz' || stage.kind === 'fillblank'
                  ? `${toArabicNum(result.outcome.correct)} من ${toArabicNum(result.outcome.total)} إجابات صحيحة${result.passed ? '' : ' · محتاج ٣ على الأقل'}`
                  : result.outcome.mistakes === 0 ? 'من غير ولا غلطة' : slips(result.outcome.mistakes)}
              </Text>
              <View style={s.btns}>
                {result.finishedWorld ? (
                  <EmberButton
                    label="استلم الشهادة"
                    icon="trophy"
                    kind="gold"
                    onPress={() => router.replace({ pathname: '/games/certificate', params: { world: world.id } } as never)}
                  />
                ) : result.passed && nextStage ? (
                  <EmberButton
                    label="المرحلة اللي بعدها"
                    icon="arrowLeft"
                    kind="white"
                    onPress={() => router.replace({ pathname: '/games/play', params: { stage: nextStage.id } } as never)}
                  />
                ) : null}
                <EmberButton label="العب تاني" icon="repeat" kind="dark" onPress={again} />
                <EmberButton label="الجزيرة" icon="map" kind="dark" onPress={() => router.back()} />
              </View>
            </EmberCard>
          ) : (
            <Game key={attempt} round={round} quran={world.id === 'quran'} onDone={done} />
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </EmberScreen>
  )
}

const s = emberSheet(() => StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingTop: 70, paddingBottom: 56, gap: 16 },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 24, textAlign: 'left' },
  how: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, textAlign: 'left', marginTop: -8 },
  result: { padding: 22, alignItems: 'center', gap: 8 },
  seal: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  sealOn: { backgroundColor: '#E8C46E', borderColor: '#B8892B' },
  sealOff: { backgroundColor: 'transparent', borderColor: 'rgba(154,117,38,0.5)', borderStyle: 'dashed' },
  sealTick: { fontSize: 40, color: '#1F2A1B', fontWeight: '800', marginTop: -2 },
  verdict: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 22, textAlign: 'center' },
  detail: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, textAlign: 'center' },
  btns: { alignSelf: 'stretch', gap: 10, marginTop: 10 },
}))
