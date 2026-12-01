import React, { useState } from 'react'
import {
  ActivityIndicator, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import type { SimpleExplanation } from '@/services/simpleTafsir'
import type { EasyAyah } from '@/services/easyTafsir'
import type { TafsirStyle } from '@/store/quran'

export interface FooterContent {
  title: string
  subtitle?: string
  body: string
  loading: boolean
  /** Set when the simple tafsir answered: shown as sections instead of `body`. */
  explanation?: SimpleExplanation
  /** Set when the very simple tafsir answered. */
  easy?: EasyAyah
}

interface Props {
  content: FooterContent
  onClose: () => void
  /** Lifted above the global player bar when one is on screen. */
  bottomOffset?: number
  /** The tafsir showing; it also sizes the panel. */
  tafsirStyle?: TafsirStyle
  /** Given, the panel shows the three tafsirs as tabs and switches on a tap. */
  onTafsirStyle?: (next: TafsirStyle) => void
}

/** The tabs, plainest first — the same three the reader menu offers. */
const TAFSIR_TABS: { key: TafsirStyle; label: string }[] = [
  { key: 'easy', label: 'سهل جدًا' },
  { key: 'simple', label: 'مبسّط' },
  { key: 'muyassar', label: 'الميسّر' },
]

/**
 * A panel docked to the bottom of the reader for whatever an ayah action
 * produced — tafsir, for now.
 *
 * It takes a share of the screen rather than covering it, so the ayah it
 * explains stays in view above. Its height is capped and the text scrolls,
 * since a tafsir can run long.
 */
export function AyahFooter({ content, onClose, bottomOffset = 0, tafsirStyle, onTafsirStyle }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const { height: screenH } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  return (
    <View
      style={[
        s.panel,
        {
          bottom: bottomOffset,
          // With the tabs, one height for all three, so switching does not jump.
          maxHeight: screenH * (onTafsirStyle ? 0.6 : tafsirStyle === 'muyassar' ? 0.42 : 0.58),
          backgroundColor: colors.surfaceSolid,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom + 12,
          ...shadows.lg,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
        },
      ]}
    >
      <View style={s.head}>
        <View style={s.headText}>
          <Text
            style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
          >
            {content.title}
          </Text>
          {content.subtitle ? (
            <Text style={[s.subtitle, { color: colors.textSecondary }]}>
              {content.subtitle}
            </Text>
          ) : null}
        </View>

        <PressableScale onPress={onClose} haptic="Light" scaleTo={0.9}>
          <View
            style={[
              s.close,
              {
                backgroundColor: alpha(colors.textSecondary, 0.1),
                borderRadius: radius.md,
              },
            ]}
          >
            <Icon name="x" size={15} color={colors.textPrimary} />
          </View>
        </PressableScale>
      </View>

      {/* The three tafsirs side by side: one tap moves between them on the
          same ayah, instead of going back to the reader menu each time. */}
      {onTafsirStyle && tafsirStyle ? (
        <View style={[s.tabs, { backgroundColor: alpha(colors.textSecondary, 0.08), borderRadius: radius.md }]}>
          {TAFSIR_TABS.map((t) => {
            const on = t.key === tafsirStyle
            return (
              <PressableScale
                key={t.key}
                onPress={() => { if (!on) onTafsirStyle(t.key) }}
                haptic="Light"
                scaleTo={0.96}
                style={s.tabWrap}
              >
                <View
                  style={[
                    s.tab,
                    {
                      borderRadius: radius.md - 3,
                      backgroundColor: on ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[s.tabTxt, { color: on ? colors.textOnPrimary : colors.textSecondary }]}
                  >
                    {t.label}
                  </Text>
                </View>
              </PressableScale>
            )
          })}
        </View>
      ) : null}

      <View style={[s.rule, { backgroundColor: colors.separator }]} />

      {content.loading ? (
        <View style={s.loading}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.bodyWrap}
          showsVerticalScrollIndicator={false}
        >
          {content.easy ? (
            <EasyExplanation data={content.easy} />
          ) : content.explanation ? (
            <Explanation data={content.explanation} />
          ) : (
            <Text style={[s.body, { color: colors.textPrimary }]}>{content.body}</Text>
          )}
        </ScrollView>
      )}
    </View>
  )
}

/**
 * The simple tafsir, as four plain questions: what it means, what the words
 * mean, why these words, and — folded away — the fuller explanation.
 */
export function Explanation({ data }: { data: SimpleExplanation }) {
  const { colors, radius } = useTokens()
  const [full, setFull] = useState(false)

  return (
    <View style={s.sections}>
      {data.meaning ? (
        <Section icon="book" title="المعنى ببساطة">
          <Text style={[s.body, s.big, { color: colors.textPrimary }]}>{data.meaning}</Text>
        </Section>
      ) : null}

      {data.words.length ? (
        <Section icon="search" title="معاني الكلمات">
          {data.words.map((w, i) => {
            const m = /^(﴿[^﴾]*﴾)\s*:?\s*(.*)$/s.exec(w)
            return (
              <Text key={i} style={[s.body, { color: colors.textPrimary }]}>
                {m ? (
                  <>
                    <Text style={{ color: colors.primary, fontWeight: '700' }}>{m[1]}</Text>
                    {'  '}{m[2]}
                  </>
                ) : w}
              </Text>
            )
          })}
        </Section>
      ) : null}

      {data.why.length ? (
        <Section icon="tafsir" title="ليه الكلمة دي بالذات؟">
          {data.why.map((w, i) => (
            <View key={i} style={[s.why, { backgroundColor: alpha(colors.secondary, 0.08), borderRadius: radius.sm }]}>
              <Text style={[s.body, { color: colors.textPrimary }]}>{w}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {data.saadi ? (
        <View>
          <PressableScale onPress={() => setFull((v) => !v)} haptic="Light" scaleTo={0.97}>
            <View style={[s.more, { borderColor: colors.border, borderRadius: radius.md }]}>
              <Text style={[s.moreTxt, { color: colors.primary }]}>
                {full ? 'إخفاء الشرح الكامل' : 'اقرأ الشرح الكامل (السعدي)'}
              </Text>
              <Icon name="chevron" size={14} color={colors.primary} />
            </View>
          </PressableScale>
          {full ? (
            <Text style={[s.body, { color: colors.textPrimary, marginTop: 10 }]}>{data.saadi}</Text>
          ) : null}
        </View>
      ) : null}

      <Text style={[s.credit, { color: colors.textSecondary }]}>
        المصادر: المختصر في التفسير · الميسّر في غريب القرآن · تفسير السعدي
      </Text>
    </View>
  )
}

/** The very simple tafsir: the ayah in everyday words, then its «لمسة». */
export function EasyExplanation({ data }: { data: EasyAyah }) {
  const { colors, radius } = useTokens()
  return (
    <View style={s.sections}>
      <Text style={[s.body, s.easy, { color: colors.textPrimary }]}>{data.t}</Text>

      {data.n ? (
        <View style={[s.touch, { backgroundColor: alpha(colors.secondary, 0.1), borderColor: alpha(colors.secondary, 0.3), borderRadius: radius.md }]}>
          <View style={s.sectionHead}>
            <Icon name="tafsir" size={16} color={colors.secondary} />
            <Text style={[s.sectionTitle, { color: colors.secondary }]}>لمسة: ليه الكلمة دي بالذات؟</Text>
          </View>
          <Text style={[s.body, { color: colors.textPrimary }]}>{data.n}</Text>
        </View>
      ) : null}
    </View>
  )
}

function Section({ icon, title, children }: {
  icon: 'book' | 'search' | 'tafsir'; title: string; children: React.ReactNode
}) {
  const { colors } = useTokens()
  return (
    <View style={s.section}>
      <View style={s.sectionHead}>
        <Icon name={icon} size={16} color={colors.secondary} />
        <Text style={[s.sectionTitle, { color: colors.secondary }]}>{title}</Text>
      </View>
      {children}
    </View>
  )
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', padding: 3, marginHorizontal: 16, marginBottom: 10, gap: 3 },
  tabWrap: { flex: 1 },
  tab: { paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  tabTxt: { fontSize: 13.5, fontWeight: '700' },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
  },
  headText: { flex: 1 },
  title: { fontWeight: '700' },
  subtitle: { fontSize: 11, marginTop: 2 },
  close: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },

  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },

  loading: { paddingVertical: 28, alignItems: 'center' },
  bodyWrap: { paddingHorizontal: 16, paddingTop: 12 },
  body: { fontSize: 14, lineHeight: 26, textAlign: 'start' },
  big: { fontSize: 16, lineHeight: 29 },
  easy: { fontSize: 17, lineHeight: 31 },
  touch: { borderWidth: 1, padding: 12, gap: 6 },

  sections: { gap: 18, paddingBottom: 8 },
  section: { gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionTitle: { fontSize: 13, fontWeight: '800' },
  why: { padding: 10 },
  more: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, paddingVertical: 10,
  },
  moreTxt: { fontSize: 13, fontWeight: '700' },
  credit: { fontSize: 10.5, textAlign: 'center', opacity: 0.8 },
})
