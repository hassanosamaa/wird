import React, { useEffect, useRef, useState } from 'react'
import { AppState, Linking, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { BlurView } from 'expo-blur'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { toArabicNum, type SciBookEntry } from '@/sciences'
import { bookPrice, buyBook, restorePurchases } from '@/sciences/purchase'
import { useBookOwned } from '@/store/sciences'
import { balanceOf, bookItemId, useWallet } from '@/store/wallet'
import { confirmBuy } from '@/wallet/buy'
import { itemOf } from '@/wallet/catalog'
import { BOOK_POINTS } from '@/wallet/config'
import { fmt } from '@/achievements/tracks'
import { VINTAGE_FONTS } from '@/theme/vintage'
import { alpha, darkTheme } from '@/theme/tokens'

/** The app's own dark: the sheet reads the same on the shelf and on a reading page. */
const C = darkTheme.colors

/**
 * A locked chapter of a «علوم شرعية» book: it does not open — this sheet says
 * the book must be bought, and offers three ways: the phone line's balance or
 * a card, both through Google Play, or the points earned in the app.
 *
 * Dark glass in the app's theme: the page frosted behind it under a deep,
 * nearly opaque veil — so nothing behind shows through where blur is not
 * available — a faint light edge and a soft shine along its top.
 */
export function BuyBookSheet({ entry, chapter, onClose }: {
  entry: SciBookEntry
  /** The locked chapter's title; null hides the sheet. */
  chapter: string | null
  onClose: () => void
}) {
  const insets = useSafeAreaInsets()
  const [price, setPrice] = useState<string | null>(null)
  const [busy, setBusy] = useState<'line' | 'card' | 'restore' | null>(null)
  const visible = chapter != null

  // The price as Google Play has it for this country.
  useEffect(() => {
    if (visible && !price) bookPrice(entry).then(setPrice, () => {})
  }, [visible])

  // A Google Play promo code: Play redeems it in its own screen, then the
  // book is read back from the store as the app comes to the front again.
  const [coding, setCoding] = useState(false)
  const [code, setCode] = useState('')
  const redeeming = useRef(false)
  const owned = useBookOwned(entry.id)
  const points = useWallet((w) => balanceOf(w.log))
  useEffect(() => {
    if (visible && owned) onClose()
  }, [visible, owned])
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && redeeming.current) {
        redeeming.current = false
        restorePurchases(true)
      }
    })
    return () => sub.remove()
  }, [])
  const redeem = () => {
    const c = code.replace(/\s+/g, '').toUpperCase()
    if (!c) return
    redeeming.current = true
    Linking.openURL(`https://play.google.com/redeem?code=${encodeURIComponent(c)}`).catch(() => {
      redeeming.current = false
    })
  }

  const run = async (kind: 'line' | 'card' | 'restore') => {
    if (busy) return
    setBusy(kind)
    try {
      if (kind !== 'restore') {
        if (await buyBook(entry)) onClose()
      } else {
        await restorePurchases()
      }
    } finally {
      setBusy(null)
    }
  }

  // The sheet closes itself once the book is owned.
  const payPoints = () => {
    const item = itemOf(bookItemId(entry.id))
    if (item && !busy) confirmBuy(item)
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={s.overlay} onPress={onClose} accessibilityLabel="إغلاق">
        <Pressable style={[s.sheet, { paddingBottom: 18 + insets.bottom }]} onPress={() => {}}>
          <BlurView
            intensity={50}
            tint="dark"
            experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, s.veil]} />
          <LinearGradient
            colors={[alpha('#FFFFFF', 0.1), alpha('#FFFFFF', 0)]}
            style={[StyleSheet.absoluteFill, s.shine]}
            pointerEvents="none"
          />
          <View style={s.grip} />

          <View style={s.head}>
            <View style={s.lock}>
              <Icon name="lock" size={20} color={C.primary} />
            </View>
            <View style={s.flex}>
              <Text style={s.title}>الباب ده مقفول</Text>
              {chapter ? <Text style={s.sub} numberOfLines={1}>«{chapter}»</Text> : null}
            </View>
          </View>

          <Text style={s.body}>
            {`الباب الأول من «${entry.title}» ببلاش. علشان تقرا باقي الأبواب اشتري الكتاب مرة واحدة، فيفتحلك الـ${toArabicNum(entry.chapters)} باب كلهم ويفضلوا معاك من غير نت.`}
          </Text>

          {/* The first two end in Google Play's own screen, where the line or the card is picked. */}
          <View style={s.ways}>
            <Way icon="phone" title="رصيد الخط" note="فودافون أو اتصالات — اختار الخط من شاشة Google Play" price={busy === 'line' ? 'لحظة…' : price} disabled={busy != null} onPress={() => run('line')} />
            <Way icon="card" title="فيزا" note="من شاشة Google Play" price={busy === 'card' ? 'لحظة…' : price} disabled={busy != null} onPress={() => run('card')} />
            <Way icon="trophy" title="نقط" note={`معاك ${fmt(points)} نقطة في محفظتك`} price={`${fmt(BOOK_POINTS)} نقطة`} disabled={busy != null} onPress={payPoints} />
          </View>

          {coding ? (
            <View style={s.codeRow}>
              <TextInput
                value={code}
                onChangeText={setCode}
                placeholder="اكتب الكود"
                placeholderTextColor={C.textSecondary}
                autoCapitalize="characters"
                autoCorrect={false}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={redeem}
                style={s.codeInput}
                accessibilityLabel="كود Google Play"
              />
              <PressableScale onPress={redeem} haptic="Light" scaleTo={0.96} disabled={!code.trim()}>
                <View style={[s.btn, s.ghost, s.codeBtn, !code.trim() && s.dim]}>
                  <Text style={s.btnTxt}>استخدمه</Text>
                </View>
              </PressableScale>
            </View>
          ) : (
            <Pressable onPress={() => setCoding(true)} hitSlop={8} accessibilityRole="button" style={s.codeLink}>
              <Text style={s.codeLinkTxt}>عندك كود؟</Text>
            </Pressable>
          )}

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

