import React, { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { PrayerTimings } from '@/api'
import type { AudioItem } from '@/data'
import { sceneAt, type PrayerScene } from '@/prayers'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { SurfaceCard, IconBadge } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'

interface Station {
  id: number
  sheikh: string
  /** The name a small card has room for: الحصري, not محمود خليل الحصري. */
  short: string
  span: string
  url: string
}

const BANNA: Station = {
  id: 77,
  sheikh: 'محمود علي البنا',
  short: 'البنا',
  span: 'من الفجر إلى العصر',
  url: 'https://backup.qurango.net/radio/mahmoud_ali__albanna',
}
const HUSARY: Station = {
  id: 74,
  sheikh: 'محمود خليل الحصري',
  short: 'الحصري',
  span: 'من العصر إلى العشاء',
  url: 'https://backup.qurango.net/radio/mahmoud_khalil_alhussary',
}
const MINSHAWI: Station = {
  id: 69,
  sheikh: 'محمد صديق المنشاوي',
  short: 'المنشاوي',
  span: 'من العشاء إلى الفجر',
  url: 'https://backup.qurango.net/radio/mohammed_siddiq_alminshawi',
}

// Maghrib to Isha was left open, so al-Husary carries on until Isha.
const BY_SCENE: Record<PrayerScene, Station> = {
  fajr: BANNA,
  sunrise: BANNA,
  dhuhr: BANNA,
  asr: HUSARY,
  maghrib: HUSARY,
  isha: MINSHAWI,
}

export function stationAt(timings: PrayerTimings | undefined, now: Date = new Date()): Station {
  return BY_SCENE[sceneAt(timings, now)]
}

/** The same slug the radio tab uses, so both show the one stream as playing. */
export function streamItem(st: Station): AudioItem {
  return {
    slug: `radio-${st.id}`, title: `إذاعة ${st.sheikh}`, sheikh: 'بث مباشر',
    category: 'lectures', parentId: '', order: 0, duration: 'مباشر', size: '—',
    description: '', published: true, version: 1, url: st.url,
  }
}

/** The station for this hour of the day, picked by the prayer times. */
export function TimedRadio({ timings }: { timings?: PrayerTimings }) {
  const player = usePlayer()
  const { colors, typography } = useTokens()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  const st = stationAt(timings, now)
  const item = streamItem(st)
  const active = player.current?.slug === item.slug
  const playing = active && player.playing

  return (
    <PressableScale
      onPress={() => (active ? player.toggle() : player.play(item))}
      haptic="Light"
      scaleTo={0.98}
    >
      <SurfaceCard active={active} glass>
        <View style={s.row}>
          <IconBadge icon="radio" color={active ? colors.primary : colors.secondary} size={46} />
          <View style={s.info}>
            <Text
              style={[s.name, { color: colors.textPrimary, fontSize: typography.body }]}
              numberOfLines={1}
            >
              إذاعة {st.sheikh}
            </Text>
            <Text style={[s.span, { color: colors.textSecondary }]} numberOfLines={1}>
              {st.span} · بث مباشر
            </Text>
          </View>
          <View style={[s.playBtn, { borderColor: colors.borderControl }]}>
            <Icon name={playing ? 'pause' : 'play'} size={18} color={colors.primary} />
          </View>
        </View>
      </SurfaceCard>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  info: { flex: 1, gap: 3 },
  name: { fontWeight: '700', textAlign: 'left' },
  span: { fontSize: 12, textAlign: 'left' },
  playBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
