import React, { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { SURAH_NAMES } from '@/api'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { joinRuns, tajweedRanges, type TajweedSeg } from '@/tajweed'
import type { TajweedExample as Example } from '@/tajweedLessons'
import AYAT from '../../assets/tajweed-ayat.json'

const TEXTS = AYAT as Record<string, string>

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The ayah cut into runs where only the example's spot is marked (`r: 'x'`):
 * the letters of its rule's colour inside its words, or the words whole for
 * a rule the coloured mushaf leaves black. Everything else reads plain, so
 * the eye goes to the one thing the ear is listening for.
 */
export function exampleSegs(e: Example): TajweedSeg[] {
  const text = TEXTS[`${e.s}:${e.a}`] ?? ''
  const L = text.length
  const codes: (string | null)[] = new Array(L).fill(null)
  if (e.code) {
    for (const [fromEnd, len, code] of tajweedRanges(e.s, e.a)) {
      const start = L - fromEnd
      for (let i = Math.max(0, start); i < Math.min(L, start + len); i++) codes[i] = code
    }
  }
  const want = new Set(e.words)
  const segs: TajweedSeg[] = []
  let word = 0
  for (let i = 0; i < L; i++) {
    const ch = text[i]
    const lit = ch !== ' ' && want.has(word) && (!e.code || codes[i] === e.code)
    if (ch === ' ') word++
    const r = lit ? 'x' : undefined
    const last = segs[segs.length - 1]
    if (last && last.r === r) last.t += ch
    else segs.push({ t: ch, r })
  }
  return joinRuns(segs)
}

/**
 * One example of a lesson on the mushaf's paper: the ayah with its spot lit
 * in the rule's colour, what to listen for, and Al-Husary reciting it — once,
 * or three times over to catch it.
 */
export function TajweedExampleCard({
  example, ink, playing, rep, times, onPlay, onRepeat, onStop,
}: {
  example: Example
  /** The rule's colour on this paper. */
  ink: string
  playing: boolean
  rep: number
  times: number
  onPlay: () => void
  onRepeat: () => void
  onStop: () => void
}) {
  const { colors, typography, radius } = useTokens()
  const segs = useMemo(() => exampleSegs(example), [example])
  const size = typography.quranDefault

  return (
    <View
      style={[
        s.card,
        {
          backgroundColor: colors.quranPaper,
          borderColor: playing ? colors.borderControl : colors.quranPaperBorder,
          borderRadius: radius.card,
        },
      ]}
    >
      <Text
        style={[s.ayah, { color: colors.quranText, fontFamily: typography.arabicQuran, fontSize: size, lineHeight: size * 1.9 }]}
      >
        {segs.map((x, i) =>
          x.r ? (
            <Text key={i} style={{ color: ink, fontFamily: typography.arabicQuran }}>{x.t}</Text>
          ) : (
            x.t
          ),
        )}
        <Text style={{ color: colors.quranOrnament }}>{` ﴿${toArabicNum(example.a)}﴾`}</Text>
      </Text>

      <View style={[s.noteRow, { borderTopColor: colors.border }]}>
        <View style={[s.dot, { backgroundColor: ink }]} />
        <Text style={[s.note, { color: colors.textPrimary, fontSize: typography.body }]}>{example.note}</Text>
      </View>

      <View style={s.foot}>
        <Text style={[s.where, { color: colors.textSecondary, fontSize: typography.caption }]}>
          سورة {SURAH_NAMES[example.s] ?? toArabicNum(example.s)} · آية {toArabicNum(example.a)}
        </Text>
        <View style={s.btns}>
          <PressableScale
            onPress={playing ? onStop : onRepeat}
            haptic="Light"
            scaleTo={0.9}
            accessibilityLabel={playing ? 'إيقاف' : 'اسمعها ٣ مرات'}
          >
            <View style={[s.btn, { borderColor: colors.borderControl, borderRadius: radius.full }]}>
              <Icon name="repeat" size={15} color={colors.textPrimary} />
              <Text style={[s.btnTxt, { color: colors.textPrimary }]}>
                {playing && times > 1 ? `${toArabicNum(rep)} من ${toArabicNum(times)}` : '٣×'}
              </Text>
            </View>
          </PressableScale>
          <PressableScale
            onPress={playing ? onStop : onPlay}
            haptic="Light"
            scaleTo={0.9}
            accessibilityLabel={playing ? 'إيقاف' : 'اسمعها بصوت الحصري'}
          >
            <View
              style={[
                s.btn,
                {
                  backgroundColor: playing ? alpha(colors.primary, 0.16) : 'transparent',
                  borderColor: colors.borderControl,
                  borderRadius: radius.full,
                },
              ]}
            >
              <Icon name={playing ? 'pause' : 'headphones'} size={15} color={colors.primary} />
              <Text style={[s.btnTxt, { color: colors.primary }]}>{playing ? 'إيقاف' : 'اسمع'}</Text>
            </View>
          </PressableScale>
        </View>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  card: { borderWidth: 1, padding: 16, gap: 10 },
  ayah: { textAlign: 'center', writingDirection: 'rtl' },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  dot: { width: 8, height: 8, borderRadius: 4 },
  note: { flex: 1, textAlign: 'start', lineHeight: 24 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  where: { flexShrink: 1, textAlign: 'start' },
  btns: { flexDirection: 'row', gap: 8 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, paddingHorizontal: 12, height: 36 },
  btnTxt: { fontSize: 13, fontWeight: '700' },
})
