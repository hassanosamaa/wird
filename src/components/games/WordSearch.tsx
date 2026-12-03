import React, { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { EMBER, EmberCard, emberSheet } from '@/components/EmberTheme'
import { shuffle, type Outcome } from '@/games/worlds'
import { Note, buzz } from './GameKit'

const SIZE = 8
const FILL = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'

type Cell = { r: number; c: number }
interface Placed { word: string; cells: Cell[] }

/**
 * Lays the words into a square: along a row (read from the right, as the
 * grid itself runs right to left in the app) or down a column, never over a
 * different letter. A word that will not fit after many tries is left out.
 */
function buildGrid(words: string[]): { grid: string[][]; placed: Placed[] } {
  const grid: string[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(''))
  const placed: Placed[] = []
  for (const word of words) {
    const letters = [...word]
    for (let tries = 0; tries < 200; tries++) {
      const down = Math.random() < 0.45
      const r = Math.floor(Math.random() * (down ? SIZE - letters.length + 1 : SIZE))
      const c = Math.floor(Math.random() * (down ? SIZE : SIZE - letters.length + 1))
      const cells = letters.map((_, i) => (down ? { r: r + i, c } : { r, c: c + i }))
      if (cells.some((p, i) => grid[p.r][p.c] && grid[p.r][p.c] !== letters[i])) continue
      cells.forEach((p, i) => { grid[p.r][p.c] = letters[i] })
      placed.push({ word, cells })
      break
    }
  }
  for (const row of grid) for (let c = 0; c < SIZE; c++) if (!row[c]) row[c] = FILL[Math.floor(Math.random() * FILL.length)]
  return { grid, placed }
}

const same = (a: Cell, b: Cell) => a.r === b.r && a.c === b.c

/**
 * «صائد الكلمات»: tap a word's first letter, then its last. Right, and it
 * stays lit; wrong, and it counts a slip.
 */
export function WordSearch({ words, onDone }: { words: string[]; onDone: (o: Outcome) => void }) {
  const { width } = useWindowDimensions()
  const { grid, placed } = useMemo(() => buildGrid(shuffle(words)), [words])
  const [start, setStart] = useState<Cell | null>(null)
  const [found, setFound] = useState<string[]>([])
  const [mistakes, setMistakes] = useState(0)
  const [miss, setMiss] = useState(false)

  const cellSize = Math.floor(Math.min(46, (width - 64) / SIZE))

  const tap = (cell: Cell) => {
    setMiss(false)
    if (!start) { setStart(cell); return }
    if (same(start, cell)) { setStart(null); return }
    const hit = placed.find((p) => !found.includes(p.word) && (
      (same(p.cells[0], start) && same(p.cells[p.cells.length - 1], cell)) ||
      (same(p.cells[0], cell) && same(p.cells[p.cells.length - 1], start))
    ))
    setStart(null)
    buzz(!!hit)
    if (!hit) { setMistakes((m) => m + 1); setMiss(true); return }
    const now = [...found, hit.word]
    setFound(now)
    if (now.length === placed.length) setTimeout(() => onDone({ mistakes, correct: placed.length, total: placed.length }), 500)
  }

  const lit = (cell: Cell) => placed.some((p) => found.includes(p.word) && p.cells.some((x) => same(x, cell)))

  return (
    <View style={s.wrap}>
      <View style={s.words}>
        {placed.map((p) => {
          const done = found.includes(p.word)
          return (
            <View key={p.word} style={[s.word, { backgroundColor: done ? EMBER.goldSoft : EMBER.wash, borderColor: done ? EMBER.gold : 'transparent' }]}>
              <Text style={[s.wordTxt, { color: done ? EMBER.gold : EMBER.text, textDecorationLine: done ? 'line-through' : 'none' }]}>{p.word}</Text>
            </View>
          )
        })}
      </View>
      <EmberCard style={s.board}>
        {grid.map((row, r) => (
          <View key={r} style={s.row}>
            {row.map((ch, c) => {
              const on = lit({ r, c })
              const first = start && same(start, { r, c })
              return (
                <Pressable key={c} onPress={() => tap({ r, c })} accessibilityLabel={ch}>
                  <View
                    style={[
                      s.cell,
                      {
                        width: cellSize, height: cellSize,
                        backgroundColor: first ? EMBER.gold : on ? EMBER.goldSoft : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[s.cellTxt, { fontSize: cellSize * 0.5, color: first ? EMBER.onGold : on ? EMBER.gold : EMBER.text }]}>{ch}</Text>
                  </View>
                </Pressable>
              )
            })}
          </View>
        ))}
      </EmberCard>
      <Note
        text={miss ? 'مش كلمة من القائمة، جرّب تاني' : start ? 'دلوقتي اضغط آخر حرف في الكلمة' : 'اضغط أول حرف في الكلمة، وبعدين آخر حرف'}
        tone={miss ? 'bad' : 'muted'}
      />
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 16 },
  words: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  word: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  wordTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 14 },
  board: { alignSelf: 'center', padding: 8 },
  row: { flexDirection: 'row' },
  cell: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  cellTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold' },
}))
