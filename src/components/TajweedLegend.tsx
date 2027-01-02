import React, { useEffect, useRef, useState } from 'react'
import {
  Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TAJWEED_GROUPS } from '@/tajweed'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/**
 * «شرح التجويد» — every rule, its colour and how to read it, in a panel that
 * slides in from the left edge of the mushaf, the way a side menu does, so
 * the page stays half in view behind it.
 */
export function TajweedLegend({ visible, onClose, groups = TAJWEED_GROUPS }: {
  visible: boolean
  onClose: () => void
  /** The rules of the print being read, when its colours are its own. */
  groups?: typeof TAJWEED_GROUPS
}) {
  const { colors, radius, isDark } = useTokens()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const panelW = Math.min(380, Math.round(width * 0.86))
  const x = useRef(new Animated.Value(-panelW)).current
  const [shown, setShown] = useState(visible)

  useEffect(() => {
    if (visible) {
      setShown(true)
      x.setValue(-panelW)
      Animated.timing(x, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start()
    } else if (shown) {
      Animated.timing(x, { toValue: -panelW, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true })
        .start(() => setShown(false))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  const fade = x.interpolate({ inputRange: [-panelW, 0], outputRange: [0, 1], extrapolate: 'clamp' })

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.overlay}>
        {/* Only the dark backdrop closes it: the panel itself is left to scroll. */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
          <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: alpha('#000000', 0.45) }]} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={[
            s.panel,
            {
              width: panelW,
              backgroundColor: colors.surfaceSolid,
              borderTopStartRadius: radius.lg,
              borderBottomStartRadius: radius.lg,
              paddingTop: insets.top + 14,
              paddingBottom: insets.bottom + 14,
              // Translate is physical, unlike start and end: it comes in from the left.
              transform: [{ translateX: x }],
            },
          ]}
        >
          <View style={s.headRow}>
            <View style={[s.headIcon, { backgroundColor: alpha(colors.primary, 0.12), borderRadius: radius.md }]}>
              <Icon name="read" size={18} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text style={[s.title, { color: colors.textPrimary }]}>شرح التجويد</Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>كل حكم: اسمه ولونه وتقراه إزاي</Text>
            </View>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.9} accessibilityLabel="إغلاق">
              <View style={[s.close, { borderColor: colors.borderControl, borderRadius: radius.md }]}>
                <Icon name="x" size={16} color={colors.textPrimary} />
              </View>
            </PressableScale>
          </View>

          <ScrollView
            style={s.body}
            contentContainerStyle={s.bodyIn}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {groups.map((g) => (
              <View key={g.title} style={s.group}>
                <Text style={[s.groupTitle, { color: colors.primary }]}>{g.title}</Text>
                {g.rules.map((r) => (
                  <View key={r.code} style={[s.row, { borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.quranPaper }]}>
                    <View style={[s.swatch, { backgroundColor: isDark ? r.dark : r.light }]} />
                    <View style={s.flex}>
                      <Text style={[s.name, { color: isDark ? r.dark : r.light }]}>{r.name}</Text>
                      <Text style={[s.what, { color: colors.quranText }]}>{r.what}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
            <Text style={[s.note, { color: colors.textSecondary }]}>
              الحركة = زمن فتح الصباع أو قفله تقريبًا. الأرقام دي من رواية حفص عن عاصم.
              {'\n'}عايز تشوف الألوان على الآيات؟ شغّل «التجويد بالألوان» من الخيارات.
            </Text>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1 },
  // Pinned to the physical left: under forced RTL `end` is the left edge.
  panel: { position: 'absolute', top: 0, bottom: 0, end: 0, paddingHorizontal: 14 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  close: { width: 38, height: 38, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 12.5, marginTop: 4, textAlign: 'left' },
  body: { marginTop: 10, flexShrink: 1 },
  bodyIn: { paddingBottom: 12 },
  group: { marginTop: 14, gap: 8 },
  groupTitle: { fontSize: 14, fontWeight: '800', textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: StyleSheet.hairlineWidth },
  swatch: { width: 18, height: 18, borderRadius: 9 },
  name: { fontSize: 15, fontWeight: '800', textAlign: 'left' },
  what: { fontSize: 12.5, lineHeight: 19, marginTop: 2, textAlign: 'left' },
  note: { fontSize: 11.5, lineHeight: 18, marginTop: 14, textAlign: 'left' },
})