/** One way to pay: what it is, a line on it, and its price. */
function Way({ icon, title, note, price, disabled, onPress }: {
  icon: IconName; title: string; note: string; price: string | null; disabled: boolean; onPress: () => void
}) {
  return (
    <PressableScale onPress={onPress} haptic="Medium" scaleTo={0.97} disabled={disabled}>
      <View style={[s.way, disabled && s.dim]}>
        <Icon name={icon} size={22} color={C.primary} />
        <View style={s.flex}>
          <Text style={s.wayTitle}>{title}</Text>
          <Text style={s.wayNote}>{note}</Text>
        </View>
        {price ? <Text style={s.wayPrice}>{price}</Text> : null}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: alpha('#000000', 0.5) },
  sheet: {
    borderTopLeftRadius: 22, borderTopRightRadius: 22,
    borderWidth: 1, borderBottomWidth: 0, borderColor: alpha('#FFFFFF', 0.14),
    overflow: 'hidden',
    paddingHorizontal: 20, paddingTop: 10, gap: 14,
  },
  veil: { backgroundColor: alpha(C.surfaceSolid, 0.92) },
  shine: { height: 60 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', backgroundColor: C.borderStrong },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  lock: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: alpha(C.primary, 0.14), borderWidth: 1, borderColor: alpha(C.primary, 0.35),
  },
  title: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 17, lineHeight: 28, color: C.textPrimary, textAlign: 'left' },
  sub: { fontFamily: VINTAGE_FONTS.ui, fontSize: 13, lineHeight: 20, color: C.textSecondary, textAlign: 'left' },
  body: { fontFamily: VINTAGE_FONTS.amiri, fontSize: 16, lineHeight: 28, color: C.textPrimary, textAlign: 'left', writingDirection: 'rtl' },
  actions: { flexDirection: 'row', gap: 10 },
  btn: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 12 },
  ghost: { borderWidth: 1, borderColor: C.borderControl, backgroundColor: alpha('#FFFFFF', 0.04) },
  dim: { opacity: 0.6 },
  codeLink: { alignSelf: 'center', paddingVertical: 2 },
  codeLinkTxt: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 14, color: C.textSecondary, textDecorationLine: 'underline' },
  codeRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  codeInput: {
    flex: 1, minHeight: 48, borderRadius: 12, paddingHorizontal: 14,
    borderWidth: 1, borderColor: C.borderControl, backgroundColor: alpha('#FFFFFF', 0.04),
    color: C.textPrimary, fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15, letterSpacing: 1, textAlign: 'left',
  },
  codeBtn: { paddingHorizontal: 18 },
  ways: { gap: 10 },
  way: {
    minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: C.borderControl, backgroundColor: alpha('#FFFFFF', 0.05),
  },
  wayTitle: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15, lineHeight: 24, color: C.textPrimary, textAlign: 'left' },
  wayNote: { fontFamily: VINTAGE_FONTS.ui, fontSize: 12.5, lineHeight: 20, color: C.textSecondary, textAlign: 'left' },
  wayPrice: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 14, color: C.primary },
  btnTxt: { fontFamily: VINTAGE_FONTS.uiBold, fontSize: 15, color: C.textPrimary },
})
