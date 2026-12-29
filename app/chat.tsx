import React, { useEffect, useRef, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { duration } from '@/animations/motion'
import { BotFace, Thinking } from '@/components/chat/Bot'
import { PLAYER_ROOM } from '@/components/chat/BotFab'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { AyahText } from '@/components/journey/SourceBlock'
import { HeaderAction, Screen, ScreenHeader } from '@/components/ui'
import { warmCorpus } from '@/chat/corpus'
import { MORE, type Part } from '@/chat/engine'
import { useChat, type Turn } from '@/chat/store'
import { usePlayer } from '@/contexts/PlayerContext'
import { toArabicNum } from '@/memorizeMap'
import { useTokens } from '@/theme/ThemeProvider'

/** A text longer than this opens a few lines at a time. */
const LONG = 420
const FOLDED = 7

const keyOf = (t: Turn) => `${t.id}:${t.reply ? 'said' : 'asked'}`

/** «اسأل رفيقك»: ask or tell, and the app's own books answer, with no connection. */
export default function ChatScreen() {
  const { spacing } = useTokens()
  const insets = useSafeAreaInsets()
  const { current } = usePlayer()
  const turns = useChat((s) => s.turns)
  const ask = useChat((s) => s.ask)
  const clear = useChat((s) => s.clear)
  const [text, setText] = useState('')
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const seen = useRef(turns.length ? keyOf(turns[turns.length - 1]) : '')
  const busy = turns.some((t) => !t.reply)

  useEffect(() => { void warmCorpus().catch(() => { /* tried again on asking */ }) }, [])

  const send = (question: string) => {
    if (busy || !question.trim()) return
    setText('')
    void ask(question)
  }
  // A new question goes to the top, its answer reading down from it. Once each: a
  // text unfolded later changes the height too, and must not move the page.
  const settle = (index: number, y: number) => {
    const key = keyOf(turns[index])
    if (index !== turns.length - 1 || key === seen.current) return
    seen.current = key
    scroll.current?.scrollTo({ y: Math.max(0, y - spacing.sm), animated: true })
  }

  return (
    <Screen>
      <ScreenHeader
        title="اسأل رفيقك"
        subtitle="إجابات من كتب التطبيق، من غير نت"
        right={turns.length ? <HeaderAction icon="trash" label="امسح المحادثة" onPress={clear} /> : undefined}
      />
      <KeyboardAvoidingView style={s.fill} behavior="padding">
        <ScrollView
          ref={scroll}
          style={s.fill}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.lg }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <Appear at={0} on={!turns.length}>
            <BotSays text="اتفضل، معاك" />
          </Appear>
          {turns.map((t, i) => (
            <View key={t.id} onLayout={(e) => settle(i, e.nativeEvent.layout.y)}>
              <TurnView turn={t} last={i === turns.length - 1} onAsk={send} />
            </View>
          ))}
        </ScrollView>
        <Composer
          value={text} onChange={setText} onSend={() => send(text)} busy={busy}
          bottom={Math.max(insets.bottom, spacing.sm) + (current ? PLAYER_ROOM : 0)}
        />
      </KeyboardAvoidingView>
    </Screen>
  )
}

function Composer({ value, onChange, onSend, busy, bottom }: {
  value: string; onChange: (t: string) => void; onSend: () => void; busy: boolean; bottom: number
}) {
  const { colors, radius, spacing, typography } = useTokens()
  const off = busy || !value.trim()
  return (
    <View style={[s.composer, { gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: bottom }]}>
      <TextInput
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSend}
        submitBehavior="submit"
        returnKeyType="send"
        placeholder="اكتب سؤالك…"
        placeholderTextColor={colors.textSecondary}
        accessibilityLabel="اكتب سؤالك"
        maxLength={300}
        multiline
        // Right, not start: see SearchField.
        textAlign="right"
        underlineColorAndroid="transparent"
        style={[
          s.field,
          { borderRadius: radius.xl, borderColor: colors.borderControl, backgroundColor: colors.surfaceSolid, color: colors.textPrimary, fontSize: typography.body, paddingHorizontal: spacing.md },
          Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
        ]}
      />
      <PressableScale onPress={onSend} disabled={off} haptic="Light" scaleTo={0.92} accessibilityLabel="ابعت" accessibilityState={{ disabled: off }}>
        <View style={[s.send, { borderRadius: radius.full, backgroundColor: off ? colors.surface2 : colors.primary }]}>
          <Icon name="arrow" size={20} color={off ? colors.textSecondary : colors.textOnPrimary} />
        </View>
      </PressableScale>
    </View>
  )
}

