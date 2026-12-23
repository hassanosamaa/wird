import React, { useEffect, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { toArabicNum, type SciBookEntry } from '@/sciences'
import { bookPrice, buyBook, restorePurchases } from '@/sciences/purchase'

/**
 * A locked chapter of a «علوم شرعية» book: it does not open — this sheet says
 * the book must be bought, and buys it or restores an earlier purchase.
 */
export function BuyBookSheet({ entry, chapter, onClose }: {
  entry: SciBookEntry
  /** The locked chapter's title; null hides the sheet. */
  chapter: string | null
  onClose: () => void
}) {
  const { colors, radius } = useTokens()
  const insets = useSafeAreaInsets()
  const [price, setPrice] = useState<string | null>(null)
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null)
  const visible = chapter != null

  // The price as Google Play has it for this country.
  useEffect(() => {
    if (visible && !price) bookPrice(entry).then(setPrice, () => {})
  }, [visible])

  const run = async (kind: 'buy' | 'restore') => {
    if (busy) return
    setBusy(kind)
    try {
      if (kind === 'buy') {
        if (await buyBook(entry)) onClose()
      } else {
        await restorePurchases()
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[s.overlay, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel="إغلاق">
        <Pressable
          style={[s.sheet, { backgroundColor: colors.surfaceSolid, paddingBottom: 18 + insets.bottom }]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />

          <View style={s.head}>
            <View style={[s.lock, { backgroundColor: alpha(colors.primary, 0.14) }]}>
              <Icon name="lock" size={20} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text style={[s.title, { color: colors.textPrimary }]}>الباب ده مقفول</Text>
              {chapter ? (
                <Text style={[s.sub, { color: colors.textSecondary }]} numberOfLines={1}>«{chapter}»</Text>
              ) : null}
            </View>
          </View>

          <Text style={[s.body, { color: colors.textPrimary }]}>
            {`الباب الأول من «${entry.title}» ببلاش. علشان تقرا باقي الأبواب لازم تشتري الكتاب مرة واحدة من متجر Google Play، فيفتحلك الـ${toArabicNum(entry.chapters)} باب كلهم ويفضلوا معاك من غير نت.`}
          </Text>

          <PressableScale onPress={() => run('buy')} haptic="Medium" scaleTo={0.97} disabled={busy != null}>
            <View style={[s.btn, { borderRadius: radius.md, backgroundColor: colors.primary, opacity: busy ? 0.6 : 1 }]}>
              <Icon name="lock" size={16} color={colors.textOnPrimary} />
              <Text style={[s.btnTxt, { color: colors.textOnPrimary }]}>
                {busy === 'buy' ? 'لحظة…' : price ? `اشترِ الكتاب · ${price}` : 'اشترِ الكتاب'}
              </Text>
            </View>
          </PressableScale>

          <View style={s.actions}>
            <PressableScale onPress={() => run('restore')} haptic="Light" scaleTo={0.96} style={s.flex} disabled={busy != null}>
              <View style={[s.btn, { borderRadius: radius.md, borderColor: colors.borderControl, borderWidth: 1 }]}>
                <Text style={[s.btnTxt, { color: colors.textPrimary }]}>{busy === 'restore' ? 'لحظة…' : 'استعادة الشراء'}</Text>
              </View>
            </PressableScale>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.96} style={s.flex}>
              <View style={[s.btn, { borderRadius: radius.md, borderColor: colors.borderControl, borderWidth: 1 }]}>
                <Text style={[s.btnTxt, { color: colors.textPrimary }]}>مش دلوقتي</Text>
              </View>
            </PressableScale>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10, gap: 14 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lock: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 13, marginTop: 2, textAlign: 'left' },
  body: { fontSize: 14.5, lineHeight: 24, textAlign: 'left' },
  actions: { flexDirection: 'row', gap: 10 },
  btn: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12 },
  btnTxt: { fontSize: 15, fontWeight: '800' },
})
