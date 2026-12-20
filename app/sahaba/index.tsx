import React, { useEffect } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { SAHABA, SAHABA_KEY, SAHABA_SOURCE, SAHABA_TITLE } from '@/sahaba'
import { useUnlocks, useMarks } from '@/store/unlocks'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'
import { SAHABA_ART } from '@/libraryArt'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The Companions' stories, in the cover look of the other reading lists; a tick on each one read. */
export default function SahabaScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marks = useMarks(SAHABA_KEY, SAHABA.length)
  const done = Object.keys(marks).length

  useEffect(() => { ensureStarted(SAHABA_KEY) }, [ensureStarted])

  return (
    <CoverListPage
      cover={SAHABA_ART}
      title={SAHABA_TITLE}
      meta={done
        ? `${toArabicNum(SAHABA.length)} قصة · قريت ${toArabicNum(done)}`
        : `${toArabicNum(SAHABA.length)} قصة · اقراها لأولادك`}
      note={SAHABA_SOURCE}
      data={SAHABA}
      keyExtractor={(item) => item.id}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      // The map of how they are tied to one another, before the stories.
      ListHeaderComponent={
        <View style={{ paddingTop: 12, paddingBottom: 10 }}>
          <GlassRow
            title="خريطة الصحابة"
            subtitle="مين قريب مين؟ ومين أسلم على إيد مين؟"
            leading={<Icon name="link" size={22} color={colors.primary} />}
            trailing={<Icon name="chevron" size={16} color={colors.textSecondary} />}
            onPress={() => router.push('/sahaba/map' as never)}
          />
        </View>
      }
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <GlassRow
            title={item.name}
            subtitle={item.title}
            leading={<GlassNum value={toArabicNum(index + 1)} />}
            trailing={marks[index + 1] != null ? <Icon name="check" size={18} color={colors.success} /> : undefined}
            onPress={() => router.push(`/sahaba/${index}` as never)}
          />
        </Stagger>
      )}
    />
  )
}
