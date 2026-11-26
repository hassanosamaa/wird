import React, { useState } from 'react'
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native'
import { showAlert } from '@/components/AppAlert'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTasbih } from '@/store/tasbih'

interface Props {
  visible: boolean
  onClose: () => void
}

/** The counts people reach for, so the common case is one tap. */
const QUICK_COUNTS = [33, 34, 100, 500, 1000]

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * What is said on the beads, and how many times.
 *
 * Both halves are the reader's: the wording, because a dhikr has more than
 * one accepted form and people hold to the one they were taught, and the
 * count, because thirty-three after prayer and a hundred in the morning are
 * the same words to a different measure.
 */
export function DhikrEditor({ visible, onClose }: Props) {
  const { colors, radius, shadows, typography } = useTokens()
  const insets = useSafeAreaInsets()
  const {
    adhkar, addDhikr, updateDhikr, removeDhikr, moveDhikr, restoreDefaults,
  } = useTasbih()

  const [draft, setDraft] = useState('')
  const [draftCount, setDraftCount] = useState('33')

  const add = () => {
    addDhikr(draft, Number(draftCount) || 33)
    setDraft('')
    setDraftCount('33')
  }

  const confirmRemove = (id: string, text: string) => {
    showAlert(
      'حذف هذا الذكر؟',
      text,
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'حذف', style: 'destructive', onPress: () => removeDhikr(id) },
      ]
    )
  }

  const confirmRestore = () => {
    showAlert(
      'استعادة الأذكار الأصلية؟',
      'ستعود القائمة كما بدأت، وما أضفته سيُحذف.',
      [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'استعادة', style: 'destructive', onPress: restoreDefaults },
      ]
    )
  }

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
              <Icon name="beads" size={18} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text
                style={[s.title, { color: colors.textPrimary, fontSize: typography.subtitle }]}
              >
                أذكارك
              </Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                اكتب الذكر وحدّد عدده
              </Text>
            </View>
          </View>

          <ScrollView
            style={s.body}
            contentContainerStyle={s.bodyContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {adhkar.map((dhikr, index) => (
              <View
                key={dhikr.id}
                style={[
                  s.row,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <View style={s.moves}>
                  <MoveBtn
                    flip
                    disabled={index === 0}
                    onPress={() => moveDhikr(dhikr.id, -1)}
                  />
                  <MoveBtn
                    disabled={index === adhkar.length - 1}
                    onPress={() => moveDhikr(dhikr.id, 1)}
                  />
                </View>

                <View style={s.flex}>
                  <TextInput
                    value={dhikr.text}
                    onChangeText={(text) => updateDhikr(dhikr.id, { text })}
                    style={[
                      s.textInput,
                      { color: colors.textPrimary, fontFamily: typography.arabicQuran },
                    ]}
                    textAlign="right"
                    multiline
                    returnKeyType="done"
                  />
                </View>

                {/* The count sits beside the words, because the two are set
                    together and read together. */}
                <TextInput
                  value={String(dhikr.target)}
                  onChangeText={(text) => {
                    const n = Number(text.replace(/[^0-9]/g, ''))
                    if (n > 0) updateDhikr(dhikr.id, { target: n })
                  }}
                  keyboardType="number-pad"
                  style={[
                    s.countInput,
                    {
                      color: colors.primary,
                      borderColor: colors.border,
                      borderRadius: radius.sm,
                    },
                  ]}
                  textAlign="center"
                  maxLength={5}
                />

                <Pressable
                  onPress={() => confirmRemove(dhikr.id, dhikr.text)}
                  hitSlop={8}
                  style={s.removeBtn}
                >
                  <Icon name="trash" size={16} color={colors.error} />
                </Pressable>
              </View>
            ))}

            {adhkar.length === 0 ? (
              <Text style={[s.empty, { color: colors.textSecondary }]}>
                القائمة فارغة. اكتب أوّل ذكر بالأسفل.
              </Text>
            ) : null}
          </ScrollView>

          {/* ── Adding ─────────────────────────────────────────────────── */}
          <View
            style={[
              s.addRow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="اكتب ذكرًا…"
              placeholderTextColor={colors.textSecondary}
              style={[
                s.textInput,
                { flex: 1, color: colors.textPrimary, fontFamily: typography.arabicQuran },
              ]}
              textAlign="right"
              returnKeyType="done"
              onSubmitEditing={add}
            />
            <TextInput
              value={draftCount}
              onChangeText={(t) => setDraftCount(t.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={[
                s.countInput,
                { color: colors.primary, borderColor: colors.border, borderRadius: radius.sm },
              ]}
              textAlign="center"
              maxLength={5}
            />
            <PressableScale onPress={add} haptic="Light" scaleTo={0.9} disabled={!draft.trim()}>
              <View
                style={[
                  s.addBtn,
                  {
                    backgroundColor: draft.trim() ? colors.primary : colors.border,
                    borderRadius: radius.sm,
                  },
                ]}
              >
                <Icon name="plus" size={16} color={colors.textOnPrimary} />
              </View>
            </PressableScale>
          </View>

          <View style={s.quick}>
            {QUICK_COUNTS.map((n) => (
              <PressableScale
                key={n}
                onPress={() => setDraftCount(String(n))}
                haptic="Light"
                scaleTo={0.94}
              >
                <View
                  style={[
                    s.quickBtn,
                    {
                      borderColor: draftCount === String(n) ? colors.primary : colors.border,
                      backgroundColor: draftCount === String(n)
                        ? alpha(colors.primary, 0.12)
                        : 'transparent',
                      borderRadius: radius.sm,
                    },
                  ]}
                >
                  <Text
                    style={[
                      s.quickText,
                      {
                        color: draftCount === String(n)
                          ? colors.primary
                          : colors.textSecondary,
                      },
                    ]}
                  >
                    {toArabicNum(n)}
                  </Text>
                </View>
              </PressableScale>
            ))}
          </View>

          <View style={s.actions}>
            <PressableScale onPress={confirmRestore} haptic="Light" scaleTo={0.97} style={s.flex}>
              <View style={[s.ghost, { borderColor: colors.border, borderRadius: radius.md }]}>
                <Text style={[s.ghostText, { color: colors.textSecondary }]}>
                  الأذكار الأصلية
                </Text>
              </View>
            </PressableScale>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.97} style={s.flex}>
              <View style={[s.done, { backgroundColor: colors.primary, borderRadius: radius.md }]}>
                <Icon name="check" size={16} color={colors.textOnPrimary} />
                <Text style={[s.doneText, { color: colors.textOnPrimary }]}>تم</Text>
              </View>
            </PressableScale>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function MoveBtn({
  onPress, disabled, flip = false,
}: {
  onPress: () => void
  disabled: boolean
  flip?: boolean
}) {
  const { colors } = useTokens()
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={6} style={s.moveBtn}>
      <View style={{ transform: [{ rotate: flip ? '-90deg' : '90deg' }] }}>
        <Icon
          name="chevron"
          size={13}
          color={disabled ? alpha(colors.textSecondary, 0.3) : colors.textSecondary}
        />
      </View>
    </Pressable>
  )
}

const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', padding: 16, paddingTop: 10, borderWidth, gap: 8 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 11, marginTop: 2, textAlign: 'left' },

  body: { flexGrow: 0, flexShrink: 1 },
  bodyContent: { gap: 8, paddingBottom: 2 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth,
  },
  moves: { gap: 2 },
  moveBtn: { width: 22, height: 18, alignItems: 'center', justifyContent: 'center' },
  textInput: { fontSize: 17, paddingVertical: 10, minHeight: 46, lineHeight: 28 },
  countInput: {
    width: 54,
    minHeight: 38,
    borderWidth,
    fontSize: 14,
    fontWeight: '800',
    paddingVertical: 8,
  },
  removeBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },

  empty: { fontSize: 12, textAlign: 'center', paddingVertical: 20, lineHeight: 19 },

  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth,
    marginTop: 4,
  },
  addBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },

  quick: { flexDirection: 'row', gap: 6, marginTop: 2 },
  quickBtn: {
    borderWidth,
    paddingHorizontal: 14,
    paddingVertical: 7,
    minWidth: 48,
    alignItems: 'center',
  },
  quickText: { fontSize: 13, fontWeight: '700', lineHeight: 18 },

  actions: { flexDirection: 'row', gap: 8, marginTop: 4 },
  ghost: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth,
    minHeight: 48,
    paddingVertical: 13,
  },
  ghostText: { fontSize: 13, fontWeight: '700', lineHeight: 18 },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 48,
    paddingVertical: 13,
  },
  doneText: { fontSize: 15, fontWeight: '700', lineHeight: 20 },
})
