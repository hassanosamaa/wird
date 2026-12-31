import React, { useRef, useState } from 'react'
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Icon } from '@/components/Icons'
import { Btn, JourneyPage, Pane, Small, Title } from '@/components/journey/kit'
import { PressableScale } from '@/components/PressableScale'
import { useHabibEpisodes } from '@/habibAudio'
import { HABIB_ART } from '@/libraryArt'
import { toArabicNum } from '@/memorizeMap'
import { learnedPoints, useHabibLearned } from '@/store/habibLearned'
import { useTokens } from '@/theme/ThemeProvider'

interface Point { id: number; text: string }

/**
 * «اتعلمت إيه؟»: what the listener takes from one episode of «الحبيب… كأنك
 * تراه», in their own words, one point under another.
 */
export default function HabibLessonScreen() {
  const { slug = '' } = useLocalSearchParams<{ slug: string }>()
  const episode = useHabibEpisodes().items.find((it) => it.slug === slug)
  const saved = useHabibLearned((s) => s.words[slug] ?? '')
  const write = useHabibLearned((s) => s.write)
  const nextId = useRef(0)
  const point = (text = ''): Point => ({ id: nextId.current++, text })
  // As typed: the store drops blank points, which must not fight the keyboard.
  const [points, setPoints] = useState<Point[]>(() => {
    const kept = learnedPoints(saved).map(point)
    return kept.length ? kept : [point()]
  })
  // The point just added, which takes the keyboard as it appears.
  const [fresh, setFresh] = useState<number | null>(null)

  const keep = (list: Point[]) => {
    setPoints(list.length ? list : [point()])
    write(slug, learnedPoints(list.map((p) => p.text).join('\n')).join('\n'))
  }

  /** A new empty point after `id`, or at the end. Other empty ones go, so there is never a pile of them. */
  const add = (id?: number) => {
    const list = points.filter((p) => p.id === id || p.text.trim())
    const at = list.findIndex((p) => p.id === id)
    const added = point()
    list.splice(at < 0 ? list.length : at + 1, 0, added)
    setFresh(added.id)
    keep(list)
  }

  const change = (id: number, text: string) => {
    // Pasted lines become points of their own.
    const [first, ...more] = text.split(/\r?\n/)
    const added = more.map((t) => point(t))
    if (added.length) setFresh(added[added.length - 1].id)
    keep(points.flatMap((p) => (p.id === id ? [{ id, text: first }, ...added] : [p])))
  }

  const written = points.some((p) => p.text.trim())

  return (
    <JourneyPage
      cover={HABIB_ART}
      title="اتعلمت إيه؟"
      meta={episode ? `الحلقة ${toArabicNum(episode.order)} · ${episode.title}` : ''}
    >
      <Pane>
        <Title>إيه اللي خرجت بيه من الحلقة؟</Title>
        {points.map((p, i) => (
          <PointRow
            key={p.id}
            n={i + 1}
            text={p.text}
            placeholder={i === 0 ? 'مثلًا: الصبر' : 'حاجة كمان…'}
            autoFocus={p.id === fresh}
            onChange={(t) => change(p.id, t)}
            onEnter={() => { if (p.text.trim()) add(p.id) }}
            onDelete={points.length > 1 || p.text ? () => keep(points.filter((x) => x.id !== p.id)) : undefined}
          />
        ))}
        <Btn icon="plus" label="ضيف حاجة كمان" onPress={() => add()} disabled={!written} />
        <Small>{written ? 'اتحفظ على موبايلك، وتقدر ترجع تعدّله في أي وقت.' : 'اكتب كل حاجة في سطر، وهتتحفظ لوحدها على موبايلك.'}</Small>
      </Pane>
    </JourneyPage>
  )
}

/** One point: its dash, its words, and a way to take it off. */
function PointRow({ n, text, placeholder, autoFocus, onChange, onEnter, onDelete }: {
  n: number; text: string; placeholder: string; autoFocus: boolean
  onChange: (t: string) => void; onEnter: () => void; onDelete?: () => void
}) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    <View style={[s.row, { gap: spacing.sm }]}>
      <Text style={{ color: colors.primary, fontFamily: typography.arabicUIBold, fontSize: typography.bodyLarge }}>-</Text>
      <View style={s.grow}>
        <TextInput
          value={text}
          onChangeText={onChange}
          onSubmitEditing={onEnter}
          // Long words wrap, while Enter still goes to the next point.
          multiline
          submitBehavior="submit"
          returnKeyType="next"
          scrollEnabled={false}
          autoFocus={autoFocus}
          maxLength={2000}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={`الفايدة ${toArabicNum(n)}`}
          // Right, not start: see SearchField.
          textAlign="right"
          textAlignVertical="center"
          underlineColorAndroid="transparent"
          style={[
            s.input,
            { borderRadius: radius.lg, borderColor: colors.borderControl, color: colors.textPrimary, fontSize: typography.body, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
          ]}
        />
      </View>
      {onDelete ? (
        <PressableScale onPress={onDelete} scaleTo={0.9} accessibilityLabel={`امسح الفايدة ${toArabicNum(n)}`}>
          <View style={s.del}><Icon name="x" size={typography.body} color={colors.textSecondary} /></View>
        </PressableScale>
      ) : null}
    </View>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  input: { borderWidth: 1, minHeight: 48, writingDirection: 'rtl' },
  del: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
