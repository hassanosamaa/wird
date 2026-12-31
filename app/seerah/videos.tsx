import React, { useEffect, useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { refreshSeerahVideos, seerahVideoList, useSeerahVideos } from '@/seerahVideos'
import { EmptyState, Stagger, useFogPalette } from '@/components/ui'
import { CoverListPage, GlassNum, GlassRow } from '@/components/CoverPage'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { showAlert } from '@/components/AppAlert'
import { askDownload } from '@/downloadConsent'
import { SEERAH_ART } from '@/libraryArt'
import {
  cancelAllSeerahVideos, deleteAllSeerahVideos, downloadAllSeerahVideos, localVideo, megabytes,
  useSeerahVideoFiles,
} from '@/services/seerahVideoFiles'
import { useTokens } from '@/theme/ThemeProvider'

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** The seerah to watch: its videos in order, and nothing else. */
export default function SeerahVideosScreen() {
  const router = useRouter()
  const { colors } = useTokens()
  const listed = useSeerahVideos()
  const { videos } = listed
  useEffect(() => { void refreshSeerahVideos() }, [])
  const list = useMemo(() => seerahVideoList(listed), [listed])

  return (
    <CoverListPage
      cover={SEERAH_ART}
      gilt="rows"
      title="فيديوهات السيرة"
      right={list.length ? <DownloadAll videos={videos} /> : undefined}
      meta={list.length ? `${toArabicNum(list.length)} فيديو · اتفرّج على اللي تحبه` : 'قريبًا إن شاء الله'}
      data={list}
      keyExtractor={(x) => x.key}
      ListEmptyComponent={<EmptyState icon="play" title="قريبًا" hint="فيديوهات السيرة بتتجهّز، وأول ما تنزل هتلاقيها هنا." />}
      renderItem={({ item, index }) => (
        <Stagger index={index}>
          <GlassRow
            title={item.title}
            leading={<GlassNum value={toArabicNum(Number(item.key))} />}
            trailing={<Icon name="play" size={20} color={colors.textSecondary} />}
            onPress={() => router.push(`/seerah/video?id=${Number(item.key) - 1}` as never)}
          />
        </Stagger>
      )}
    />
  )
}

/**
 * Every chapter's video kept on the phone at once, from over the cover: an
 * arrow to start, the share done while it runs (a tap stops it), a tick once
 * all are here (a tap offers to delete them). Kept apart from «التحميلات»,
 * which is for recitations.
 */
function DownloadAll({ videos }: { videos: Record<string, string> }) {
  const { FOG_GLASS, ON_FOG } = useFogPalette()
  const saved = useSeerahVideoFiles((st) => st.saved)
  const progress = useSeerahVideoFiles((st) => st.progress)
  const errors = useSeerahVideoFiles((st) => st.error)
  const keys = Object.keys(videos).filter((k) => !!videos[k])
  const here = keys.filter((k) => saved[k]?.url === videos[k] && !!localVideo(k, videos[k]))
  const busy = keys.some((k) => progress[k] != null)
  const all = keys.length > 0 && here.length === keys.length
  const failed = !busy && keys.some((k) => errors[k])
  const fraction = keys.length
    ? (here.length + keys.reduce((sum, k) => sum + Math.max(0, progress[k] ?? 0), 0)) / keys.length
    : 0

  const start = async () => {
    const left = keys.length - here.length
    const ok = await askDownload({
      what: left === 1 ? 'فيديو من السيرة' : `فيديوهات السيرة اللي ناقصة (${toArabicNum(left)})`,
      url: left === 1 ? videos[keys.find((k) => !here.includes(k))!] : undefined,
      note: 'الفيديوهات حجمها كبير، فالأفضل تكون على واي فاي.',
    })
    if (!ok) return
    void downloadAllSeerahVideos(videos).then(() => {
      const st = useSeerahVideoFiles.getState()
      if (keys.some((k) => st.error[k])) {
        showAlert('التحميل ما كملش', 'اتأكد من النت واضغط تاني، وهيكمّل من مكان ما وقف.')
      }
    })
  }
  const remove = () => {
    const bytes = here.reduce((sum, k) => sum + (saved[k]?.size ?? 0), 0)
    showAlert('مسح فيديوهات السيرة؟', `هتفضّي ${megabytes(bytes)}، وهتحتاج نت عشان تتفرج عليها تاني.`, [
      { text: 'لا', style: 'cancel' },
      { text: 'امسح', style: 'destructive', onPress: deleteAllSeerahVideos },
    ])
  }

  return (
    <PressableScale
      onPress={busy ? cancelAllSeerahVideos : all ? remove : start}
      haptic="Light"
      scaleTo={0.9}
      accessibilityLabel={
        busy ? 'جاري تحميل فيديوهات السيرة، اضغط للإلغاء'
          : all ? 'كل فيديوهات السيرة متحمّلة، اضغط لمسحها'
            : failed ? 'التحميل وقف، اضغط تكمّله'
              : 'حمّل كل فيديوهات السيرة عشان تشتغل من غير نت'
      }
    >
      <View style={[s.dl, { backgroundColor: FOG_GLASS.fill, borderColor: FOG_GLASS.rim }]}>
        {busy ? (
          <Text style={[s.pct, { color: ON_FOG.text }]}>{toArabicNum(Math.round(fraction * 100))}٪</Text>
        ) : (
          <Icon name={all ? 'check' : failed ? 'repeat' : 'download'} size={18} color={ON_FOG.text} />
        )}
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  dl: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pct: { fontSize: 11, fontWeight: '700' },
})
