import React from 'react'
import {
  Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'

interface Props {
  visible: boolean
  options: { id: number; name: string }[]
  selected: number
  onPick: (id: number) => void
  onClose: () => void
}

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * Which recitation the list of reciters is filtered by, as a sheet in the
 * app's own colours rather than the phone's plain dialog. The one in use is
 * marked, and picking closes the sheet.
 */
export function RiwayaSheet({ visible, options, selected, onPick, onClose }: Props) {
  const { colors, radius, shadows } = useTokens()
  const insets = useSafeAreaInsets()
  const win = useWindowDimensions()
  const borderWidth = Platform.OS === 'android' ? StyleSheet.hairlineWidth : 1

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[s.overlay, { backgroundColor: alpha('#000000', 0.55) }]} onPress={onClose}>
        <Pressable
          onPress={() => {}}
          style={[
            s.sheet,
            {
              maxHeight: win.height * 0.75,
              backgroundColor: colors.surfaceSolid,
              borderColor: colors.border,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              paddingBottom: insets.bottom + 12,
              ...shadows.lg,
            },
          ]}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />

          <View style={s.head}>
            <View style={[s.headIcon, { backgroundColor: alpha(colors.primary, 0.14), borderRadius: radius.md }]}>
              <Icon name="book" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.title, { color: colors.textPrimary }]}>القراءة</Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                {toArabicNum(options.length)} رواية · اختر ما تسمع به
              </Text>
            </View>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.88} accessibilityLabel="إغلاق">
              <View style={[s.close, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth }]}>
                <Icon name="x" size={16} color={colors.textSecondary} />
              </View>
            </PressableScale>
          </View>

          <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
            {options.map((o) => {
              const on = o.id === selected
              return (
                <PressableScale
                  key={o.id}
                  onPress={() => { onPick(o.id); onClose() }}
                  haptic="Light"
                  scaleTo={0.98}
                >
                  <View
                    style={[
                      s.row,
                      {
                        borderRadius: radius.lg,
                        borderWidth,
                        borderColor: on ? alpha(colors.primary, 0.5) : colors.border,
                        backgroundColor: on ? alpha(colors.primary, 0.12) : colors.surface,
                      },
                    ]}
                  >
                    <View
                      style={[
                        s.dot,
                        {
                          borderColor: on ? colors.primary : colors.textSecondary,
                          backgroundColor: on ? colors.primary : 'transparent',
                        },
                      ]}
                    >
                      {on ? <Icon name="check" size={12} color={colors.textOnPrimary} /> : null}
                    </View>
                    <Text
                      style={[s.name, { color: on ? colors.primary : colors.textPrimary }]}
                      numberOfLines={2}
                    >
                      {o.name}
                    </Text>
                  </View>
                </PressableScale>
              )
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderWidth: StyleSheet.hairlineWidth, borderBottomWidth: 0, paddingTop: 8 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 14 },
  headIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 12, marginTop: 2, textAlign: 'left' },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 16, paddingBottom: 6, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  name: { flex: 1, fontSize: 15, fontWeight: '700', textAlign: 'left' },
})
