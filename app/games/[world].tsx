import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { EMBER, EmberButton, EmberCard, EmberChip, EmberScreen, emberSheet } from '@/components/EmberTheme'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { worldOf, type GameKind } from '@/games/worlds'
import { isOpen, useGames, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'

const KIND_LABEL: Record<GameKind, string> = {
  scramble: 'حروف', wordsearch: 'شبكة', fillblank: 'أكمل', crossword: 'متقاطعة',
  order: 'ترتيب', map: 'خريطة', match: 'توصيل', quiz: 'أسئلة',
}

/**
 * One island: its eight stages as stepping stones down the page, each with
 * its stars, the next one open and the rest locked until it is passed.
 */
export default function WorldScreen() {
  const router = useRouter()
  const { world: id } = useLocalSearchParams<{ world: string }>()
  const world = worldOf(id ?? '')
  const stars = useGames((s) => s.stars)
  if (!world) return <EmberScreen>{null}</EmberScreen>

  const p = worldProgress(stars, world.id)

  return (
    <EmberScreen right={<EmberChip label={`${toArabicNum(p.earned)}/${toArabicNum(p.max)} ★`} tone="gold" />}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <Text style={[s.title, { color: EMBER.text }]}>{world.name}</Text>
        <Text style={[s.lead, { color: EMBER.muted }]}>
          {p.done ? 'خلّصت كل المراحل، شهادتك جاهزة' : `${toArabicNum(p.passed)} من ${toArabicNum(p.total)} مراحل`}
        </Text>

        {p.done ? (
          <EmberButton
            label="شهادة الإنجاز"
            icon="trophy"
            kind="gold"
            onPress={() => router.push({ pathname: '/games/certificate', params: { world: world.id } } as never)}
          />
        ) : null}

        <View style={s.path}>
          {world.stages.map((stage, i) => {
            const open = isOpen(stars, world.id, i)
            const got = stars[stage.id]
            const passed = got != null
            const current = open && !passed
            // Stones step from side to side, like the path across the island.
            const offset = [0, 40, 70, 40, 0, -40, -70, -40][i % 8]
            return (
              <View key={stage.id} style={[s.stoneRow, { transform: [{ translateX: offset }] }]}>
                <PressableScale
                  onPress={() => open && router.push({ pathname: '/games/play', params: { stage: stage.id } } as never)}
                  disabled={!open}
                  haptic="Light"
                  scaleTo={0.94}
                  accessibilityLabel={`${stage.title}${open ? '' : '، مقفولة'}`}
                >
                  <EmberCard
                    style={[
                      s.stone,
                      {
                        borderColor: current ? EMBER.gold : EMBER.border,
                        borderWidth: current ? 2 : 1,
                        opacity: open ? 1 : 0.5,
                      },
                    ]}
                  >
                    <View style={[s.num, { backgroundColor: passed ? EMBER.gold : current ? EMBER.goldSoft : EMBER.wash2 }]}>
                      {open ? (
                        <Text style={[s.numTxt, { color: passed ? EMBER.onGold : EMBER.text }]}>{toArabicNum(i + 1)}</Text>
                      ) : (
                        <Icon name="lock" size={16} color={EMBER.muted} />
                      )}
                    </View>
                    <View style={s.flex}>
                      <Text style={[s.stageTitle, { color: EMBER.text }]}>{stage.title}</Text>
                      <Text style={[s.stageKind, { color: EMBER.muted }]}>{KIND_LABEL[stage.kind]}</Text>
                    </View>
                    <Text style={[s.stars, { color: EMBER.gold }]}>
                      {passed ? '★'.repeat(got) + '☆'.repeat(3 - got) : ''}
                    </Text>
                  </EmberCard>
                </PressableScale>
              </View>
            )
          })}
        </View>
      </ScrollView>
    </EmberScreen>
  )
}

const s = emberSheet(() => StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 48, gap: 12 },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 28, textAlign: 'left' },
  lead: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, textAlign: 'left' },
  path: { gap: 12, paddingTop: 8, alignItems: 'center' },
  stoneRow: { width: '78%' },
  stone: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22 },
  num: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  numTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17 },
  flex: { flex: 1, gap: 1 },
  stageTitle: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 15, textAlign: 'left' },
  stageKind: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, textAlign: 'left' },
  stars: { fontSize: 15, letterSpacing: 1 },
}))
