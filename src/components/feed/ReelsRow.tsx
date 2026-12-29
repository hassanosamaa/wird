import React, { useEffect } from 'react'
import { FlatList, Image, StyleSheet, Text, View } from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { showAlert } from '@/components/AppAlert'
import { DownloadRing } from '@/components/DownloadRing'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { askDownload, sizeOf } from '@/downloadConsent'
import { toArabicNum } from '@/memorizeMap'
import { reelVideo, refreshReels, useReels, type Reel } from '@/reels'
import {
  canSaveReels, deleteAllReels, downloadAllReels, posterOf, pruneReels, stopAllReels, useReelFiles,
} from '@/services/reelFiles'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha, darkTheme } from '@/theme/tokens'

const W = 112
const H = 199
/** The save button, and the ring that takes its place while the reels arrive. */
const SAVE = 44

/**
 * «ريلز», over the day's posts: a card for each, sliding sideways, newest
 * first. Only pictures — no video is fetched until one is opened.
 */
export function ReelsRow({ onOpen }: { onOpen: () => void }) {
  const router = useRouter()
  const { colors, spacing, typography } = useTokens()
  const reels = useReels((s) => s.reels)
  const seen = useReels((s) => s.seen)
  const saved = useReelFiles((s) => s.saved)
  useEffect(() => { void refreshReels().then(pruneReels) }, [])
  if (!reels.length) return null

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={[s.top, { paddingHorizontal: spacing.md }]}>
        <Text style={[s.head, { color: colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.subtitle }]}>
          ريلز
        </Text>
        {canSaveReels() ? <SaveAll reels={reels} /> : null}
      </View>
      <FlatList
        horizontal
        data={reels}
        keyExtractor={(r) => r.file}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}
        initialNumToRender={4}
        windowSize={3}
        extraData={[seen, saved]}
        renderItem={({ item }) => (
          <Card
            reel={item}
            fresh={!seen[item.file]}
            kept={saved[item.file] != null}
            onPress={() => { onOpen(); router.push(`/reels?file=${item.file}` as never) }}
          />
        )}
      />
    </View>
  )
}

/** Every reel kept on the phone at once: an icon alone. A ring fills while they arrive (a tap stops), then ✓, and a tap offers to delete them. */
function SaveAll({ reels }: { reels: Reel[] }) {
  const { colors, radius } = useTokens()
  const saved = useReelFiles((s) => s.saved)
  const progress = useReelFiles((s) => s.progress)
  const round = useReelFiles((s) => s.round)
  const left = reels.filter((r) => saved[r.file] == null)
  const share = (reels.length - left.length + left.reduce((n, r) => n + (progress[r.file] ?? 0), 0)) / reels.length

  const start = async () => {
    const sizes = await Promise.all(left.map((r) => sizeOf(reelVideo(r))))
    const ok = await askDownload({
      what: left.length === reels.length ? `كل الريلز (${toArabicNum(left.length)})` : `الريلز اللي ناقصة (${toArabicNum(left.length)})`,
      bytes: sizes.every((n) => n != null) ? sizes.reduce<number>((a, n) => a + (n ?? 0), 0) : undefined,
      note: 'حجمها كبير، فالأفضل تكون على واي فاي.',
    })
    if (!ok) return
    if (await downloadAllReels(left) === 'failed') {
      showAlert('التحميل ما كملش', 'اتأكد من النت ومن المساحة الفاضية، واضغط تاني، وهيكمّل الباقي.')
    }
  }
  const remove = () => showAlert('حذف الريلز من الموبايل؟', 'هتفضل تقدر تشوفها بالنت، وتحمّلها تاني في أي وقت.', [
    { text: 'إلغاء', style: 'cancel' },
    { text: 'حذف', style: 'destructive', onPress: deleteAllReels },
  ])

  if (round) return <DownloadRing progress={share} onCancel={stopAllReels} size={SAVE} color={colors.textPrimary} />
  return (
    <PressableScale
      onPress={left.length ? start : remove}
      haptic="Light"
      scaleTo={0.9}
      accessibilityLabel={left.length ? 'تحميل كل الريلز عشان تشتغل من غير نت' : 'كل الريلز متحمّلة، اضغط لحذفها من الموبايل'}
    >
      <View style={[s.all, { borderRadius: radius.full, borderColor: colors.borderControl, backgroundColor: colors.surface }]}>
        <Icon name={left.length ? 'download' : 'check'} size={20} color={colors.textPrimary} />
      </View>
    </PressableScale>
  )
}

/** Edged in gold until it is opened; ✓ in its corner once it plays with no network. */
function Card({ reel, fresh, kept, onPress }: { reel: Reel; fresh: boolean; kept: boolean; onPress: () => void }) {
  const { colors, radius, spacing, typography } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.96} accessibilityLabel={`ريل: ${reel.title}${fresh ? '، جديد' : ''}${kept ? '، متحمّل' : ''}`}>
      <View style={[s.card, { borderRadius: radius.lg, backgroundColor: colors.surfaceSolid }]}>
        {/* Pixel sizes: on Android a filled image keeps its own shape. */}
        <Image source={{ uri: posterOf(reel) }} style={s.art} resizeMode="cover" />
        <LinearGradient colors={['transparent', alpha('#000000', 0.8)]} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
        {/* Light in every theme: the words are on the picture. */}
        <Text numberOfLines={3} style={[s.title, { color: darkTheme.colors.textPrimary, fontFamily: typography.arabicUIBold, fontSize: typography.caption, padding: spacing.sm }]}>
          {reel.title}
        </Text>
        {kept ? (
          <View style={[s.kept, { borderRadius: radius.full, backgroundColor: alpha('#000000', 0.6) }]}>
            <Icon name="check" size={14} color={darkTheme.colors.textPrimary} />
          </View>
        ) : null}
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: radius.lg, borderWidth: fresh ? 2 : 1, borderColor: fresh ? colors.primary : colors.borderControl }]}
        />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  all: { width: SAVE, height: SAVE, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  kept: { position: 'absolute', top: 8, end: 8, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  // The row's whole width: sized to the word itself, Android dropped its last letter.
  head: { flex: 1, textAlign: 'left' },
  card: { width: W, height: H, overflow: 'hidden', justifyContent: 'flex-end' },
  art: { position: 'absolute', top: 0, start: 0, width: W, height: H },
  title: { lineHeight: 19, textAlign: 'left', writingDirection: 'rtl' },
})
