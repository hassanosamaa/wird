import React, { useRef, useState } from 'react'
import { ImageBackground, ScrollView, Share, StyleSheet, Text, TextInput, View, useWindowDimensions, type ViewInstance } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { captureRef } from 'react-native-view-shot'
import { G as EMBER, GameButton as EmberButton, GameScreen as EmberScreen, gameSheet as emberSheet } from '@/components/games/GameTheme'
import { LEVEL_NAME, worldOf } from '@/games/worlds'
import { useGames, worldProgress } from '@/store/games'
import { toArabicNum } from '@/components/games/GameKit'
import { Medal } from '@/components/Medal'
import { MEDALS } from '@/store/points'

/** The certificate's ground: an arch of cream and gold, a mushaf on its stand, a podium. */
const CERT_BG = require('../../assets/certificate-bg.jpg')
/** Its proportions, 1152 × 2048. */
const CERT_RATIO = 2048 / 1152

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
  const level = useGames((s) => s.level)
  const medals = useGames((s) => s.medals)
  const { width: SW } = useWindowDimensions()
  const finishedAt = useGames((s) => (world ? s.finishedAt[world.id] : undefined))
  const card = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)

  if (!world) return <EmberScreen>{null}</EmberScreen>
  const p = worldProgress(stars, world.id)
  const W = Math.min(SW - 32, 440)
  const H = W * CERT_RATIO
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

            {/* The certificate itself: words set inside the arch, the medal on the podium. Fixed colours: the shared picture looks the same in either theme. */}
            <View ref={card} collapsable={false} style={[s.cert, { width: W, height: H }]}>
              <ImageBackground source={CERT_BG} style={StyleSheet.absoluteFill} resizeMode="cover">
                {/* In the arch's narrow head. */}
                <View style={[s.block, { top: H * 0.112, start: W * 0.27, end: W * 0.27 }]}>
                  <Text style={[s.bismillah, { fontSize: W * 0.04 }]}>بسم الله الرحمن الرحيم</Text>
                  <Text style={[s.head, { fontSize: W * 0.088, lineHeight: W * 0.15 }]}>شهادة إنجاز</Text>
                </View>

                {/* The body, down the arch's wide middle. */}
                <View style={[s.block, s.words, { top: H * 0.285, bottom: H * 0.255, start: W * 0.19, end: W * 0.19 }]}>
                  <Text style={[s.line, { fontSize: W * 0.036 }]}>تشهد رحلة المعرفة الإسلامية بأن</Text>
                  <Text style={[s.name, { fontSize: W * 0.075, lineHeight: W * 0.12 }]} numberOfLines={2} adjustsFontSizeToFit>
                    {name.trim() || '..............'}
                  </Text>
                  <View style={[s.rule, { width: W * 0.42 }]} />
                  <Text style={[s.line, { fontSize: W * 0.036 }]}>قد أتمّ بنجاح جميع مراحل</Text>
                  <Text style={[s.world, { fontSize: W * 0.066, lineHeight: W * 0.11 }]}>{world.name}</Text>
                  <Text style={[s.meta, { fontSize: W * 0.03 }]}>
                    {LEVEL_NAME[level - 1]} · {toArabicNum(p.total)} مراحل · {dateText}
                  </Text>
                  <Text style={[s.ornament, { fontSize: W * 0.04 }]}>❖ ❖ ❖</Text>
                  <Text style={[s.dua, { fontSize: W * 0.034, lineHeight: W * 0.06 }]}>
                    «من سلك طريقًا يلتمس فيه علمًا سهّل الله له به طريقًا إلى الجنة»
                  </Text>
                  <Text style={[s.duaRef, { fontSize: W * 0.026 }]}>رواه مسلم</Text>
                </View>

                {/* The world's medal, standing on the podium. */}
                <View style={[s.block, { top: H * 0.815 - W * 0.24, start: 0, end: 0 }]}>
                  <Medal def={MEDALS.find((m) => m.id === world.id)!} tier={medals[world.id] ?? level} size={W * 0.19} />
                </View>
                <View style={[s.block, { top: H * 0.83, start: W * 0.3, end: W * 0.3 }]}>
                  <Text style={[s.brand, { fontSize: W * 0.03 }]}>تطبيق ورد</Text>
                </View>
              </ImageBackground>
            </View>

            <EmberButton label={busy ? 'لحظة…' : 'شارك الشهادة'} icon="share" kind="gold" onPress={share} />
          </>
        )}
      </ScrollView>
    </EmberScreen>
  )
}

/** Ink and gold on the cream of the arch, the same in light and dark. */
const INK = '#3B2A12'
const GOLD = '#8E6417'
const GREEN = '#24452F'

const s = emberSheet(() => StyleSheet.create({
  body: { paddingHorizontal: 16, paddingBottom: 48, gap: 16, alignItems: 'center' },
  lead: { fontFamily: 'IBMPlexSansArabic-Regular', fontSize: 15, textAlign: 'center', marginTop: 40 },
  input: { alignSelf: 'stretch', borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, fontFamily: 'IBMPlexSansArabic-SemiBold', fontSize: 16, textAlign: 'right' },
  cert: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#F3E6CB' },
  block: { position: 'absolute', alignItems: 'center' },
  words: { justifyContent: 'center', gap: 4 },
  bismillah: { fontFamily: 'Amiri-Regular', color: INK, textAlign: 'center' },
  head: { fontFamily: 'Amiri-Bold', color: GOLD, textAlign: 'center', marginTop: 2 },
  line: { fontFamily: 'IBMPlexSansArabic-Regular', color: INK, textAlign: 'center' },
  name: { fontFamily: 'Amiri-Bold', color: GREEN, textAlign: 'center', marginTop: 4 },
  rule: { height: 1.5, backgroundColor: GOLD, opacity: 0.6, marginBottom: 6 },
  world: { fontFamily: 'Amiri-Bold', color: GOLD, textAlign: 'center' },
  meta: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: INK, opacity: 0.75, textAlign: 'center' },
  ornament: { color: GOLD, opacity: 0.8, marginVertical: 4, letterSpacing: 6 },
  dua: { fontFamily: 'Amiri-Regular', color: INK, textAlign: 'center' },
  duaRef: { fontFamily: 'IBMPlexSansArabic-Regular', color: INK, opacity: 0.7 },
  brand: { fontFamily: 'IBMPlexSansArabic-SemiBold', color: GOLD, textAlign: 'center' },
}))
