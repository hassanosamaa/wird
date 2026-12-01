import React, { useEffect, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The stream is 32 kbps: about 0.24 MB a minute. */
const MB_PER_MIN = 0.24

const CHOICES: { minutes: number | null; big: string; unit: string }[] = [
  { minutes: 1, big: '١', unit: 'دقيقة' },
  { minutes: 15, big: '١٥', unit: 'دقيقة' },
  { minutes: 30, big: '٣٠', unit: 'دقيقة' },
  { minutes: 60, big: '١', unit: 'ساعة' },
  { minutes: 120, big: '٢', unit: 'ساعتين' },
  { minutes: null, big: '∞', unit: 'لحد ما أوقفه' },
]

/** «هيخلص الساعة ٨:٣٥ م» — when a recording started now would end. */
function endsLabel(minutes: number | null): string {
  if (minutes == null) return 'هيفضل يسجّل لحد ما تدوس إيقاف'
  const d = new Date(Date.now() + minutes * 60_000)
  const h = d.getHours()
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `هيخلص الساعة ${toArabicNum(h12)}:${toArabicNum(String(d.getMinutes()).padStart(2, '0'))} ${h < 12 ? 'ص' : 'م'}`
}

function sizeOf(minutes: number | null): string {
  if (minutes == null) return 'على حسب المدة'
  const mb = minutes * MB_PER_MIN
  return mb < 1 ? 'أقل من ١ ميجا' : `حوالي ${toArabicNum(Math.round(mb))} ميجا`
}

/**
 * Choosing how long to record إذاعة القرآن الكريم: big tiles for the length,
 * each with what it will take on the phone, then one clear button to start.
 */
export function RecordSheet({ visible, onClose, onStart }: {
  visible: boolean
  onClose: () => void
  onStart: (minutes: number | null) => void
}) {
  const { colors, radius } = useTokens()
  const insets = useSafeAreaInsets()
  const [chosen, setChosen] = useState<number | null>(60)

  // Opens on an hour each time — the usual choice.
  useEffect(() => { if (visible) setChosen(60) }, [visible])

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[s.overlay, { backgroundColor: colors.overlay }]} onPress={onClose}>
        <Pressable
          style={[s.sheet, { backgroundColor: colors.surfaceSolid, paddingBottom: 18 + insets.bottom }]}
          onPress={() => {}}
        >
          <View style={[s.grip, { backgroundColor: colors.border }]} />

          <View style={s.head}>
            <View style={[s.recDot, { backgroundColor: alpha(colors.error, 0.14) }]}>
              <Icon name="mic" size={20} color={colors.error} />
            </View>
            <View style={s.flex}>
              <Text style={[s.title, { color: colors.textPrimary }]}>تسجيل إذاعة القرآن الكريم</Text>
              <Text style={[s.sub, { color: colors.textSecondary }]}>
                هتتحفظ في «التحميلات» وتسمعها بعد كده من غير نت
              </Text>
            </View>
          </View>

          <Text style={[s.label, { color: colors.textSecondary }]}>تسجّل قد إيه؟</Text>
          <View style={s.grid}>
            {CHOICES.map((c) => {
              const on = c.minutes === chosen
              return (
                <PressableScale
                  key={String(c.minutes)}
                  onPress={() => setChosen(c.minutes)}
                  haptic="Light"
                  scaleTo={0.95}
                  style={s.tileWrap}
                >
                  <View
                    style={[
                      s.tile,
                      {
                        borderRadius: radius.md,
                        borderColor: on ? colors.error : colors.border,
                        backgroundColor: on ? alpha(colors.error, 0.1) : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[s.big, { color: on ? colors.error : colors.textPrimary }]}>{c.big}</Text>
                    <Text style={[s.unit, { color: on ? colors.error : colors.textPrimary }]}>{c.unit}</Text>
                    <Text style={[s.size, { color: colors.textSecondary }]}>{sizeOf(c.minutes)}</Text>
                  </View>
                </PressableScale>
              )
            })}
          </View>

          <View style={s.ends}>
            <Icon name="clock" size={15} color={colors.error} />
            <Text style={[s.endsTxt, { color: colors.error }]}>{endsLabel(chosen)}</Text>
          </View>

          <View style={[s.note, { backgroundColor: alpha(colors.textSecondary, 0.08), borderRadius: radius.md }]}>
            <Icon name="bell" size={14} color={colors.textSecondary} />
            <Text style={[s.noteTxt, { color: colors.textSecondary }]}>
              محتاج نت وهو بيسجّل، وسيب التطبيق مفتوح لحد ما يخلص. مش لازم تشغّل الإذاعة.
            </Text>
          </View>

          <View style={s.actions}>
            <PressableScale onPress={onClose} haptic="Light" scaleTo={0.96} style={s.flex}>
              <View style={[s.btn, { borderRadius: radius.md, borderColor: colors.border, borderWidth: 1 }]}>
                <Text style={[s.btnTxt, { color: colors.textPrimary }]}>إلغاء</Text>
              </View>
            </PressableScale>
            <PressableScale onPress={() => onStart(chosen)} haptic="Medium" scaleTo={0.96} style={s.main}>
              <View style={[s.btn, { borderRadius: radius.md, backgroundColor: colors.error }]}>
                <Icon name="mic" size={16} color="#FFFFFF" />
                <Text style={[s.btnTxt, { color: '#FFFFFF' }]}>ابدأ التسجيل</Text>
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
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10 },
  grip: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  recDot: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '800', textAlign: 'left' },
  sub: { fontSize: 12.5, marginTop: 2, textAlign: 'left' },
  label: { fontSize: 13, fontWeight: '700', textAlign: 'left', marginTop: 18, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tileWrap: { width: '31.5%' },
  tile: { borderWidth: 1.5, paddingVertical: 12, alignItems: 'center', gap: 1 },
  big: { fontSize: 24, fontWeight: '800', lineHeight: 30 },
  unit: { fontSize: 13, fontWeight: '700' },
  size: { fontSize: 10.5, marginTop: 2 },
  ends: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 },
  endsTxt: { fontSize: 14, fontWeight: '800' },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, marginTop: 14 },
  noteTxt: { flex: 1, fontSize: 12, lineHeight: 18, textAlign: 'left' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  main: { flex: 2 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14 },
  btnTxt: { fontSize: 15, fontWeight: '800' },
})
