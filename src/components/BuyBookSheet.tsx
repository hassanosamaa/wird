import React, { useEffect, useState } from 'react'
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { toArabicNum, type SciBookEntry } from '@/sciences'
import { bookPrice, buyBook, restorePurchases } from '@/sciences/purchase'
import { VINTAGE, VINTAGE_FONTS } from '@/theme/vintage'

/**
 * A locked chapter of a «علوم شرعية» book: it does not open — this sheet says
 * the book must be bought, and buys it or restores an earlier purchase.
 *
 * Glass, as the text-size sheet is: the page frosted behind it, a pale veil,
 * a white edge and a shine along its top.
 */
export function BuyBookSheet({ entry, chapter, onClose }: {
  entry: SciBookEntry
  /** The locked chapter's title; null hides the sheet. */
  chapter: string | null
  onClose: () => void
}) {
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
      <Pressable style={s.overlay} onPress={onClose} accessibilityLabel="إغلاق">
        <Pressable style={[s.sheet, { paddingBottom: 18 + insets.bottom }]} onPress={() => {}}>
          <BlurView
            intensity={40}
            tint="light"
            experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, s.veil]} />
          <LinearGradient
            colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']}
            style={[StyleSheet.absoluteFill, s.shine]}
            pointerEvents="none"
          />
          <View style={s.grip} />

          <View style={s.head}>
            <View style={s.lock}>
              <Icon name="lock" size={20} color={VINTAGE.heading} />
            </View>
            <View style={s.flex}>
              <Text style={s.title}>الباب ده مقفول</Text>
              {chapter ? <Text style={s.sub} numberOfLines={1}>«{chapter}»</Text> : null}
            </View>
          </View>

          <Text style={s.body}>
            {`الباب الأول من «${entry.title}» ببلاش. علشان تقرا باقي الأبواب لازم تشتري الكتاب مرة واحدة من متجر Google Play، فيفتحلك الـ${toArabicNum(entry.chapters)} باب كلهم ويفضلوا معاك من غير نت.`}
          </Text>

          <PressableScale onPress={() => run('buy')} haptic="Medium" scaleTo={0.97} disabled={busy != null}>
            <View style={[s.btn, s.main, busy ? s.dim : null]}>
              <Icon name="lock" size={16} color="#FFFFFF" />
              <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>
                {busy === 'buy' ? 'لحظة…' : price ? `اشترِ الكتاب · ${price}` : 'اشترِ الكتاب'}
              </Text>
            </View>
          </PressableScale>

          <View style={s.actions}>
            <PressableScale onPress={() => run('restore')} haptic="Light" scaleTo={0.96} style={s.flex} disabled={busy != null}>
              <View style={[s.btn, s.ghost]}>
                <Text style={s.btnTxt}>{busy === 'restore' ? 'لحظة…' : 'استعادة الشراء'}</Text>
              </View>
            </PressableScale>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.96} style={s.flex}>
              <View style={[s.btn, s.ghost]}>
                <Text style={s.btnTxt}>مش دلوقتي</Text>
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
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(29,37,35,0.25)' },
  sheet: {
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
    borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(255,255,255,0.95)',
    overflow: 'hidden',
    paddingHorizontal: 20, paddingTop: 10, gap: 14,
  },
  veil: { backgroundColor: 'rgba(238,244,241,0.6)' },
  shine: { height: 60 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: VINTAGE.divider },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lock: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)',
  },
  title: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 17, lineHeight: 28, color: VINTAGE.heading, textAlign: 'left' },
  sub: { fontFamily: VINTAGE_FONTS.ui, fontSize: 13, lineHeight: 20, color: VINTAGE.muted, textAlign: 'left' },
  body: { fontFamily: VINTAGE_FONTS.amiri, fontSize: 16, lineHeight: 28, color: VINTAGE.ink, textAlign: 'left', writingDirection: 'rtl' },
  actions: { flexDirection: 'row', gap: 10 },
  btn: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12 },
  main: { backgroundColor: VINTAGE.heading },
  ghost: { borderWidth: 1, borderColor: VINTAGE.accent, backgroundColor: 'rgba(255,255,255,0.45)' },
  dim: { opacity: 0.6 },
  btnTxt: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15, color: VINTAGE.heading },
})
