import React, { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useRouter } from 'expo-router'
import { normalizeAr } from '@/data'
import type { RadioStation } from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import {
  Screen, ScreenHeader, SearchField, SkeletonList, ErrorState, EmptyState, Stagger,
} from '@/components/ui'
import { FogScreen } from '@/components/CoverPage'
import { PlaylistPage, TrackRow } from '@/components/Playlist'
import { showAlert } from '@/components/AppAlert'
import { askDownload } from '@/downloadConsent'
import { getStations, radioItem } from '@/radio'
import { downloadRecital, RECITALS, recitalSeconds, recitalUrl, savedRecital } from '@/services/fajrTawashih'
import type { RecitalKind } from '@/store/fajrTawashih'

const RADIO_COVER = require('../../assets/bgSounds/RadioBg.jpg')

function toArabicNum(n: number) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}
import type { AudioItem } from '@/data'

/** The two recordings of the app's own, at the head of the stations. */
const RECITAL_ROWS: { kind: RecitalKind; cover: number }[] = [
  { kind: 'fajr', cover: require('../../assets/scenes/sceneFajr.jpg') },
  { kind: 'maghrib', cover: require('../../assets/scenes/sceneMagrb.jpg') },
]

/** «٢٣:٠٥», for the player's length. */
function clock(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const sec = Math.round(seconds % 60)
  return `${m}:${String(sec).padStart(2, '0')}`
}

/**
 * «تواشيح الفجر» or «ابتهالات قبل المغرب» as a station: played in the app's
 * own player like any recording — not the alarm — from the file on the phone
 * when it is there, so it plays with no connection, or streamed from R2
 * until it is. The button at its end downloads it: the same file the
 * reminder before the prayer plays.
 */
function RecitalStation({ kind, cover, index }: { kind: RecitalKind; cover: number; index: number }) {
  const player = usePlayer()
  const [saved, setSaved] = useState(() => savedRecital(kind) != null)
  const [progress, setProgress] = useState<number | null>(null)
  const r = RECITALS[kind]
  const slug = `recital-${kind}`
  const active = player.current?.slug === slug

  const item: AudioItem = {
    slug, title: r.title, sheikh: saved ? 'على الموبايل' : 'رفيق المسلم', category: 'lectures',
    parentId: '', order: 0, duration: clock(recitalSeconds(kind)), size: '—',
    description: '', published: true, version: 1,
    url: savedRecital(kind) ?? recitalUrl(kind),
  }

  const download = async () => {
    if (progress != null) return
    if (!(await askDownload({ what: `«${r.title}»`, url: recitalUrl(kind) }))) return
    setProgress(0)
    downloadRecital(kind, (f) => setProgress(f < 0 ? 0 : f))
      .then(() => setSaved(true))
      .catch(() => showAlert('التحميل ما كملش', 'اتأكد من النت وجرّب تاني.'))
      .finally(() => setProgress(null))
  }

  return (
    <Stagger index={index}>
      <TrackRow
        cover={cover}
        title={r.title}
        subtitle={
          active && player.playing ? '● شغّالة دلوقتي'
            : progress != null ? `بتتحمّل… ${toArabicNum(Math.round(progress * 100))}٪`
              : saved ? 'متحمّلة · تشتغل من غير نت'
                : 'حمّلها عشان تسمعها من غير نت'
        }
        active={active}
        playing={active && player.playing}
        onPress={() => (active ? player.toggle() : player.play(item))}
        end={
          saved
            ? { icon: 'check', label: 'متحمّلة', soft: true, onPress: () => showAlert(r.title, 'متحمّلة على الموبايل، وبتشتغل من غير نت.') }
            : { icon: progress != null ? 'clock' : 'download', label: 'حمّل', onPress: download }
        }
      />
    </Stagger>
  )
}

/**
 * Every station by name, behind the radio's search button: for going straight
 * to one of the many, and for the app's own two recordings.
 */
export default function StationsScreen() {
  const router = useRouter()
  const player = usePlayer()
  const insets = useSafeAreaInsets()

  const [search, setSearch] = useState('')
  const { data: stations, loading, error } = useApi(getStations)

  const filtered = useMemo(() => {
    if (!stations) return []
    if (!search.trim()) return stations
    const q = normalizeAr(search)
    return stations.filter((s) => normalizeAr(s.name ?? '').includes(q))
  }, [stations, search])

  const renderItem = ({ item: st, index }: { item: RadioStation; index: number }) => {
    const stream = radioItem(st)
    const active = player.current?.slug === stream.slug
    // Tapped, a station starts and the radio behind this page turns to it.
    const open = () => {
      if (!active) player.play(stream)
      router.dismissTo({
        pathname: '/radio',
        // `at` makes every pick a new one, the same station twice included.
        params: { id: String(st.id), on: active ? '0' : '1', at: String(Date.now()) },
      })
    }

    return (
      <Stagger index={index}>
        <TrackRow
          cover={RADIO_COVER}
          title={st.name ?? 'إذاعة'}
          subtitle={active && player.playing ? '● يُبث الآن' : 'بث مباشر'}
          active={active}
          playing={active && player.playing}
          onPress={open}
          end={active
            ? { icon: player.playing ? 'pause' : 'play', label: player.playing ? 'إيقاف' : 'تشغيل', onPress: player.toggle }
            : undefined}
        />
      </Stagger>
    )
  }

  return (
    <FogScreen cover={RADIO_COVER}>
      <PlaylistPage
        cover={RADIO_COVER}
        fog
        fadeTail={72}
        title="كل المحطات"
        meta={[
          stations ? `${toArabicNum(filtered.length)} محطة` : null,
          'بث متواصل على مدار الساعة',
        ].filter(Boolean).join(' · ')}
        data={loading || error ? [] : filtered}
        keyExtractor={(st) => String(st.id)}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // The search stays pinned under the cover while the stations scroll.
        pinned={
          <SearchField
            value={search}
            onChangeText={setSearch}
            placeholder="ابحث عن محطة…"
          />
        }
        // The app's own two first, above the stations; out of the way of a search.
        ListHeaderComponent={
          <View style={s.tools}>
            {search.trim()
              ? null
              : RECITAL_ROWS.map((x, i) => <RecitalStation key={x.kind} kind={x.kind} cover={x.cover} index={i} />)}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <SkeletonList count={7} />
          ) : error ? (
            <ErrorState message={error} />
          ) : (
            <EmptyState icon="radio" title="لا توجد محطة بهذا الاسم" />
          )
        }
      />
      {/* Back floats over the cover now that the stations are a page off the side panel. */}
      <ScreenHeader style={[s.floating, { top: insets.top }]} title="" />
    </FogScreen>
  )
}

const s = StyleSheet.create({
  tools: { marginTop: 16 },
  floating: { position: 'absolute', left: 0, right: 0, zIndex: 10 },
  list: { paddingHorizontal: 16, paddingBottom: 200, gap: 2 },
})
