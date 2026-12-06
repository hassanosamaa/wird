import React, { useMemo, useState } from 'react'
import { StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native'
import { G as EMBER, GameButton as EmberButton, GameCard as EmberCard, gameSheet as emberSheet } from './GameTheme'
import { plain, type Outcome } from '@/games/worlds'
import type { Clue } from '@/games/content'
import { Choice, Note, buzz, toArabicNum, useSlip } from './GameKit'

interface Laid { clue: Clue; letters: string[]; shown: string[]; r: number; c: number; down: boolean; n: number }

/** The answer's letters as written: one per square, without harakat. */
const shownOf = (answer: string) => [...answer].filter((ch) => /[ء-ي]/.test(ch))
/** The same letters as compared: the alifs, yaa and taa marbuta each read as one. */
const lettersOf = (answer: string) => shownOf(answer).map((ch) => plain(ch))

/**
 * Lays the answers into a crossword. The longest goes across; each after it
 * crosses one already down where they share a letter, without running into
 * or alongside another word. Answers that find no crossing are left out.
 */
function layout(clues: Clue[]): { laid: Laid[]; rows: number; cols: number } {
  const words = [...clues].map((clue) => ({ clue, letters: lettersOf(clue.answer), shown: shownOf(clue.answer) })).sort((a, b) => b.letters.length - a.letters.length)
  const grid = new Map<string, string>()
  const key = (r: number, c: number) => `${r},${c}`
  const laid: Omit<Laid, 'n'>[] = []

  const fits = (letters: string[], r: number, c: number, down: boolean) => {
    let crosses = 0
    for (let i = -1; i <= letters.length; i++) {
      const rr = down ? r + i : r
      const cc = down ? c : c + i
      const at = grid.get(key(rr, cc))
      if (i === -1 || i === letters.length) { if (at) return false; continue }
      if (at) { if (at !== letters[i]) return false; crosses++; continue }
      // No neighbour beside an empty cell, or two words would run together.
      const side1 = down ? grid.get(key(rr, cc - 1)) : grid.get(key(rr - 1, cc))
      const side2 = down ? grid.get(key(rr, cc + 1)) : grid.get(key(rr + 1, cc))
      if (side1 || side2) return false
    }
    return laid.length === 0 || crosses > 0
  }
  const put = (w: { clue: Clue; letters: string[]; shown: string[] }, r: number, c: number, down: boolean) => {
    w.letters.forEach((ch, i) => grid.set(key(down ? r + i : r, down ? c : c + i), ch))
    laid.push({ ...w, r, c, down })
  }

  for (const w of words) {
    if (!laid.length) { put(w, 0, 0, false); continue }
    let done = false
    for (const other of laid) {
      for (let i = 0; i < other.letters.length && !done; i++) {
        for (let j = 0; j < w.letters.length && !done; j++) {
          if (other.letters[i] !== w.letters[j]) continue
          const down = !other.down
          const r = other.down ? other.r + i : other.r - j
          const c = other.down ? other.c - j : other.c + i
          if (fits(w.letters, r, c, down)) { put(w, r, c, down); done = true }
        }
      }
      if (done) break
    }
  }

  const minR = Math.min(...laid.map((l) => l.r))
  const minC = Math.min(...laid.map((l) => l.c))
  const maxR = Math.max(...laid.map((l) => (l.down ? l.r + l.letters.length - 1 : l.r)))
  const maxC = Math.max(...laid.map((l) => (l.down ? l.c : l.c + l.letters.length - 1)))
  // Numbered in reading order: top to bottom, then from the right.
  const sorted = laid
    .map((l) => ({ ...l, r: l.r - minR, c: l.c - minC }))
    .sort((a, b) => a.r - b.r || a.c - b.c)
  return { laid: sorted.map((l, i) => ({ ...l, n: i + 1 })), rows: maxR - minR + 1, cols: maxC - minC + 1 }
}

/**
 * «الكلمات المتقاطعة»: pick a clue, type its answer. A right answer fills
 * its squares; a wrong one counts a slip; «اعرض الإجابة» fills it for two.
 */
export function Crossword({ clues, onDone }: { clues: Clue[]; onDone: (o: Outcome) => void }) {
  const { width } = useWindowDimensions()
  const { laid, rows, cols } = useMemo(() => layout(clues), [clues])
  const [solved, setSolved] = useState<number[]>([])
  const [open, setOpen] = useState<Laid | null>(laid[0] ?? null)
  const [typed, setTyped] = useState('')
  const [mistakes, setMistakes] = useState(0)
  const slip = useSlip()
  const [wrongs, setWrongs] = useState(0)
  const [miss, setMiss] = useState(false)
  const [after, setAfter] = useState<{ word: Laid; next: Laid | null; slips: number } | null>(null)

  const cell = Math.floor(Math.min(40, (width - 56) / Math.max(cols, 1)))

  // Each square: its letter, whether it is shown, and the number that starts there.
  const squares = useMemo(() => {
    const m = new Map<string, { ch: string; owners: number[]; n?: number }>()
    for (const l of laid) {
      l.shown.forEach((ch, i) => {
        const k = `${l.down ? l.r + i : l.r},${l.down ? l.c : l.c + i}`
        const sq = m.get(k) ?? { ch, owners: [] }
        sq.owners.push(l.n)
        if (i === 0) sq.n = sq.n ?? l.n
        m.set(k, sq)
      })
    }
    return m
  }, [laid])

  const finish = (n: number, slips: number) => {
    const now = [...solved, n]
    setSolved(now)
    setTyped('')
    setWrongs(0)
    setMiss(false)
    // Stop on the word just found; «التالي» moves on, to the next word or out of the puzzle.
    setOpen(null)
    setAfter({ word: laid.find((l) => l.n === n)!, next: laid.find((l) => !now.includes(l.n)) ?? null, slips })
  }

  const goOn = () => {
    if (!after) return
    setAfter(null)
    if (after.next) setOpen(after.next)
    else onDone({ mistakes: after.slips, correct: laid.length, total: laid.length })
  }

  const check = () => {
    if (!open || !typed.trim()) return
    const ok = plain(typed).replace(/\s/g, '') === open.letters.join('')
    buzz(ok)
    if (ok) finish(open.n, mistakes)
    else { setMistakes((m) => m + 1); slip(); setWrongs((w) => w + 1); setMiss(true) }
  }

  const reveal = () => {
    if (!open) return
    setMistakes((m) => m + 2)
    slip(2)
    finish(open.n, mistakes + 2)
  }

  return (
    <View style={s.wrap}>
      {/* How many are solved, and what to do. */}
      <EmberCard style={s.status}>
        <Text style={[s.count, { color: EMBER.text }]}>حليت {toArabicNum(solved.length)} من {toArabicNum(laid.length)}</Text>
        <Note text={open ? 'اكتب الكلمة وتحقق' : 'اختار تعريف من تحت عشان تحله'} />
      </EmberCard>
      <EmberCard style={s.board}>
        {Array.from({ length: rows }, (_, r) => (
          <View key={r} style={s.row}>
            {Array.from({ length: cols }, (_, c) => {
              const sq = squares.get(`${r},${c}`)
              if (!sq) return <View key={c} style={{ width: cell, height: cell }} />
              const shown = sq.owners.some((n) => solved.includes(n))
              const active = open && sq.owners.includes(open.n)
              return (
                <View
                  key={c}
                  style={[
                    s.sq,
                    {
                      width: cell - 2, height: cell - 2, margin: 1,
                      backgroundColor: active ? EMBER.goldSoft : shown ? '#FFFFFF' : EMBER.wash2,
                      borderColor: active ? EMBER.gold : 'rgba(150,120,70,0.3)',
                      borderStyle: shown || active ? 'solid' : 'dashed',
                    },
                  ]}
                >
                  {sq.n ? <Text style={[s.num, { color: EMBER.muted }]}>{toArabicNum(sq.n)}</Text> : null}
                  <Text style={[s.sqTxt, { fontSize: cell * 0.5, color: EMBER.text }]}>{shown ? sq.ch : ''}</Text>
                </View>
              )
            })}
          </View>
        ))}
      </EmberCard>

      {after ? (
        <EmberCard style={s.ask}>
          <Text style={[s.clue, { color: EMBER.good }]}>صح: {after.word.shown.join('')}</Text>
          <EmberButton
            label={after.next ? 'التالي' : 'إنهاء'}
            icon={after.next ? 'arrowLeft' : 'check'}
            kind="white"
            onPress={goOn}
          />
        </EmberCard>
      ) : null}

      {open ? (
        <EmberCard style={s.ask}>
          <Text style={[s.clue, { color: EMBER.text }]}>
            {toArabicNum(open.n)}. {open.clue.clue}
          </Text>
          <Text style={[s.len, { color: EMBER.muted }]}>
            {open.down ? 'رأسي' : 'أفقي'} · {toArabicNum(open.letters.length)} حروف
          </Text>
          <TextInput
            value={typed}
            onChangeText={(t) => { setTyped(t); setMiss(false) }}
            onSubmitEditing={check}
            placeholder="اكتب الإجابة"
            placeholderTextColor={EMBER.faint}
            style={[s.input, { color: EMBER.text, borderColor: miss ? EMBER.bad : 'rgba(150,120,70,0.4)', backgroundColor: EMBER.card2 }]}
            autoCorrect={false}
            returnKeyType="done"
          />
          <View style={s.btns}>
            <EmberButton label="تحقق" icon="check" kind="white" onPress={check} style={s.flex} />
            {wrongs >= 2 ? <EmberButton label="اعرض الإجابة" icon="bulb" kind="dark" onPress={reveal} style={s.flex} /> : null}
          </View>
          {miss ? <Note text="مش هي، جرّب تاني" tone="bad" /> : null}
        </EmberCard>
      ) : null}

      <View style={s.clues}>
        {laid.map((l) => (
          <Choice
            key={l.n}
            label={l.clue.clue}
            sub={toArabicNum(l.n)}
            onPress={() => { setAfter(null); setOpen(l); setTyped(''); setMiss(false); setWrongs(0) }}
            disabled={solved.includes(l.n)}
            mark={solved.includes(l.n) ? 'good' : open?.n === l.n ? 'picked' : 'idle'}
          />
        ))}
      </View>
    </View>
  )
}

const s = emberSheet(() => StyleSheet.create({
  wrap: { gap: 14 },
  status: { alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 14 },
  count: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 17, textAlign: 'center' },
  board: { alignSelf: 'center', padding: 10 },
  row: { flexDirection: 'row' },
  sq: { borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  num: { position: 'absolute', top: 1, start: 3, fontSize: 8, fontFamily: 'IBMPlexSansArabic-SemiBold' },
  sqTxt: { fontFamily: 'IBMPlexSansArabic-SemiBold' },
  ask: { padding: 16, gap: 10 },
  clue: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, lineHeight: 26, textAlign: 'left' },
  len: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, textAlign: 'left' },
  input: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 18, textAlign: 'right' },
  btns: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  clues: { gap: 8 },
}))
