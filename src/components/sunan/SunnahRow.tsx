import React from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { GlassRow } from '@/components/CoverPage'
import { DoneCheck } from '@/components/DoneCheck'
import { Plant } from '@/components/sunan/Plant'
import { stageOf, useDoneToday, useInRound, useIsEve, useSunan } from '@/store/sunan'
import { appliedText, whenOf, type Sunnah } from '@/sunan'
import { applySunnah } from '@/sunnahRemind'

/** One sunnah in a list: its plant as it stands, its name, when it is done, and whether the reader has done it.
 *  The ring at its end marks it done today; the ✓ stays for the whole round, and pressed on a later day counts that day too. */
export const SunnahRow = React.memo(function SunnahRow({ sunnah }: { sunnah: Sunnah }) {
  const router = useRouter()
  const count = useSunan((s) => s.counts[sunnah.n])
  const done = useDoneToday(sunnah.n)
  const inRound = useInRound(sunnah.n)
  const eve = useIsEve(sunnah.n)
  return (
    <GlassRow
      title={sunnah.name}
      subtitle={[whenOf(sunnah), done ? `${appliedText(count)}، منها النهارده` : appliedText(count)].filter(Boolean).join(' · ')}
      leading={<View><Plant kind={sunnah.section} stage={stageOf(count)} size={38} /></View>}
      trailing={eve ? undefined : (
        <DoneCheck done={done || inRound} label={`طبّقت ${sunnah.name}`} onPress={() => applySunnah(sunnah.n)} />
      )}
      onPress={() => router.push(`/sunan/${sunnah.n}` as never)}
    />
  )
})
