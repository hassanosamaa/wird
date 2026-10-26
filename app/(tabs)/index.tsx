import React, { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import Svg, { Circle } from 'react-native-svg'
import { usePlayer } from '@/contexts/PlayerContext'
import { Icon, type IconName } from '@/components/Icons'
import { GlassCard } from '@/components/GlassCard'
import { GeometricBackground } from '@/components/GeometricBackground'
import { PressableScale } from '@/components/PressableScale'
import { ThemeToggle } from '@/components/ThemeToggle'
import {
  Screen, SurfaceCard, SectionHeading, IconBadge, ListRow, Stagger,
} from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { useApi } from '@/hooks/useApi'
import { getPrayerTimes, getReciters, type PrayerTimings } from '@/api'
import { useQuranStore } from '@/store/quran'
import { useDownloads } from '@/store/downloads'
import { formatBytes } from '@/services/offlineAudio'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

function greeting() {
  const h = new Date().getHours()
  if (h < 5) return 'ليلة مباركة'
  if (h < 12) return 'صباح الخير'
  if (h < 17) return 'طاب يومك'
  return 'مساء الخير'
}

function isToday(ts: number | undefined) {
  if (!ts) return false
  const d = new Date(ts)
  const now = new Date()
  return d.toDateString() === now.toDateString()
}

// ─────────────────────────────────────────────────────────────────────────────
// Prayer times
// ─────────────────────────────────────────────────────────────────────────────

const PRAYERS: [keyof PrayerTimings, string][] = [
  ['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'],
  ['Maghrib', 'المغرب'], ['Isha', 'العشاء'],
]

/** Aladhan returns "HH:MM" (sometimes with a " (EET)" suffix) — minutes since midnight. */
function toMinutes(raw: unknown): number | null {
  const m = String(raw ?? '').match(/(\d{1,2}):(\d{2})/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

function formatTime(raw: unknown): string {
  const m = String(raw ?? '').match(/(\d{1,2}):(\d{2})/)
  return m ? toArabicNum(`${m[1]}:${m[2]}`) : '—'
}

/** How many of today's five prayers have already passed. */
export function passedPrayers(timings: PrayerTimings | null): number {
  if (!timings) return 0
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes()
  return PRAYERS.reduce((count, [key]) => {
    const mins = toMinutes((timings as any)[key])
    return mins != null && mins <= nowMin ? count + 1 : count
  }, 0)
}

/** The next prayer today, or Fajr tomorrow once Isha has passed. */
function nextPrayer(timings: PrayerTimings) {
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes()

  for (const [key, label] of PRAYERS) {
    const mins = toMinutes((timings as any)[key])
    if (mins != null && mins > nowMin) {
      return { key, label, raw: (timings as any)[key], remaining: mins - nowMin }
    }
  }

  const fajr = toMinutes((timings as any).Fajr)
  return {
    key: 'Fajr' as const,
    label: 'الفجر',
    raw: (timings as any).Fajr,
    remaining: fajr != null ? 24 * 60 - nowMin + fajr : null,
  }
}

function formatRemaining(mins: number | null) {
  if (mins == null) return ''
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h === 0) return `بعد ${toArabicNum(m)} دقيقة`
  if (m === 0) return `بعد ${toArabicNum(h)} ساعة`
  return `بعد ${toArabicNum(h)} س ${toArabicNum(m)} د`
}

function PrayerCard({ timings }: { timings: PrayerTimings }) {
  const { colors, radius, shadows } = useTokens()
  const next = nextPrayer(timings)

  return (
    <View
      style={[
        s.prayerCard,
        { borderRadius: radius.card, ...shadows.primary, shadowColor: colors.primaryGlow },
      ]}
    >
      <LinearGradient
        colors={[colors.primary, colors.primaryLight]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.prayerGradient}
      >
        <GeometricBackground color="rgba(255,255,255,0.10)" variant="star8" tileSize={64} />

        <View style={s.prayerTop}>
          <View>
            <Text style={s.prayerNextLabel}>الصلاة القادمة</Text>
            <Text style={s.prayerNextName}>{next.label}</Text>
          </View>
          <View style={s.prayerTimeCol}>
            <Text style={s.prayerNextTime}>{formatTime(next.raw)}</Text>
            <Text style={s.prayerRemaining}>{formatRemaining(next.remaining)}</Text>
          </View>
        </View>

        <View style={s.prayerDivider} />

        <View style={s.prayerRow}>
          {PRAYERS.map(([key, label]) => {
            const isNext = key === next.key
            return (
              <View
                key={key}
                style={[
                  s.prayerItem,
                  isNext && {
                    backgroundColor: 'rgba(255,255,255,0.20)',
                    borderRadius: radius.sm,
                  },
                ]}
              >
                <Text style={[s.prayerLabel, isNext && s.prayerLabelNext]}>{label}</Text>
                <Text style={[s.prayerTime, isNext && s.prayerTimeNext]}>
                  {formatTime((timings as any)[key])}
                </Text>
              </View>
            )
          })}
        </View>
      </LinearGradient>
    </View>
  )
}

// ─────────────────────────────────────────────────────────────────────────────

function Ring({
  value, label, sub, done,
}: { value: number; label: string; sub: string; done?: boolean }) {
  const { colors } = useTokens()
  const r = 21
  const circumference = 2 * Math.PI * r

  return (
    <View style={s.ringWrap}>
      <View style={s.ring}>
        <Svg width={54} height={54} viewBox="0 0 54 54" style={s.ringSvg}>
          <Circle
            cx={27} cy={27} r={r}
            fill="none"
            stroke={alpha(colors.primary, 0.16)}
            strokeWidth={4}
          />
          <Circle
            cx={27} cy={27} r={r}
            fill="none"
            stroke={done ? colors.success : colors.primary}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={String(circumference)}
            strokeDashoffset={String(circumference * (1 - Math.min(1, value)))}
          />
        </Svg>
        {done ? (
          <Icon name="check" size={18} color={colors.success} />
        ) : (
          <Text style={[s.ringPct, { color: colors.textPrimary }]}>
            {toArabicNum(Math.round(Math.min(1, value) * 100))}٪
          </Text>
        )}
      </View>
      <Text style={[s.ringLabel, { color: colors.textPrimary }]}>{label}</Text>
      <Text style={[s.ringSub, { color: colors.textSecondary }]}>{sub}</Text>
    </View>
  )
}

// ─────────────────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter()
  const player = usePlayer()
  const { colors, radius, shadows, typography } = useTokens()

  const { lastRead, bookmarks } = useQuranStore()
  const downloads = useDownloads((s) => s.items)

  const { data: timings } = useApi(getPrayerTimes)
  const { data: reciters } = useApi(() => getReciters({ rewaya: 1 }))

  const featuredReciters = useMemo(() => (reciters ?? []).slice(0, 4), [reciters])

  const downloadBytes = useMemo(
    () => downloads.reduce((sum, d) => sum + (d.size || 0), 0),
    [downloads],
  )

  // ── Today's ward, from data we actually hold ──────────────────────────────
  const prayersDone = passedPrayers(timings ?? null)
  const readToday = isToday(lastRead?.savedAt)

  const quickAccess: { label: string; icon: IconName; route: string; gold?: boolean }[] = [
    { label: 'المصحف', icon: 'book', route: lastRead ? `/quran/${lastRead.surahId}` : '/quran/1', gold: true },
    { label: 'القراء', icon: 'headphones', route: '/reciters' },
    { label: 'أذكار', icon: 'beads', route: '/azkar', gold: true },
    { label: 'العلامات', icon: 'bookmark', route: '/quran/bookmarks' },
    { label: 'الإذاعة', icon: 'radio', route: '/radio' },
    { label: 'التحميلات', icon: 'download', route: '/downloads', gold: true },
  ]

  return (
    <Screen>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* ── Greeting ───────────────────────────────────────────────── */}
        <View style={s.greetingRow}>
          <View style={s.flex}>
            <Text style={[s.greetingSalam, { color: colors.primary }]}>
              السلام عليكم ورحمة الله
            </Text>
            <Text
              style={[s.greetingTitle, { color: colors.textPrimary, fontSize: typography.title }]}
            >
              {greeting()}
            </Text>
          </View>
          <View style={s.greetingActions}>
            <ThemeToggle size={42} />
            <PressableScale
              onPress={() => router.push('/quran/search' as any)}
              haptic="Light"
              scaleTo={0.9}
            >
              <View
                style={[
                  s.circleBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border, ...shadows.sm },
                ]}
              >
                <Icon name="search" size={19} color={colors.textPrimary} />
              </View>
            </PressableScale>
          </View>
        </View>

        {/* ── Continue reading ───────────────────────────────────────── */}
        <Stagger index={0}>
          <GlassCard style={s.heroCard} padding={22}>
            <GeometricBackground
              color={alpha(colors.secondary, 0.10)}
              variant="arabesque"
              tileSize={64}
            />
            <Text
              style={[
                s.heroVerse,
                {
                  color: colors.quranText,
                  fontSize: typography.quranDefault - 2,
                  lineHeight: (typography.quranDefault - 2) * 1.9,
                },
              ]}
            >
              وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا
            </Text>

            <View style={[s.heroDivider, { backgroundColor: colors.separator }]} />

            <View style={s.continueRow}>
              {lastRead ? (
                <Text style={[s.continueAyah, { color: colors.textSecondary }]}>
                  آية {toArabicNum(lastRead.ayahNum)}
                </Text>
              ) : null}
              <View style={s.flex} />
              <Text
                style={[
                  s.continueSurah,
                  { color: colors.textPrimary, fontSize: typography.subtitle },
                ]}
              >
                {lastRead ? lastRead.surahName : 'سورة الفاتحة'}
              </Text>
              <Icon name="bookmark" size={16} color={colors.secondary} />
            </View>

            <PressableScale
              onPress={() => router.push(`/quran/${lastRead?.surahId ?? 1}` as any)}
              haptic="Medium"
              scaleTo={0.97}
            >
              <View
                style={[
                  s.continueBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.lg, ...shadows.primary },
                ]}
              >
                <Icon name="book" size={18} color={colors.textOnPrimary} />
                <Text style={[s.continueBtnText, { color: colors.textOnPrimary }]}>
                  {lastRead ? 'متابعة القراءة' : 'ابدأ القراءة'}
                </Text>
              </View>
            </PressableScale>
          </GlassCard>
        </Stagger>

        {/* ── Today, from real state ─────────────────────────────────── */}
        <Stagger index={1}>
          <GlassCard>
            <Text
              style={[s.cardTitle, { color: colors.textPrimary, fontSize: typography.subtitle }]}
            >
              يومك
            </Text>
            <View style={s.wardRow}>
              <Ring
                value={prayersDone / 5}
                label="الصلاة"
                sub={`${toArabicNum(prayersDone)} / ٥`}
                done={prayersDone === 5}
              />
              <Ring
                value={readToday ? 1 : 0}
                label="القراءة"
                sub={readToday ? 'قرأت اليوم' : 'لم تقرأ بعد'}
                done={readToday}
              />
              <Ring
                value={Math.min(1, bookmarks.length / 10)}
                label="العلامات"
                sub={`${toArabicNum(bookmarks.length)} آية`}
              />
            </View>
          </GlassCard>
        </Stagger>

        {/* ── Prayer times ───────────────────────────────────────────── */}
        {timings ? (
          <Stagger index={2}>
            <PrayerCard timings={timings} />
          </Stagger>
        ) : null}

        {/* ── Quick access ───────────────────────────────────────────── */}
        <SectionHeading title="وصول سريع" />
        <View style={s.quickGrid}>
          {quickAccess.map((item, i) => (
            <Stagger key={item.label} index={i} style={s.quickCell}>
              <PressableScale
                onPress={() => router.push(item.route as any)}
                haptic="Light"
                scaleTo={0.94}
              >
                <SurfaceCard padding={16} style={s.quickCard}>
                  <IconBadge
                    icon={item.icon}
                    color={item.gold ? colors.secondary : colors.primary}
                    size={46}
                    round
                  />
                  <Text style={[s.quickLabel, { color: colors.textPrimary }]}>
                    {item.label}
                  </Text>
                </SurfaceCard>
              </PressableScale>
            </Stagger>
          ))}
        </View>

        {/* ── Offline library ────────────────────────────────────────── */}
        {downloads.length > 0 ? (
          <>
            <SectionHeading
              title="متاح بدون إنترنت"
              meta={formatBytes(downloadBytes)}
              onMore={() => router.push('/downloads' as any)}
            />
            <View style={s.rowList}>
              {downloads.slice(0, 3).map((d, i) => (
                <Stagger key={d.id} index={i}>
                  <ListRow
                    title={d.title}
                    subtitle={(d.reciterName ? d.reciterName + ' · ' : '') + formatBytes(d.size)}
                    leading={<IconBadge icon="download" color={colors.success} />}
                    noChevron
                    trailing={<Icon name="play" size={18} color={colors.primary} />}
                    onPress={() => router.push('/downloads' as any)}
                  />
                </Stagger>
              ))}
            </View>
          </>
        ) : null}

        {/* ── Reciters ───────────────────────────────────────────────── */}
        {featuredReciters.length > 0 ? (
          <>
            <SectionHeading
              title="قرّاء مختارون"
              onMore={() => router.push('/reciters' as any)}
            />
            <View style={s.rowList}>
              {featuredReciters.map((r, i) => (
                <Stagger key={String(r.id)} index={i}>
                  <ListRow
                    title={r.name ?? 'قارئ'}
                    subtitle={r.moshaf?.[0]?.name ?? ''}
                    leading={<IconBadge icon="mic" color={colors.secondary} />}
                    onPress={() =>
                      router.push({
                        pathname: '/reciters/[id]',
                        params: { id: String(r.id), data: JSON.stringify(r) },
                      })
                    }
                  />
                </Stagger>
              ))}
            </View>
          </>
        ) : null}

        {/* ── Salawat ────────────────────────────────────────────────── */}
        <View style={s.salawatWrap}>
          <SurfaceCard tone accent={colors.secondary} padding={18}>
            <Text
              style={[
                s.salawatText,
                { color: colors.quranText, fontSize: typography.bodyLarge },
              ]}
            >
              اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّد ﷺ
            </Text>
          </SurfaceCard>
        </View>
      </ScrollView>
    </Screen>
  )
}

