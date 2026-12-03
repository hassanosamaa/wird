import React, { useState } from 'react'
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg'
import { G as EMBER, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import type { Outcome } from '@/games/worlds'
import type { Place, Story } from '@/games/content'
import { Note, Steps, buzz } from './GameKit'

/** The window of the map: from Abyssinia up to Jerusalem, Egypt across to the Gulf. */
const BOX = { latMin: 11, latMax: 33.5, lngMin: 29, lngMax: 45 }

/** The Red Sea, roughly, as the eye knows it: enough to find one's way. */
const RED_SEA: [number, number][] = [
  [29.9, 32.6], [27.8, 33.6], [25.5, 34.9], [23.5, 35.8], [21, 37.3], [18, 38.7], [15.5, 39.9], [13.2, 42.4], [12.6, 43.3],
  [12.9, 43.5], [15, 42.7], [17, 42.2], [19.5, 40.9], [21.5, 39.1], [23.5, 38.3], [25.5, 37], [27.3, 35.4], [28.5, 34.8], [29.5, 34.9], [29.9, 32.6],
]
/** The Mediterranean's eastern corner. */
const MED: [number, number][] = [[33.5, 29], [31.3, 29], [31.5, 31], [31.2, 32.3], [31.4, 34.2], [32.8, 34.9], [33.5, 35.5]]

/**
 * «أين وقعت القصة؟»: a story, and a map of the lands of the seerah and the
 * prophets with its places marked and named. Tap where it happened.
 */
export function MapPin({ places, stories, onDone }: { places: Place[]; stories: Story[]; onDone: (o: Outcome) => void }) {
  const { width } = useWindowDimensions()
  const W = Math.min(420, width - 32)
  const H = W * 1.15
  const x = (lng: number) => ((lng - BOX.lngMin) / (BOX.lngMax - BOX.lngMin)) * W
  const y = (lat: number) => ((BOX.latMax - lat) / (BOX.latMax - BOX.latMin)) * H
  const path = (pts: [number, number][]) => pts.map(([la, ln], i) => `${i ? 'L' : 'M'} ${x(ln).toFixed(1)} ${y(la).toFixed(1)}`).join(' ')

  const [at, setAt] = useState(0)
  const [bad, setBad] = useState<string | null>(null)
  const [good, setGood] = useState<string | null>(null)
  const [mistakes, setMistakes] = useState(0)

  const story = stories[at]

  const tap = (id: string) => {
    if (good) return
    const ok = id === story.place
    buzz(ok)
    if (!ok) { setBad(id); setMistakes((m) => m + 1); return }
    setBad(null)
    setGood(id)
    setTimeout(() => {
      setGood(null)
      if (at + 1 >= stories.length) onDone({ mistakes, correct: stories.length, total: stories.length })
      else setAt(at + 1)
    }, 1100)
  }

  return (
    <View style={s.wrap}>
      <Steps at={at} of={stories.length} />
      <EmberCard style={s.story}>
        <Text style={[s.storyTxt, { color: EMBER.text }]}>{story.text}</Text>
        {good ? <Text style={[s.src, { color: EMBER.good }]}>{story.source}</Text> : null}
      </EmberCard>
      <View style={[s.mapBox, { width: W, height: H, borderColor: EMBER.border }]}>
        <Svg width={W} height={H}>
          <Rect x={0} y={0} width={W} height={H} fill={EMBER.dark ? '#2A2116' : '#EFE3C8'} />
          <Path d={path(RED_SEA)} fill={EMBER.dark ? '#1C3A4A' : '#A9CBD8'} />
          <Path d={`${path(MED)} L 0 0 Z`} fill={EMBER.dark ? '#1C3A4A' : '#A9CBD8'} />
          {places.map((p) => {
            const px = x(p.lng)
            const py = y(p.lat)
            const isGood = good === p.id
            const isBad = bad === p.id
            const fill = isGood ? EMBER.good : isBad ? EMBER.bad : EMBER.gold
            return (
              <G key={p.id} onPress={() => tap(p.id)}>
                {/* A wide, invisible ring, so a fingertip need not hit the dot itself. */}
                <Circle cx={px} cy={py} r={22} fill="transparent" />
                <Circle cx={px} cy={py} r={isGood || isBad ? 10 : 8} fill={fill} stroke={EMBER.dark ? '#0C0907' : '#FFFFFF'} strokeWidth={2} />
                <SvgText
                  x={px} y={py - 14}
                  fontSize={13} fontFamily="IBMPlexSansArabic-SemiBold"
                  fill={EMBER.dark ? '#FFFFFF' : '#1A1510'}
                  textAnchor="middle"
                >
                  {p.name}
                </SvgText>
              </G>
            )
          })}
        </Svg>
      </View>
      <Note text={bad ? 'مش هنا، جرّب مكان تاني' : 'خريطة تقريبية للتعلّم · اضغط على المكان'} tone={bad ? 'bad' : 'muted'} />
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 14, alignItems: 'center' },
  story: { alignSelf: 'stretch', paddingVertical: 18, paddingHorizontal: 16, gap: 6 },
  storyTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17, lineHeight: 28, textAlign: 'center' },
  src: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, textAlign: 'center' },
  mapBox: { borderRadius: 20, overflow: 'hidden', borderWidth: 1 },
}))
