import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import type { AudioSeries } from '@/components/SeriesActions'
import { NAWAWI_AUDIO, nawawiAudioOf, nawawiBytes } from '@/nawawiAudio'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The recordings as one series, for the cover's «تشغيل الكل» and «تحميل الكل». */
export const NAWAWI_SERIES: AudioSeries = { id: 'nawawi', items: NAWAWI_AUDIO, bytesOf: nawawiBytes }
export const NAWAWI_NOTE = `بصوت شريف علي · من ١ إلى ${toArabicNum(NAWAWI_AUDIO[NAWAWI_AUDIO.length - 1].order)}`

/** A list row's own play button; nothing for a hadith with no recording. */
export function NawawiPlayButton({ hadith }: { hadith: number }) {
  const player = usePlayer()
  const { colors, radius } = useTokens()
  const parts = nawawiAudioOf(hadith)
  if (parts.length === 0) return null

  const isCurrent = parts.some((it) => it.slug === player.current?.slug)
  const isPlaying = isCurrent && player.playing
  return (
    <PressableScale
      onPress={() => (isCurrent ? player.toggle() : player.play(parts[0], NAWAWI_AUDIO))}
      haptic="Medium"
      scaleTo={0.9}
      accessibilityLabel={`${isPlaying ? 'إيقاف' : 'تشغيل'} شرح الحديث ${toArabicNum(hadith)}`}
    >
      <View
        style={[
          s.round,
          {
            borderRadius: radius.full,
            borderColor: isCurrent ? colors.primary : colors.borderControl,
            backgroundColor: isCurrent ? alpha(colors.primary, 0.14) : 'transparent',
          },
        ]}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} size={17} color={colors.primary} />
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  round: { width: 40, height: 40, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
