import React, { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SEERAH, SEERAH_KEY, SEERAH_TITLE } from '@/seerah'
import { useUnlocks, useMarks } from '@/store/unlocks'
import { DoneTick } from '@/components/DoneTick'
import { Stagger } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { refreshSeerahVideos, useSeerahVideos } from '@/seerahVideos'
import { useSeerahVideoFiles } from '@/services/seerahVideoFiles'
import { Icon } from '@/components/Icons'
import { useTokens } from '@/theme/ThemeProvider'

const SEERAH_COVER = require('../../assets/seerah.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The seerah's chapters, in the cover look of the other reading lists. All
 * of them open, read in any order: there is no chapter of the day. The
 * reader marks each one done on its page, and a ✓ shows it here.
 */
export default function SeerahScreen() {
  const router = useRouter()
  const ensureStarted = useUnlocks((s) => s.ensureStarted)
  const marks = useMarks(SEERAH_KEY, SEERAH.length)
  const done = Object.keys(marks).length

  useEffect(() => { ensureStarted(SEERAH_KEY) }, [ensureStarted])
  // Which chapters have a video, fetched early so the button is there on open.
  useEffect(() => { void refreshSeerahVideos() }, [])
  const videos = useSeerahVideos((s) => s.videos)
  // Chapters whose video is on the phone, for the same link the server gives now.
  const saved = useSeerahVideoFiles((s) => s.saved)
  const { colors } = useTokens()

  return (
    <CoverListPage
      cover={SEERAH_COVER}
      title={SEERAH_TITLE}
      meta={done
        ? `${toArabicNum(SEERAH.length)} باب · خلّصت ${toArabicNum(done)}`
        : `${toArabicNum(SEERAH.length)} باب · اقرا اللي تحبه وعلّم عليه`}
      data={SEERAH}
      keyExtractor={(_, i) => String(i)}
      ItemSeparatorComponent={() => <View style={s.sep} />}
      renderItem={({ item, index }) => {
        const day = index + 1
        return (
          <Stagger index={index}>
            <GlassRow
              title={item.title}
              leading={<GlassNum value={toArabicNum(day)} />}
              trailing={(() => {
                const onPhone = !!videos[String(day)] && saved[String(day)]?.url === videos[String(day)]
                const done = marks[day] != null
                if (!onPhone && !done) return undefined
                return (
                  <View style={s.marks}>
                    {onPhone ? <Icon name="download" size={16} color={colors.textSecondary} /> : null}
                    {done ? <DoneTick /> : null}
                  </View>
                )
              })()}
              // A chapter with a video opens straight on it; the rest open on their text.
              onPress={() => router.push((videos[String(day)] ? `/seerah/video?id=${index}` : `/seerah/${index}`) as never)}
            />
          </Stagger>
        )
      }}
    />
  )
}

const s = StyleSheet.create({
  sep: { height: 10 },
  marks: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
