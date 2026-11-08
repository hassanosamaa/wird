import React from 'react'
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { TAJWEED_GROUPS, TAJWEED_STYLES, type TajweedRule } from '@/tajweed'

/**
 * A word that shows the rule at work, in the colour the page would use.
 *
 * Written without the round marks of the rasm — U+06DE to U+06E0 — for the
 * same reason the page drops them: the font leaves them at full size, so a
 * silent alif marked with one arrives as a heavy black circle beside the word
 * rather than a sign above it.
 */
const SAMPLE: Record<TajweedRule, string> = {
  f: 'مِنْ قَبْلُ',
  a: 'مَن يَقُولُ',
  u: 'مِن رَّبِّكَ',
  i: 'مِنۢ بَعْدِ',
  c: 'هُم بِهِۦ',
  w: 'لَهُم مَّا',
  n: 'قَالَ',
  p: 'بِمَآ أُنزِلَ',
  o: 'جَآءَ',
  m: 'ٱلصَّآخَّةُ',
  g: 'إِنَّ',
  q: 'قَدْ',
  d: 'قَد تَّبَيَّنَ',
  b: 'قُل رَّبِّ',
  h: 'ٱلْحَمْدُ',
  l: 'ٱلشَّمْسُ',
  s: 'قَالُوا',
}

interface Props {
  visible: boolean
  onClose: () => void
}

/**
 * What each colour on the page means.
 *
 * Colour alone teaches nothing — a reader who does not already know the rules
 * sees a red letter and learns only that it is red. So every entry carries the
 * name of the rule, a line on what the mouth does, and a word it happens in.
 */
export function TajweedLegend({ visible, onClose }: Props) {
  const { colors, radius, shadows, typography, isDark } = useTokens()
  const insets = useSafeAreaInsets()

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]}
        onPress={onClose}
      >
        <Pressable
          style={[
            s.sheet,
            {
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              paddingBottom: insets.bottom + 14,
              maxHeight: '86%',
              ...shadows.lg,
            },
          ]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />

          <View style={s.head}>
            <View
              style={[
                s.headIcon,
                { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md },
              ]}
            >
              <Icon name="palette" size={18} color={colors.primary} />
            </View>
            <View style={s.headText}>
              <Text
                style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
              >
                مفتاح ألوان التجويد
              </Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                كل لون يدلّك على حكم — اقرأه كما يُنطق
              </Text>
            </View>
          </View>

          <ScrollView
            style={s.scroll}
            contentContainerStyle={s.scrollInner}
            showsVerticalScrollIndicator={false}
          >
            {TAJWEED_GROUPS.map((group) => (
              <View key={group.title} style={s.group}>
                <Text style={[s.groupTitle, { color: colors.textSecondary }]}>
                  {group.title}
                </Text>

                {group.rules.map((rule) => {
                  const style = TAJWEED_STYLES[rule]
                  const ink = isDark ? style.dark : style.light
                  return (
                    <View
                      key={rule}
                      style={[
                        s.row,
                        {
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                          borderRadius: radius.md,
                        },
                      ]}
                    >
                      {/* The sample is the swatch: a colour chip beside a word
                          would make the reader match two things instead of
                          one. */}
                      <Text
                        style={[
                          s.sample,
                          { color: ink, fontFamily: typography.arabicQuran },
                        ]}
                        numberOfLines={1}
                      >
                        {SAMPLE[rule]}
                      </Text>
                      <View style={s.rowText}>
                        <Text style={[s.ruleName, { color: ink }]}>{style.name}</Text>
                        <Text style={[s.ruleHint, { color: colors.textSecondary }]}>
                          {style.hint}
                        </Text>
                      </View>
                    </View>
                  )
                })}
              </View>
            ))}

            <Text style={[s.footnote, { color: colors.textSecondary }]}>
              الألوان من رواية حفص عن عاصم، والنص من مصحف التجويد الملوّن.
              ما لا لون له يُقرأ على أصله.
            </Text>
          </ScrollView>

          <PressableScale onPress={onClose} haptic="Light" scaleTo={0.97}>
            <View style={[s.done, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
              <Icon name="check" size={16} color={colors.textOnPrimary} />
              <Text style={[s.doneText, { color: colors.textOnPrimary }]}>تم</Text>
            </View>
          </PressableScale>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { padding: 16, paddingTop: 10, borderWidth },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1 },
  title: { fontWeight: '800' },
  sub: { fontSize: 11, marginTop: 2 },

  scroll: { flexGrow: 0 },
  scrollInner: { paddingBottom: 6 },

  group: { marginBottom: 14 },
  groupTitle: { fontSize: 11, fontWeight: '700', marginBottom: 7, opacity: 0.85 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    paddingHorizontal: 11,
    borderWidth,
    marginBottom: 6,
  },
  sample: { fontSize: 21, minWidth: 96, textAlign: 'center' },
  rowText: { flex: 1 },
  ruleName: { fontSize: 14, fontWeight: '800' },
  ruleHint: { fontSize: 11, marginTop: 2, lineHeight: 15 },

  footnote: { fontSize: 10, lineHeight: 16, textAlign: 'center', marginTop: 2 },

  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 14,
    marginTop: 12,
  },
  doneText: { fontSize: 14, fontWeight: '700' },
})
