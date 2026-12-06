import React, { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View, type ViewInstance } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { captureRef } from 'react-native-view-shot'
import { Screen, ScreenHeader } from '@/components/ui'
import { PressableScale } from '@/components/PressableScale'
import { Icon, type IconName } from '@/components/Icons'
import { TrackMedal } from '@/components/achievements/TrackMedal'
import { useAchievements, type Donation } from '@/store/achievements'
import { categoryOf, fmt, toArabicNum } from '@/achievements/tracks'
import { dateOf, pounds } from '@/achievements/format'
import { DONATION_EMAIL, DONATION_WHATSAPP } from '@/achievements/config'
import { AdhanAlarm } from '../../modules/adhan-alarm'
import { showAlert } from '@/components/AppAlert'
import { useTokens } from '@/theme/ThemeProvider'

/** The WhatsApp number as an Egyptian reads it: 01213711660. */
const WA_LOCAL = DONATION_WHATSAPP.replace(/^20/, '0')

function loadSharing(): typeof import('expo-sharing') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as typeof import('expo-sharing')
  } catch {
    return null
  }
}

/** The proof as words, for WhatsApp and email. */
function summary(d: Donation): string {
  return [
    'إثبات تنازل عن أوسمة للتبرّع — تطبيق ورد',
    `رقم العملية: ${d.id}`,
    `الجهاز: ${d.device}`,
    `التاريخ: ${dateOf(d.at)}`,
    `عدد الأوسمة: ${toArabicNum(d.items.length)}`,
    `النقاط: ${fmt(d.points)}`,
    `قيمة التبرّع: ${pounds(d.pounds)}`,
    '',
    ...d.items.map((i) => `• ${i.name} (${categoryOf(i.cat).name}) — ${pounds(i.pounds)}`),
  ].join('\n')
}

/** Paper and ink for the proof: the same in either theme, like a printed receipt. */
const PAPER = '#FBF4E2'
const INK = '#1F2A1B'
const MUTED = 'rgba(31,42,27,0.66)'
const GOLD = '#8A6A1E'

/**
 * A donation's proof: the medals given up, how many and what they are worth,
 * under the number of the operation and the phone. Sent once, as a picture
 * on WhatsApp or by email; after that it is only shown.
 */