function Chips({ items, onPick }: { items: string[]; onPick: (t: string) => void }) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    <View style={[s.chips, { gap: spacing.sm }]}>
      {items.map((x) => (
        <PressableScale key={x} onPress={() => onPick(x)} haptic="Light" scaleTo={0.95} accessibilityLabel={x}>
          <View style={[s.chip, { borderRadius: radius.full, borderColor: colors.borderControl, paddingHorizontal: spacing.md }]}>
            <Text style={[s.strong, { color: colors.textPrimary, fontSize: typography.body }]}>{x}</Text>
          </View>
        </PressableScale>
      ))}
    </View>
  )
}

/** The bot's own words, in a bubble beside its face. */
function BotSays({ text }: { text: string }) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    <View style={[s.bot, { gap: spacing.sm }]}>
      <BotFace size={40} />
      <View style={[s.shrink, { borderRadius: radius.xl, backgroundColor: colors.surface2, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
        <Text style={[s.text, { color: colors.textPrimary, fontSize: typography.body, lineHeight: 26 }]}>{text}</Text>
      </View>
    </View>
  )
}

function TurnView({ turn, last, onAsk }: { turn: Turn; last: boolean; onAsk: (t: string) => void }) {
  const { colors, radius, spacing, typography } = useTokens()
  const { reply } = turn
  // Only an answer that was waited for comes in piece by piece; one returned to is simply there.
  const [fresh] = useState(!reply)
  // What it says first is said beside its face; the texts after it take the whole width.
  const opens = reply?.parts[0]?.k === 'say' ? reply.parts[0] : null
  const next = reply && last ? [...(reply.more.length ? [MORE] : []), ...reply.next] : []
  return (
    <View style={{ gap: spacing.md }}>
      <View style={[s.asked, { borderRadius: radius.xl, backgroundColor: colors.goldWash, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }]}>
        <Text style={[s.text, { color: colors.textPrimary, fontSize: typography.body, lineHeight: 26 }]}>{turn.asked}</Text>
      </View>
      {opens
        ? <Appear at={0} on={fresh}><BotSays text={opens.text} /></Appear>
        : <View style={[s.bot, { gap: spacing.sm }]}><BotFace size={40} />{reply ? null : <Thinking />}</View>}
      {reply?.parts.map((p, i) => (p === opens ? null : <Appear key={i} at={i} on={fresh}><PartView part={p} /></Appear>))}
      {next.length ? <Appear at={reply!.parts.length} on={fresh}><Chips items={next} onPick={onAsk} /></Appear> : null}
    </View>
  )
}

/** The pieces of an answer, one after another, as if being said. */
function Appear({ at, on, children }: { at: number; on: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotion()
  if (!on || reduced) return <View>{children}</View>
  return <Animated.View entering={FadeInDown.duration(duration.slow).delay(Math.min(at, 6) * 180)}>{children}</Animated.View>
}

function PartView({ part }: { part: Part }) {
  const router = useRouter()
  const { colors, radius, spacing, typography } = useTokens()
  const body = [s.text, { color: colors.textPrimary, fontSize: typography.body, lineHeight: 27 }]
  const small = [s.text, { color: colors.textSecondary, fontSize: typography.caption, lineHeight: 20 }]
  switch (part.k) {
    case 'say':
      return <Text style={body}>{part.text}</Text>
    case 'urgent':
      return (
        <View style={[s.card, { borderRadius: radius.lg, borderColor: colors.error, backgroundColor: colors.surface, padding: spacing.md, gap: spacing.sm }]}>
          <Text accessibilityRole="header" style={[s.text, s.strong, { color: colors.textPrimary, fontSize: typography.bodyLarge, lineHeight: 28 }]}>{part.title}</Text>
          <Text style={body}>{part.text}</Text>
        </View>
      )
    case 'steps':
      return (
        <View style={{ gap: spacing.sm }}>
          {part.items.map((x, i) => (
            <View key={x} style={[s.step, { gap: spacing.sm }]}>
              <Text style={[s.strong, s.count, { color: colors.textSecondary, fontSize: typography.body }]}>{toArabicNum(i + 1)}</Text>
              <Text style={[body, s.fill]}>{x}</Text>
            </View>
          ))}
        </View>
      )
    case 'ayah':
      return (
        <View style={{ gap: spacing.xs }}>
          <AyahText source={part.source} />
          <Cite text={part.source.cite} href={part.source.href} />
        </View>
      )
    case 'explain':
      return (
        <View style={{ gap: spacing.sm }}>
          {part.rows.map((x, i) => <Text key={i} style={body}>{x}</Text>)}
          <Text style={small}>{part.name}</Text>
        </View>
      )
    case 'text':
      return <Passage part={part} />
    case 'link':
      return (
        <PressableScale onPress={() => router.push(part.href as never)} haptic="Light" scaleTo={0.98} accessibilityLabel={`افتح: ${part.title}`}>
          <View style={[s.link, { borderRadius: radius.lg, borderColor: colors.borderControl, paddingHorizontal: spacing.md, gap: spacing.sm }]}>
            <Icon name={part.icon} size={18} color={colors.textSecondary} />
            <Text style={[s.text, s.strong, s.fill, { color: colors.textPrimary, fontSize: typography.body, lineHeight: 24 }]}>{part.title}</Text>
            <Icon name="arrow" size={15} color={colors.textSecondary} />
          </View>
        </PressableScale>
      )
  }
}

/** A text from one of the books, folded while it is long. */
function Passage({ part }: { part: Extract<Part, { k: 'text' }> }) {
  const { colors, radius, spacing, typography } = useTokens()
  const long = part.text.length > LONG
  const [open, setOpen] = useState(false)
  return (
    <View style={[s.card, { borderRadius: radius.lg, borderColor: colors.borderStrong, backgroundColor: colors.surface, padding: spacing.md, gap: spacing.sm }]}>
      {part.title ? <Text style={[s.text, s.strong, { color: colors.textPrimary, fontSize: typography.bodyLarge, lineHeight: 28 }]}>{part.title}</Text> : null}
      <Text
        numberOfLines={long && !open ? FOLDED : undefined}
        style={[s.text, { color: colors.textPrimary, fontFamily: typography.arabicBook, fontSize: typography.bodyLarge, lineHeight: 31 }]}
      >
        {part.text}
      </Text>
      {long ? (
        <PressableScale onPress={() => setOpen(!open)} scaleTo={0.98} accessibilityLabel={open ? 'اقفل النص' : 'كمّل القراءة'}>
          <View style={s.tap}><Text style={[s.text, s.strong, { color: colors.textPrimary, fontSize: typography.body }]}>{open ? 'اقفل النص' : 'كمّل القراءة'}</Text></View>
        </PressableScale>
      ) : null}
      {part.plain ? <Text style={[s.text, { color: colors.textSecondary, fontSize: typography.body, lineHeight: 26 }]}>{part.plain}</Text> : null}
      <Cite text={part.cite} href={part.href} />
    </View>
  )
}

/** Where words are from; pressed, it opens the page that holds them. */
function Cite({ text, href }: { text: string; href?: string }) {
  const router = useRouter()
  const { colors, typography } = useTokens()
  const line = <Text style={[s.text, s.strong, s.shrink, { color: colors.textSecondary, fontSize: typography.caption, lineHeight: 20 }]}>{text}</Text>
  if (!href) return line
  return (
    <PressableScale onPress={() => router.push(href as never)} scaleTo={0.98} accessibilityLabel={`افتح ${text}`}>
      <View style={[s.tap, s.cite]}>{line}<Icon name="arrow" size={12} color={colors.textSecondary} /></View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  text: { textAlign: 'left', writingDirection: 'rtl' },
  strong: { fontWeight: '600' },
  // The reader on the right, the bot on the left: start and end, as the app is laid out from the right.
  asked: { alignSelf: 'flex-start', maxWidth: '85%' },
  bot: { alignSelf: 'flex-end', flexDirection: 'row-reverse', alignItems: 'flex-start', maxWidth: '92%' },
  card: { borderWidth: 1 },
  step: { flexDirection: 'row' },
  count: { minWidth: 18, lineHeight: 27, textAlign: 'center' },
  link: { minHeight: 48, borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  tap: { minHeight: 44, justifyContent: 'center' },
  cite: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { minHeight: 44, borderWidth: 1, justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'flex-end' },
  field: { flex: 1, minHeight: 48, maxHeight: 120, borderWidth: 1, paddingVertical: 12, writingDirection: 'rtl' },
  send: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
})
