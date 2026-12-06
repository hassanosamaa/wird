import React, { useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { G as EMBER, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import type { Outcome } from '@/games/worlds'
import type { Place, Story } from '@/games/content'
import { Note, Steps, buzz, useSlip } from './GameKit'

/** The painted map: from Jerusalem and Egypt down the Red Sea to Abyssinia. */
const MAP = require('../../../assets/games/map.jpg')
/** Its proportions, 704 × 1053. */
const MAP_RATIO = 1053 / 704

/**
 * Where each place sits on the painting, 0–1 across (left to right) and down,
 * and which side its name goes so close places do not cover each other.
 */
const SPOT: Record<string, { x: number; y: number; side: 'up' | 'left' | 'right' }> = {
  quds: { x: 0.476, y: 0.078, side: 'right' },
  misr: { x: 0.284, y: 0.147, side: 'left' },
  tabuk: { x: 0.54, y: 0.271, side: 'right' },
  khaybar: { x: 0.736, y: 0.437, side: 'right' },
  madinah: { x: 0.682, y: 0.511, side: 'right' },
  badr: { x: 0.611, y: 0.56, side: 'left' },
  makkah: { x: 0.653, y: 0.644, side: 'left' },
  taif: { x: 0.746, y: 0.67, side: 'right' },
  habasha: { x: 0.568, y: 0.94, side: 'left' },
}

const DOT = 18
const HIT = 44
const LABEL_W = 92

/**
 * «أين وقعت القصة؟»: a story, and a painted map of the lands of the seerah
 * and the prophets with its places marked and named. Tap where it happened.
 */
export function MapPin({ places, stories, onDone }: { places: Place[]; stories: Story[]; onDone: (o: Outcome) => void }) {
  const { width } = useWindowDimensions()
  const W = Math.min(440, width - 32)
  const H = W * MAP_RATIO

  const [at, setAt] = useState(0)
  const [bad, setBad] = useState<string | null>(null)
  const [good, setGood] = useState<string | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const slip = useSlip()

  const story = stories[at]

  const tap = (id: string) => {
    if (good) return
    const ok = id === story.place
    buzz(ok)
    if (!ok) { setBad(id); setMistakes((m) => m + 1); slip(); return }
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
        <Note text={bad ? 'مش هنا، جرّب مكان تاني' : good ? 'صح' : 'اضغط على المكان اللي حصلت فيه القصة'} tone={bad ? 'bad' : good ? 'good' : 'muted'} />
      </EmberCard>

      {/* Laid out left to right like the painting itself: the app's RTL would mirror every spot. */}
      <View style={[s.mapBox, { width: W, height: H }]}>
        <Image source={MAP} style={{ width: W, height: H }} resizeMode="cover" />
        {places.map((p) => {
          const spot = SPOT[p.id]
          if (!spot) return null
          const px = spot.x * W
          const py = spot.y * H
          const isGood = good === p.id
          const isBad = bad === p.id
          const fill = isGood ? EMBER.good : isBad ? EMBER.bad : '#E8C46E'
          const label =
            spot.side === 'up' ? { left: px - LABEL_W / 2, top: py - DOT - 18, width: LABEL_W, alignItems: 'center' as const }
            : spot.side === 'left' ? { right: W - px + DOT / 2 + 4, top: py - 12, alignItems: 'flex-end' as const }
            : { left: px + DOT / 2 + 4, top: py - 12, alignItems: 'flex-start' as const }
          return (
            <React.Fragment key={p.id}>
              <View pointerEvents="none" style={[s.label, label]}>
                <View style={[s.pill, (isGood || isBad) && { backgroundColor: fill }]}>
                  <Text style={[s.pillTxt, (isGood || isBad) && { color: '#FFFFFF' }]}>{p.name}</Text>
                </View>
              </View>
              {/* A wide, invisible ring around the dot, so a fingertip need not hit it exactly. */}
              <Pressable
                onPress={() => tap(p.id)}
                accessibilityLabel={p.name}
                style={[s.hit, { left: px - HIT / 2, top: py - HIT / 2 }]}
              >
                <View style={[s.dot, { backgroundColor: fill, transform: [{ scale: isGood || isBad ? 1.25 : 1 }] }]} />
              </Pressable>
            </React.Fragment>
          )
        })}
      </View>
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 14, alignItems: 'center' },
  story: { alignSelf: 'stretch', paddingVertical: 20, paddingHorizontal: 16, gap: 8 },
  storyTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 18, lineHeight: 30, textAlign: 'center' },
  src: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, textAlign: 'center' },
  // The painting as a white-edged card, like every board here.
  mapBox: { borderRadius: 22, overflow: 'hidden', direction: 'ltr', backgroundColor: '#FFFFFF', shadowColor: '#5A4520', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  label: { position: 'absolute' },
  pill: {
    paddingHorizontal: 8, paddingVertical: 1, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.94)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(150,120,70,0.4)',
  },
  pillTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 12.5, color: EMBER.text },
  hit: { position: 'absolute', width: HIT, height: HIT, alignItems: 'center', justifyContent: 'center' },
  dot: {
    width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 2.5, borderColor: '#FFFFFF',
    shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 4,
  },
}))
