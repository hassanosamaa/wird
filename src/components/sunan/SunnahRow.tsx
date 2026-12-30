import React from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { Plant } from '@/components/sunan/Plant'
import { stageOf, useDoneToday, useInRound, useSunan } from '@/store/sunan'
import { whenOf, type Sunnah } from '@/sunan'
import { useTokens } from '@/theme/ThemeProvider'

/** One sunnah in a list: its plant as it stands, its name, and when it is done.
 *  From the second round on the plants are all grown, so a quiet ✓ says which are done in it. */
export const SunnahRow = React.memo(function SunnahRow({ sunnah }: { sunnah: Sunnah }) {
  const router = useRouter()
  const { colors } = useTokens()
  const count = useSunan((s) => s.counts[sunnah.n])
  const done = useDoneToday(sunnah.n)
  const again = useInRound(sunnah.n)
  const later = useSunan((s) => s.round > 1)
  return (
    <GlassRow
      title={sunnah.name}
      subtitle={whenOf(sunnah)}
      leading={<View><Plant kind={sunnah.section} stage={stageOf(count)} size={38} /></View>}
      trailing={done ? <Icon name="check" size={18} color={colors.success} />
        : again && later ? <Icon name="check" size={18} color={colors.iconInactive} /> : undefined}
      onPress={() => router.push(`/sunan/${sunnah.n}` as never)}
    />
  )
})