export default function DonationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const d = useAchievements((s) => s.donations.find((x) => x.id === id))
  const markSent = useAchievements((s) => s.markSent)
  const { colors, radius } = useTokens()
  const card = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)

  // Leaving without sending undoes it: only a sent proof is a donation.
  useEffect(() => () => useAchievements.getState().cancelUnsent(id), [id])

  if (!d) return <Screen><ScreenHeader title="إثبات التبرّع" /></Screen>

  /** The picture of the proof by email, with its words under it. */
  const email = async () => {
    if (d.sent || busy || !card.current) return
    setBusy(true)
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1 })
      // The address filled in and the picture attached, where the build can.
      if (AdhanAlarm?.sendEmail?.(uri, DONATION_EMAIL, `إثبات تبرّع ${d.id}`, summary(d))) { markSent(d.id, 'email'); return }
      const Sharing = loadSharing()
      if (!Sharing || !(await Sharing.isAvailableAsync())) throw new Error('no sharing')
      // Before build 26: the share sheet, the address told first since it cannot be filled in.
      showAlert('ابعت الصورة بالإيميل', `اختار تطبيق الإيميل (زي Gmail) وابعت الصورة على:
${DONATION_EMAIL}`, [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'تمام', onPress: () => {
          Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'ابعت صورة الإثبات بالإيميل' })
            .then(() => markSent(d.id, 'email'))
            .catch(() => {})
        } },
      ])
    } catch {
      showAlert('مقدرناش نبعت الصورة', 'جرّب تاني بعد شوية.')
    } finally {
      setBusy(false)
    }
  }

  /** The picture of the proof, and nothing else, handed to WhatsApp. */
  const sendPicture = async () => {
    if (busy || !card.current) return
    setBusy(true)
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1 })
      // Straight into the chat with the number, where the build can.
      if (AdhanAlarm?.sendToWhatsApp?.(uri, DONATION_WHATSAPP)) { markSent(d.id, 'whatsapp'); return }
      const Sharing = loadSharing()
      if (!Sharing || !(await Sharing.isAvailableAsync())) throw new Error('no sharing')
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'ابعت صورة الإثبات على واتساب' })
      markSent(d.id, 'whatsapp')
    } catch {
      showAlert('مقدرناش نبعت الصورة', 'جرّب تاني بعد شوية.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Screen>
      <ScreenHeader title="إثبات التبرّع" subtitle={d.sent ? 'اتبعت' : 'ابعته عشان يتحوّل'} />
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
        <View ref={card} collapsable={false} style={s.proof}>
          <Text style={s.brand}>ورد</Text>
          <Text style={s.title}>إثبات تنازل عن أوسمة للتبرّع</Text>
          <View style={s.rule} />
          <Line k="رقم العملية" v={d.id} />
          <Line k="الجهاز" v={d.device} />
          <Line k="التاريخ" v={dateOf(d.at)} />
          <View style={s.rule} />
          {d.items.map((i) => (
            <View key={i.id} style={s.item}>
              <TrackMedal track={i.track} cat={i.cat} step={i.step} size={30} />
              <View style={s.flex}>
                <Text style={s.itemName} numberOfLines={2}>{i.name}</Text>
                <Text style={s.itemMeta}>{categoryOf(i.cat).name} · {fmt(i.points)} نقطة</Text>
              </View>
              <Text style={s.itemValue}>{pounds(i.pounds)}</Text>
            </View>
          ))}
          <View style={s.rule} />
          <Line k="عدد الأوسمة" v={toArabicNum(d.items.length)} />
          <Line k="النقاط" v={fmt(d.points)} />
          <Line k="قيمة التبرّع" v={pounds(d.pounds)} strong />
        </View>

        {d.sent ? (
          <Text style={[s.note, { color: colors.success, textAlign: 'center' }]}>
            اتبرّعت يوم {dateOf(d.sent.at)} — جزاك الله خيرًا.
          </Text>
        ) : (
          <>
            <Text style={[s.note, { color: colors.textSecondary }]}>
              {AdhanAlarm?.sendToWhatsApp
                ? `دوس «ابعت على واتساب» وهيفتحلك الشات مع ${toArabicNum(WA_LOCAL)} والصورة جاهزة، ابعتها بس.`
                : `دوس «ابعت على واتساب»، اختار واتساب وابعت الصورة على رقم ${toArabicNum(WA_LOCAL)}.`} التبرّع بيتحسب لما تبعت بس، ولو رجعت من غير ما تبعت الأوسمة بترجعلك.
            </Text>
            <Btn icon="share" label={busy ? 'لحظة…' : 'ابعت على واتساب'} primary onPress={sendPicture} />
            {DONATION_EMAIL ? <Btn icon="link" label="ابعت بالإيميل من غير رقمك" onPress={email} /> : null}
          </>
        )}
      </ScrollView>
    </Screen>
  )

  function Btn({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
    return (
      <PressableScale onPress={onPress} haptic="Medium" scaleTo={0.97}>
        <View style={[s.btn, { borderRadius: radius.lg, backgroundColor: primary ? colors.primary : colors.surface, borderColor: primary ? 'transparent' : colors.borderControl }]}>
          <Icon name={icon} size={17} color={primary ? colors.textOnPrimary : colors.textPrimary} />
          <Text style={[s.btnTxt, { color: primary ? colors.textOnPrimary : colors.textPrimary }]}>{label}</Text>
        </View>
      </PressableScale>
    )
  }
}

function Line({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <View style={s.line}>
      <Text style={s.lineK}>{k}</Text>
      <Text style={[s.lineV, strong && s.lineStrong]}>{v}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: 16, paddingBottom: 140, gap: 10 },
  proof: { backgroundColor: PAPER, borderRadius: 18, borderWidth: 1.5, borderColor: GOLD, padding: 18, gap: 6 },
  brand: { fontSize: 26, fontWeight: '900', color: GOLD, textAlign: 'center' },
  title: { fontSize: 16, fontWeight: '800', color: INK, textAlign: 'center' },
  rule: { height: 1, backgroundColor: 'rgba(138,106,30,0.35)', marginVertical: 6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  lineK: { fontSize: 13, color: MUTED },
  lineV: { fontSize: 13, fontWeight: '700', color: INK, flexShrink: 1 },
  lineStrong: { fontSize: 16, fontWeight: '900', color: GOLD },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  itemName: { fontSize: 13, fontWeight: '800', color: INK, textAlign: 'left' },
  itemMeta: { fontSize: 11, color: MUTED, textAlign: 'left' },
  itemValue: { fontSize: 13, fontWeight: '800', color: GOLD },
  note: { fontSize: 12.5, lineHeight: 20, textAlign: 'left' },
  btn: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1 },
  btnTxt: { fontSize: 15, fontWeight: '800' },
})
