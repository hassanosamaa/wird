import React, { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { G as EMBER, GameButton as EmberButton, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import { shuffle, type Outcome } from '@/games/worlds'
import { Note, Steps, Tile, buzz, useSlip } from './GameKit'

/**
 * «الحروف المتناثرة»: a word's letters, scattered; tapped in order they
 * spell it. A wrong spelling empties the line and counts a slip. One
 * helper letter per word, as word games give it: it places the next letter,
 * costs a slip, and is spent until the next word.
 */
export function Scramble({ words, onDone }: { words: string[]; onDone: (o: Outcome) => void }) {
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<number[]>([])
  const [mistakes, setMistakes] = useState(0)
  const slip = useSlip()
  const [wrong, setWrong] = useState(false)
  const [hintUsed, setHintUsed] = useState(false)

  const word = words[at]
  const letters = useMemo(() => {
    const chars = [...word]
    let mixed = shuffle(chars)
    // Never handed out already in order.
    for (let i = 0; i < 5 && mixed.join('') === word; i++) mixed = shuffle(chars)
    return mixed
  }, [word])

  const built = picked.map((i) => letters[i]).join('')

  const next = (slips: number) => {
    if (at + 1 >= words.length) onDone({ mistakes: slips, correct: words.length, total: words.length })
    else { setAt(at + 1); setPicked([]); setWrong(false); setHintUsed(false) }
  }

  const tap = (i: number) => {
    const now = [...picked, i]
    setPicked(now)
    setWrong(false)
    if (now.length === letters.length) {
      const ok = now.map((k) => letters[k]).join('') === word
      buzz(ok)
      if (ok) setTimeout(() => next(mistakes), 450)
      else { setMistakes((m) => m + 1); slip(); setWrong(true); setTimeout(() => setPicked([]), 500) }
    }
  }

  const hint = () => {
    if (hintUsed) return
    // The letters already right stay; the next one is placed.
    let keep = 0
    while (keep < picked.length && letters[picked[keep]] === word[keep]) keep++
    const base = picked.slice(0, keep)
    const want = word[keep]
    const idx = letters.findIndex((l, k) => l === want && !base.includes(k))
    if (idx < 0) return
    setHintUsed(true)
    setMistakes((m) => m + 1)
    slip()
    const now = [...base, idx]
    setPicked(now)
    if (now.length === letters.length) { buzz(true); setTimeout(() => next(mistakes + 1), 450) }
  }

  return (
    <View style={s.wrap}>
      <Steps at={at} of={words.length} />
      <EmberCard style={s.board}>
        <View style={s.slots}>
          {[...word].map((_, i) => (
            <View key={i} style={[s.slot, { borderColor: wrong ? EMBER.bad : i < built.length ? EMBER.gold : EMBER.border }]} />
          ))}
        </View>
        <Text style={[s.built, { color: wrong ? EMBER.bad : EMBER.text }]}>{built || ' '}</Text>
      </EmberCard>
      <View style={s.tiles}>
        {letters.map((l, i) => (
          <Tile key={`${word}-${i}`} letter={l} used={picked.includes(i)} onPress={() => tap(i)} />
        ))}
      </View>
      <Note text={wrong ? 'مش هي، جرّب تاني' : 'اضغط الحروف بالترتيب'} tone={wrong ? 'bad' : 'muted'} />
      <View style={s.row}>
        <EmberButton label="امسح" icon="x" kind="dark" onPress={() => setPicked([])} style={s.flex} />
        <EmberButton
          label={hintUsed ? 'استخدمت المساعدة' : 'حرف مساعد · مرة واحدة'}
          icon="search"
          kind="dark"
          onPress={hint}
          style={[s.flex, hintUsed && s.spent]}
        />
      </View>
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 18 },
  board: { alignItems: 'center', paddingVertical: 22, gap: 14 },
  slots: { flexDirection: 'row', gap: 6 },
  slot: { width: 26, height: 4, borderRadius: 2, borderWidth: 2 },
  built: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 34, minHeight: 52, textAlign: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  spent: { opacity: 0.4 },
}))
