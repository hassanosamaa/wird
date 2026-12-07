import React, { useMemo, useRef, useState } from 'react'
import { I18nManager, PanResponder, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { G as EMBER, GameButton, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import { shuffle, type Outcome } from '@/games/worlds'
import { Note, ScrollLock, buzz, toArabicNum, useSlip } from './GameKit'

const SIZE = 8
const FILL = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'
const PAD = 8

type Cell = { r: number; c: number }
interface Placed { word: string; cells: Cell[] }

/**
 * The ways a word may run, each read in the app's own direction: along a
 * row, down a column, and slanting down or up the way a row reads. Never
 * backwards — an Arabic word read from its end is no word at all.
 */
const DIRS: Cell[] = [
  { r: 0, c: 1 },
  { r: 1, c: 0 },
  { r: 1, c: 1 },
  { r: -1, c: 1 },
]

/** Lays the words in, each where it crosses only its own letters. One that will not fit is left out. */
function buildGrid(words: string[]): { grid: string[][]; placed: Placed[] } {
  const grid: string[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(''))
  const placed: Placed[] = []
  for (const word of words) {
    const letters = [...word]
    for (let tries = 0; tries < 300; tries++) {
      const d = DIRS[Math.floor(Math.random() * DIRS.length)]
      const r = Math.floor(Math.random() * SIZE)
      const c = Math.floor(Math.random() * SIZE)
      const cells = letters.map((_, i) => ({ r: r + d.r * i, c: c + d.c * i }))
      if (cells.some((p) => p.r < 0 || p.r >= SIZE || p.c < 0 || p.c >= SIZE)) continue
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
const key = (p: Cell) => `${p.r},${p.c}`

/** From `from` toward `to`, held to one of the eight straight lines and to the board. */
function lineTo(from: Cell, to: Cell): Cell[] {
  const dr = to.r - from.r
  const dc = to.c - from.c
  if (dr === 0 && dc === 0) return [from]
  // The nearest of the eight directions to where the finger went.
  const angle = Math.round(Math.atan2(dr, dc) / (Math.PI / 4)) * (Math.PI / 4)
  const sr = Math.round(Math.sin(angle))
  const sc = Math.round(Math.cos(angle))
  const len = Math.max(Math.abs(dr), Math.abs(dc))
  const out: Cell[] = []
  for (let i = 0; i <= len; i++) {
    const p = { r: from.r + sr * i, c: from.c + sc * i }
    if (p.r < 0 || p.r >= SIZE || p.c < 0 || p.c >= SIZE) break
    out.push(p)
  }
  return out
}

/** A colour for each word found, so crossing words still read apart. */
const FOUND = ['rgba(46,125,79,0.28)', 'rgba(184,137,43,0.32)', 'rgba(52,104,160,0.26)', 'rgba(160,72,52,0.26)', 'rgba(120,80,160,0.26)', 'rgba(36,69,47,0.3)']

/**
 * «صائد الكلمات»: drag across a word's letters, in any of the straight
 * lines, as the word-search games do. The words are not listed — finding
 * them is the game — only how many are left, and each one appears once
 * it is found. One hint a round lights a hidden word's first letter.
 */
export function WordSearch({ words, onDone }: { words: string[]; onDone: (o: Outcome) => void }) {
  const { width } = useWindowDimensions()
  const { grid, placed } = useMemo(() => buildGrid(shuffle(words)), [words])
  const [found, setFound] = useState<string[]>([])
  const [drag, setDrag] = useState<Cell[]>([])
  const [mistakes, setMistakes] = useState(0)
  const slip = useSlip()
  const [miss, setMiss] = useState(false)
  const [hint, setHint] = useState<Cell | null>(null)
  const [hintUsed, setHintUsed] = useState(false)

  const cell = Math.floor(Math.min(44, (width - 32 - PAD * 2 - 4) / SIZE))

  // The latest of these, for the gesture's handlers, which are made once.
  const live = useRef({ found, mistakes, placed, cell })
  live.current = { found, mistakes, placed, cell }
  const origin = useRef<{ x: number; y: number; from: Cell } | null>(null)
  const path = useRef<Cell[]>([])

  /** The square under a point on the board. The rows run right to left in this app. */
  const cellAt = (x: number, y: number): Cell => {
    const size = live.current.cell
    const col = Math.min(SIZE - 1, Math.max(0, Math.floor((x - PAD) / size)))
    const r = Math.min(SIZE - 1, Math.max(0, Math.floor((y - PAD) / size)))
    return { r, c: I18nManager.isRTL ? SIZE - 1 - col : col }
  }

  // The page stays still while the finger is on the board, and scrolls again after.
  const lock = React.useContext(ScrollLock)
  const lockRef = useRef(lock)
  lockRef.current = lock
  const release = () => {
    lockRef.current?.(false)
    const sel = path.current
    path.current = []
    origin.current = null
    setDrag([])
    if (sel.length < 2) return
    const { found: f, mistakes: m, placed: pl } = live.current
    const hit = pl.find((p) => !f.includes(p.word) && p.cells.length === sel.length && (
      p.cells.every((x, i) => same(x, sel[i])) || p.cells.every((x, i) => same(x, sel[sel.length - 1 - i]))
    ))
    buzz(!!hit)
    if (!hit) { setMistakes(m + 1); slip(); setMiss(true); return }
    const now = [...f, hit.word]
    setFound(now)
    setHint(null)
    if (now.length === pl.length) setTimeout(() => onDone({ mistakes: m, correct: pl.length, total: pl.length }), 600)
  }

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onStartShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: (e) => {
        lockRef.current?.(true)
        const { locationX: x, locationY: y } = e.nativeEvent
        const from = cellAt(x, y)
        origin.current = { x, y, from }
        path.current = [from]
        setDrag([from])
        setMiss(false)
      },
      onPanResponderMove: (_e, g) => {
        const o = origin.current
        if (!o) return
        const sel = lineTo(o.from, cellAt(o.x + g.dx, o.y + g.dy))
        const last = path.current[path.current.length - 1]
        if (sel.length !== path.current.length || !same(sel[sel.length - 1], last)) {
          path.current = sel
          setDrag(sel)
        }
      },
      onPanResponderRelease: release,
      onPanResponderTerminate: release,
    }),
  ).current

  const giveHint = () => {
    if (hintUsed) return
    const left = placed.filter((p) => !found.includes(p.word))
    if (!left.length) return
    setHintUsed(true)
    setMistakes((m) => m + 1)
    slip()
    setHint(left[Math.floor(Math.random() * left.length)].cells[0])
  }

  const tint = new Map<string, string>()
  placed.forEach((p) => {
    const at = found.indexOf(p.word)
    if (at >= 0) p.cells.forEach((x) => tint.set(key(x), FOUND[at % FOUND.length]))
  })
  const dragging = new Set(drag.map(key))

  return (
    <View style={s.wrap}>
      {/* How many are found, each found word as a chip in its colour, and what to do. */}
      <EmberCard style={s.status}>
        <Text style={s.count}>لقيت {toArabicNum(found.length)} من {toArabicNum(placed.length)}</Text>
        {found.length ? (
          <View style={s.found}>
            {found.map((w, i) => (
              <View key={w} style={[s.foundChip, { backgroundColor: FOUND[i % FOUND.length] }]}>
                <Text style={s.foundTxt}>{w}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <Note
          text={miss ? 'مش كلمة من الكلمات المستخبية، جرّب تاني' : 'اسحب صباعك على حروف الكلمة: أفقي أو رأسي أو مايل'}
          tone={miss ? 'bad' : 'muted'}
        />
      </EmberCard>

      <EmberCard style={s.board}>
        <View {...pan.panHandlers} style={{ padding: PAD }}>
          {/* The squares take no touches: the board reads the finger itself. */}
          <View pointerEvents="none">
            {grid.map((row, r) => (
              <View key={r} style={s.row}>
                {row.map((ch, c) => {
                  const k = key({ r, c })
                  const on = dragging.has(k)
                  const hinted = hint && same(hint, { r, c })
                  return (
                    <View key={c} style={{ width: cell, height: cell, padding: 2 }}>
                      <View
                        style={[
                          s.cell,
                          {
                            backgroundColor: on ? EMBER.gold : hinted ? 'rgba(201,162,76,0.45)' : tint.get(k) ?? '#FFFDF8',
                            borderColor: on || hinted ? EMBER.gold : 'rgba(150,120,70,0.25)',
                            borderBottomColor: on || hinted ? EMBER.goldDeep : '#E2D3B5',
                          },
                        ]}
                      >
                        <Text style={[s.cellTxt, { fontSize: cell * 0.46, color: on ? '#FFFFFF' : EMBER.text }]}>{ch}</Text>
                      </View>
                    </View>
                  )
                })}
              </View>
            ))}
          </View>
        </View>
      </EmberCard>

      <GameButton
        label="تلميح"
        icon="bulb"
        kind="white"
        badge={hintUsed ? '٠' : '١'}
        onPress={giveHint}
        style={hintUsed ? s.spent : undefined}
      />
    </View>
  )
}

const s = emberSheet((E) => StyleSheet.create({
  wrap: { gap: 14 },
  status: { alignItems: 'center', gap: 10, paddingVertical: 16, paddingHorizontal: 14 },
  count: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17, color: E.text },
  found: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  foundChip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14 },
  foundTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 13, color: E.text },
  board: { alignSelf: 'center' },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8, borderWidth: 1, borderBottomWidth: 3 },
  cellTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold' },
  spent: { opacity: 0.4 },
}))