const s = StyleSheet.create({
  content: { paddingBottom: 150 },
  flex: { flex: 1 },

  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
  },
  greetingSalam: { fontSize: 13, fontWeight: '600', textAlign: 'right' },
  greetingTitle: { fontWeight: '700', marginTop: 2, textAlign: 'right' },
  greetingActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  heroCard: { marginTop: 10 },
  heroVerse: { textAlign: 'center' },
  heroDivider: { height: StyleSheet.hairlineWidth, marginVertical: 16 },

  cardTitle: { fontWeight: '700', marginBottom: 14, textAlign: 'right' },

  continueRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  continueSurah: { fontWeight: '700' },
  continueAyah: { fontSize: 12 },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
  },
  continueBtnText: { fontWeight: '700', fontSize: 15 },

  wardRow: { flexDirection: 'row', justifyContent: 'space-around' },
  ringWrap: { alignItems: 'center', gap: 5, minWidth: 78 },
  ring: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  ringSvg: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  ringPct: { fontSize: 11, fontWeight: '700' },
  ringLabel: { fontSize: 11, fontWeight: '600' },
  ringSub: { fontSize: 10 },

  prayerCard: { marginHorizontal: 16, marginTop: 14, overflow: 'hidden' },
  prayerGradient: { padding: 20 },
  prayerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  prayerTimeCol: { alignItems: 'flex-end' },
  prayerNextLabel: { color: 'rgba(255,255,255,0.80)', fontSize: 12 },
  prayerNextName: { color: '#fff', fontSize: 25, fontWeight: '700', marginTop: 2 },
  prayerNextTime: { color: '#fff', fontSize: 28, fontWeight: '700' },
  prayerRemaining: { color: 'rgba(255,255,255,0.80)', fontSize: 12, marginTop: 2 },
  prayerDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginVertical: 16,
  },
  prayerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  prayerItem: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    minWidth: 54,
  },
  prayerLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11 },
  prayerLabelNext: { color: '#fff', fontWeight: '700' },
  prayerTime: { color: 'rgba(255,255,255,0.92)', fontSize: 12, fontWeight: '600' },
  prayerTimeNext: { color: '#fff', fontWeight: '700' },

  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingHorizontal: 16 },
  quickCell: { width: '31%', flexGrow: 1 },
  quickCard: { alignItems: 'center', gap: 9 },
  quickLabel: { fontSize: 12, fontWeight: '600' },

  salawatWrap: { paddingHorizontal: 16, marginTop: 22 },
  salawatText: { textAlign: 'center', lineHeight: 34 },

  rowList: { paddingHorizontal: 16, gap: 10 },
})
