import React, { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { G as EMBER, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import { shuffle, type Outcome } from '@/games/worlds'
import type { OrderSet } from '@/games/content'
import { Choice, Note, Steps, buzz, toArabicNum, useSlip } from './GameKit'

/**
 * Cards to put in order — surahs as in the mushaf, the prophets by their
 * time, the hijra step by step. Tapped one after another from the first:
 * the right next card takes its number, a wrong one shakes off and counts a
 * slip, so every set ends in its true order.
 */
export function OrderCards({ sets, onDone }: { sets: OrderSet[]; onDone: (o: Outcome) => void }) {
  const [at, setAt] = useState(0)
  const [placed, setPlaced] = useState(0)
  const [wrong, setWrong] = useState<string | null>(null)
  const [mistakes, setMistakes] = useState(0)
  const slip = useSlip()

  const set = sets[at]
  const cards = useMemo(() => shuffle(set.items), [set])

  const tap = (item: string) => {
    const pos = set.items.indexOf(item)
    if (pos < placed) return
    if (pos === placed) {
      buzz(true)
      setWrong(null)
      const now = placed + 1
      setPlaced(now)
      if (now === set.items.length) {
        setTimeout(() => {
          if (at + 1 >= sets.length) onDone({ mistakes, correct: sets.length, total: sets.length })
          else { setAt(at + 1); setPlaced(0) }
        }, 700)
      }
    } else {
      buzz(false)
      setWrong(item)
      setMistakes((m) => m + 1)
      slip()
    }
  }

  return (
    <View style={s.wrap}>
      {sets.length > 1 ? <Steps at={at} of={sets.length} /> : null}
      {/* What to put in order, and the next number wanted — or the source once done. */}
      <EmberCard style={s.board}>
        <Text style={[s.title, { color: EMBER.text }]}>{set.title}</Text>
        <Note
          text={placed === set.items.length ? `المصدر: ${set.source}` : wrong ? 'مش دي اللي عليها الدور' : `اختار رقم ${toArabicNum(placed + 1)}`}
          tone={placed === set.items.length ? 'good' : wrong ? 'bad' : 'muted'}
        />
      </EmberCard>
      <View style={s.list}>
        {cards.map((item) => {
          const pos = set.items.indexOf(item)
          const done = pos < placed
          return (
            <Choice
              key={item}
              label={item}
              sub={done ? toArabicNum(pos + 1) : '؟'}
              onPress={() => tap(item)}
              disabled={done}
              mark={done ? 'picked' : wrong === item ? 'bad' : 'idle'}
            />
          )
        })}
      </View>
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 16 },
  board: { paddingVertical: 20, paddingHorizontal: 16, gap: 10 },
  title: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 19, lineHeight: 30, textAlign: 'center' },
  list: { gap: 10 },
}))
