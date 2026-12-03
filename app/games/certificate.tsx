import React, { useRef, useState } from 'react'
import { ScrollView, Share, StyleSheet, Text, TextInput, View, type ViewInstance } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { captureRef } from 'react-native-view-shot'
import { G as EMBER, GameButton as EmberButton, GameScreen as EmberScreen, gameSheet as emberSheet } from '@/components/games/GameTheme'
import { worldOf } from '@/games/worlds'
import { useGames, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

function loadSharing(): typeof import('expo-sharing') | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-sharing') as typeof import('expo-sharing')
  } catch {
    return null
  }
}

/**
 * The certificate for a finished world: the reader's name, the world, the
 * day it was finished and the stars, set like a framed page — and shared as
 * a picture.
 */
export default function CertificateScreen() {
  const { world: id } = useLocalSearchParams<{ world: string }>()
  const world = worldOf(id ?? '')
  const stars = useGames((s) => s.stars)
  const name = useGames((s) => s.name)
  const setName = useGames((s) => s.setName)
  const finishedAt = useGames((s) => (world ? s.finishedAt[world.id] : undefined))
  const card = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)

  if (!world) return <EmberScreen>{null}</EmberScreen>
  const p = worldProgress(stars, world.id)
  const day = new Date(finishedAt ?? Date.now())
  const dateText = `${toArabicNum(day.getDate())} ${MONTHS[day.getMonth()]} ${toArabicNum(day.getFullYear())}`

  const share = async () => {
    if (busy || !card.current) return
    setBusy(true)
    const text = `أتممت ${world.name} في رحلة المعرفة الإسلامية على تطبيق ورد`
    try {
      const uri = await captureRef(card, { format: 'png', quality: 1 })
      const Sharing = loadSharing()
      if (Sharing && (await Sharing.isAvailableAsync())) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'شارك الشهادة' })
      else await Share.share({ message: text })
    } catch {
      await Share.share({ message: text }).catch(() => {})
    } finally {
      setBusy(false)
    }
  }

  return (
    <EmberScreen>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {!p.done ? (
          <Text style={[s.lead, { color: EMBER.muted }]}>الشهادة بتتفتح لما تخلّص كل مراحل {world.name}.</Text>
        ) : (
          <>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="اكتب اسمك اللي هيظهر على الشهادة"
              placeholderTextColor={EMBER.faint}
              style={[s.input, { color: EMBER.text, borderColor: EMBER.border, backgroundColor: EMBER.field }]}
              maxLength={40}
            />

            {/* The certificate itself: fixed paper colours, so the shared picture looks the same in either theme. */}
            <View ref={card} collapsable={false} style={s.paper}>
              <View style={s.frame}>
                <Text style={s.bismillah}>بسم الله الرحمن الرحيم</Text>
                <Text style={s.head}>شهادة إنجاز</Text>
                <Text style={s.line}>تشهد رحلة المعرفة الإسلامية بأن</Text>
                <Text style={s.name}>{name.trim() || '..........'}</Text>
                <Text style={s.line}>قد أتمّ بنجاح جميع مراحل</Text>
                <Text style={s.world}>{world.name}</Text>
                <Text style={s.stars}>{'★'.repeat(Math.round((p.earned / p.max) * 5))}{'☆'.repeat(5 - Math.round((p.earned / p.max) * 5))}</Text>
                <Text style={s.meta}>{toArabicNum(p.earned)} نجمة من {toArabicNum(p.max)} · {dateText}</Text>
                <Text style={s.dua}>«من سلك طريقًا يلتمس فيه علمًا سهّل الله له به طريقًا إلى الجنة»</Text>
                <Text style={s.duaRef}>رواه مسلم</Text>
                <Text style={s.brand}>تطبيق ورد</Text>
              </View>
            </View>

            <EmberButton label={busy ? 'لحظة…' : 'شارك الشهادة'} icon="share" kind="gold" onPress={share} />
          </>
        )}
      </ScrollView>
    </EmberScreen>
  )
}

/** Paper and ink, the same in light and dark: this is a picture to keep and send. */
const PAPER = '#FBF6EA'
const INK = '#2A2116'
const GOLD = '#9A7526'

const s = emberSheet(() => StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 48, gap: 16 },
  lead: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 15, textAlign: 'center', marginTop: 40 },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, textAlign: 'right' },
  paper: { backgroundColor: PAPER, borderRadius: 18, padding: 10 },
  frame: { borderWidth: 2, borderColor: GOLD, borderRadius: 12, paddingVertical: 26, paddingHorizontal: 18, alignItems: 'center', gap: 8 },
  bismillah: { fontFamily: 'Amiri-Regular', fontSize: 16, color: INK },
  head: { fontFamily: 'Amiri-Bold', fontSize: 34, color: GOLD, marginTop: 4 },
  line: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 14, color: INK, textAlign: 'center' },
  name: { fontFamily: 'Amiri-Bold', fontSize: 28, color: INK, textAlign: 'center', marginVertical: 2 },
  world: { fontFamily: 'Amiri-Bold', fontSize: 24, color: GOLD, textAlign: 'center' },
  stars: { fontSize: 22, color: GOLD, letterSpacing: 4, marginTop: 4 },
  meta: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 12, color: INK, opacity: 0.75 },
  dua: { fontFamily: 'Amiri-Regular', fontSize: 15, color: INK, textAlign: 'center', lineHeight: 28, marginTop: 10 },
  duaRef: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 11, color: INK, opacity: 0.7 },
  brand: { fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 12, color: GOLD, marginTop: 6 },
}))
