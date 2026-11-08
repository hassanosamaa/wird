import React, { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  getPrayerTimes, getRadios, SURAH_NAMES,
  type PrayerTimings, type RadioStation,
} from '@/api'
import { useApi } from '@/hooks/useApi'
import { usePlayer } from '@/contexts/PlayerContext'
import { useQuranStore } from '@/store/quran'
import { useDownloads } from '@/store/downloads'
import { usePrayerSettings } from '@/store/prayer'
import { useDaily, type DailyTask } from '@/store/daily'
import { ChecklistEditor } from '@/components/ChecklistEditor'
import { KhatmahGoal } from '@/components/KhatmahGoal'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { GlassCard } from '@/components/GlassCard'
import { GeometricBackground } from '@/components/GeometricBackground'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Screen, SurfaceCard, SectionHeading, IconBadge, Stagger } from '@/components/ui'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import type { AudioItem } from '@/data'

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/**
 * The voices the home screen keeps to hand.
 *
 * Matched on the name rather than the id: ids are not stable enough to
 * hard-code, and most of these reciters have two or three stations, any of
 * which will do.
 *
 * `morning` is the one the day opens with — a habit wants the same voice,
 * not a different one each morning.
 */
const FEATURED: { match: string; label: string; morning?: boolean }[] = [
  { match: 'محمود علي البنا', label: 'محمود علي البنا', morning: true },
  { match: 'عبدالباسط عبدالصمد', label: 'عبد الباسط عبد الصمد' },
  { match: 'محمود خليل الحصري', label: 'محمود خليل الحصري' },
  { match: 'محمد صديق المنشاوي', label: 'محمد صديق المنشاوي' },
  { match: 'مشاري العفاسي', label: 'مشاري العفاسي' },
]

/**
 * Spaces out, so a name written "عبد الباسط" finds one stored as
 * "عبدالباسط". Harakat and the tatweel go with them, for the same reason.
 */
function squash(value: string | null | undefined): string {
  return String(value ?? '').replace(/[\s\u064B-\u0652\u0640]/g, '')
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return 'قيامٌ مبارك'
  if (h < 12) return 'صباح الخير'
  if (h < 17) return 'نهارك طيّب'
  return 'مساء الخير'
}

// ─────────────────────────────────────────────────────────────────────────────
// Prayer times
// ─────────────────────────────────────────────────────────────────────────────

const PRAYERS: [keyof PrayerTimings, string][] = [
  ['Fajr', 'الفجر'],
  ['Dhuhr', 'الظهر'],
  ['Asr', 'العصر'],
  ['Maghrib', 'المغرب'],
  ['Isha', 'العشاء'],
]

function toMinutes(raw: unknown): number | null {
  const m = String(raw ?? '').match(/(\d{1,2}):(\d{2})/)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

/** "17:08" -> "٥:٠٨ م" — the clock most people here read. */
function arabicClock(raw: unknown): string {
  const at = toMinutes(raw)
  if (at == null) return '—'
  const h24 = Math.floor(at / 60)
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  const suffix = h24 < 12 ? 'ص' : 'م'
  return `${toArabicNum(h12)}:${toArabicNum(String(at % 60).padStart(2, '0'))} ${suffix}`
}


function nextPrayer(timings: PrayerTimings) {
  const now = new Date().getHours() * 60 + new Date().getMinutes()
  for (const [key, label] of PRAYERS) {
    const at = toMinutes(timings[key])
    if (at != null && at > now) return { key, label, at, left: at - now }
  }
  // Past Isha, the next one is tomorrow's Fajr.
  const fajr = toMinutes(timings.Fajr)
  return fajr == null
    ? { key: 'Fajr' as const, label: 'الفجر', at: 0, left: 0 }
    : { key: 'Fajr' as const, label: 'الفجر', at: fajr, left: fajr + 24 * 60 - now }
}

function formatLeft(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h <= 0) return `بعد ${toArabicNum(m)} دقيقة`
  return `بعد ${toArabicNum(h)} ساعة و${toArabicNum(m)} دقيقة`
}

// ─────────────────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter()
  const player = usePlayer()
  const { colors, radius, shadows, typography } = useTokens()

  const { lastRead, khatmah, bookmarks } = useQuranStore()

  /**
   * The verse this card offers to return to.
   *
   * A flag the reader put down themselves outranks the place the page
   * happened to be left at: one was chosen, the other only happened. Where
   * nothing is flagged, the last place read is still better than nothing.
   */
  const resume = useMemo(() => {
    const flagged = bookmarks[0]
    if (flagged) {
      return {
        surahId: flagged.surahId,
        ayahNum: flagged.ayahNum,
        surahName: flagged.surahName,
        fromBookmark: true,
      }
    }
    if (lastRead) {
      return {
        surahId: lastRead.surahId,
        ayahNum: lastRead.ayahNum,
        surahName: lastRead.surahName,
        fromBookmark: false,
      }
    }
    return null
  }, [bookmarks, lastRead])
  const downloads = useDownloads((s) => s.items)
  const { city, country, method } = usePrayerSettings()

  const { data: timings } = useApi(
    () => getPrayerTimes(city, country, method),
    [city, country, method],
  )
  const { data: radios } = useApi(() => getRadios({ language: 'ar' }))

  const next = timings ? nextPrayer(timings) : null

  /**
   * One station to put forward, chosen by the hour.
   *
   * The list runs to hundreds and picking from it is a chore, so the home
   * screen names one. It turns over through the day rather than being random,
   * so the morning station is the morning station each morning and becomes
   * something to expect rather than a surprise.
   */
  /**
   * The named stations, in the order they are shown.
   *
   * Between five and eleven the morning voice leads; the rest of the day
   * they keep the order above. A station whose name carries 'ترجمة' is a
   * translation of the meanings read in another language, not the
   * recitation, so it is passed over.
   */
  const isMorning = new Date().getHours() >= 5 && new Date().getHours() < 11

  const featured = useMemo(() => {
    if (!radios?.length) return []

    const found = FEATURED.map((f) => {
      const hit = radios.find((r) =>
        squash(r.name).includes(squash(f.match)) && !/ترجمة/.test(r.name ?? ''),
      )
      return hit ? { ...hit, label: f.label, morning: Boolean(f.morning) } : null
    }).filter((x): x is NonNullable<typeof x> => x != null)

    if (isMorning) {
      const lead = found.filter((x) => x.morning)
      const rest = found.filter((x) => !x.morning)
      return [...lead, ...rest]
    }
    return found
  }, [radios, isMorning])

  const recent = useMemo(() => downloads.slice(0, 3), [downloads])

  return (
    <Screen>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* ── Greeting ──────────────────────────────────────────────── */}
        <View style={s.greetingRow}>
          <View style={s.flex}>
            <Text style={[s.salam, { color: colors.primary }]}>
              السلام عليكم ورحمة الله
            </Text>
            <Text
              style={[s.greeting, { color: colors.textPrimary, fontSize: typography.title }]}
            >
              {greeting()}
            </Text>
          </View>
          <View style={s.greetingActions}>
            <ThemeToggle size={42} />
            <PressableScale
              onPress={() => router.push('/quran/search' as never)}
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

        {/* ── Where the reading stopped ─────────────────────────────── */}
        <Stagger index={0}>
          <PressableScale
            onPress={() =>
              router.push(
                (resume
                  ? `/quran/${resume.surahId}?ayah=${resume.ayahNum}`
                  : '/quran/1') as never
              )
            }
            haptic="Medium"
            scaleTo={0.98}
          >
            <GlassCard style={s.hero} padding={22}>
              <GeometricBackground
                color={alpha(colors.secondary, 0.1)}
                variant="arabesque"
                tileSize={64}
              />
              <Text style={[s.heroLabel, { color: colors.textSecondary }]}>
                {!resume
                  ? 'ابدأ المصحف'
                  : resume.fromBookmark
                    ? 'علامتك عند'
                    : 'توقّفت عند'}
              </Text>
              <Text
                style={[s.heroTitle, { color: colors.textPrimary, fontSize: typography.title }]}
              >
                {resume
                  ? (SURAH_NAMES[resume.surahId] ?? resume.surahName)
                  : 'سورة الفاتحة'}
              </Text>
              {resume ? (
                <Text style={[s.heroAyah, { color: colors.textSecondary }]}>
                  الآية {toArabicNum(resume.ayahNum)}
                </Text>
              ) : null}

              <View
                style={[
                  s.heroBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.md, ...shadows.primary },
                ]}
              >
                <Icon name="book" size={16} color={colors.textOnPrimary} />
                <Text style={[s.heroBtnText, { color: colors.textOnPrimary }]}>
                  {resume ? 'تابع القراءة' : 'افتح المصحف'}
                </Text>
              </View>
            </GlassCard>
          </PressableScale>
        </Stagger>

        {/* ── The day, as four things ───────────────────────────────── */}
        <Stagger index={1}>
          <SectionHeading title="وردك اليوم" />
          <DailyChecklist dailyPages={khatmah.dailyPages} />
        </Stagger>

        {/* ── The next prayer ───────────────────────────────────────── */}
        {next && timings ? (
          <Stagger index={2}>
            <PressableScale
              onPress={() => router.push('/prayer' as never)}
              haptic="Light"
              scaleTo={0.98}
            >
              <SurfaceCard padding={16} tone>
                <View style={s.prayerRow}>
                  <IconBadge icon="mosque" size={44} />
                  <View style={s.flex}>
                    <Text style={[s.cardLabel, { color: colors.textSecondary }]}>
                      الصلاة القادمة
                    </Text>
                    <Text style={[s.cardTitle, { color: colors.textPrimary }]}>
                      {next.label} · {arabicClock(timings[next.key])}
                    </Text>
                  </View>
                  <Text style={[s.prayerLeft, { color: colors.primary }]}>
                    {formatLeft(next.left)}
                  </Text>
                </View>
              </SurfaceCard>
            </PressableScale>
          </Stagger>
        ) : null}

        {/* ── The khatmah, against the clock ────────────────────────── */}
        <Stagger index={3}>
          <SectionHeading title="ختمتك" />
          <KhatmahGoal />
        </Stagger>

        {/* ── The voices worth coming back to ──────────────────────── */}
        {featured.length ? (
          <Stagger index={4}>
            <SectionHeading
              title="إذاعاتك"
              moreLabel="الكل"
              onMore={() => router.push('/radio' as never)}
            />
            <SurfaceCard padding={0}>
              {featured.map((station, i) => {
                const slug = `radio-${station.id}`
                const isCurrent = player.current?.slug === slug
                const isPlaying = isCurrent && player.playing

                return (
                  <PressableScale
                    key={slug}
                    onPress={() => {
                      if (isCurrent) { player.toggle(); return }
                      player.play({
                        slug,
                        title: station.name ?? 'إذاعة',
                        sheikh: 'بث مباشر',
                        category: 'lectures',
                        parentId: '',
                        order: 0,
                        duration: 'مباشر',
                        size: '—',
                        description: '',
                        published: true,
                        version: 1,
                        url: station.url ?? '',
                      })
                    }}
                    haptic="Medium"
                    scaleTo={0.98}
                  >
                    <View
                      style={[
                        s.dailyRow,
                        i < featured.length - 1
                          ? {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: colors.separator,
                            }
                          : null,
                      ]}
                    >
                      <IconBadge icon="radio" size={40} color={colors.secondary} />
                      <View style={s.flex}>
                        <Text
                          style={[s.cardTitle, { color: colors.textPrimary }]}
                          numberOfLines={1}
                        >
                          {station.label}
                        </Text>
                        <Text style={[s.checkHint, { color: colors.textSecondary }]}>
                          {/* Only a morning station while it is morning. */}
                          {station.morning && isMorning ? 'إذاعة الصباح' : 'بث مباشر'}
                        </Text>
                      </View>
                      <View
                        style={[
                          s.playDot,
                          {
                            backgroundColor: isPlaying
                              ? colors.primary
                              : alpha(colors.primary, 0.14),
                            borderRadius: radius.full,
                          },
                        ]}
                      >
                        <Icon
                          name={isPlaying ? 'pause' : 'play'}
                          size={16}
                          color={isPlaying ? colors.textOnPrimary : colors.primary}
                        />
                      </View>
                    </View>
                  </PressableScale>
                )
              })}
            </SurfaceCard>
          </Stagger>
        ) : null}

        {/* ── What is already on the device ────────────────────────── */}
        {recent.length ? (
          <Stagger index={5}>
            <SectionHeading
              title="محفوظ عندك"
              moreLabel="الكل"
              onMore={() => router.push('/downloads' as never)}
            />
            <SurfaceCard padding={0}>
              {recent.map((d, i) => (
                <DailyRow
                  key={d.id}
                  icon="headphones"
                  label={d.title}
                  hint={d.reciterName ?? 'يعمل بدون إنترنت'}
                  divided={i < recent.length - 1}
                  onPress={() =>
                    player.play({
                      slug: d.id,
                      title: d.title,
                      sheikh: d.reciterName ?? '',
                      category: 'quran',
                      parentId: '',
                      order: d.surahId ?? 0,
                      duration: '—',
                      size: '—',
                      description: '',
                      published: true,
                      version: 1,
                      url: d.localUri,
                    })
                  }
                />
              ))}
            </SurfaceCard>
          </Stagger>
        ) : null}
      </ScrollView>
    </Screen>
  )
}

/**
 * The four marks of a day.
 *
 * Three are yes or no; the prayers are counted, because four of five is the
 * answer often enough that a single tick would be a lie either way.
 */
/**
 * The day's list, as the reader has arranged it.
 *
 * Nothing here is fixed any more: the rows come from the store, where they
 * can be renamed, reordered, added to or taken out. The one thing the card
 * still knows by itself is that a counted task — the five prayers — is ticked
 * off a step at a time rather than all at once.
 */
function DailyChecklist({ dailyPages }: { dailyPages: number }) {
  const { colors, radius } = useTokens()
  const { tasks, todayProgress, toggle, setCount } = useDaily()
  const progress = todayProgress()
  const [editing, setEditing] = useState(false)

  const isDone = (task: DailyTask) => (progress[task.id] ?? 0) >= task.target
  const done = tasks.filter(isDone).length

  /** The only hint the app can fill in better than the reader can. */
  const hintFor = (task: DailyTask) => {
    if (task.builtin === 'wird') return `${toArabicNum(dailyPages)} صفحات`
    if (task.kind === 'count') {
      return `${toArabicNum(progress[task.id] ?? 0)} من ${toArabicNum(task.target)}`
    }
    return null
  }

  return (
    <>
      <SurfaceCard padding={0}>
        <View style={[s.checkHead, { borderBottomColor: colors.separator }]}>
          <Text style={[s.checkHeadText, { color: colors.textSecondary }]}>
            {tasks.length
              ? `${toArabicNum(done)} من ${toArabicNum(tasks.length)} تمّت`
              : 'لا توجد مهام بعد'}
          </Text>

          <View style={s.dots}>
            {tasks.slice(0, 8).map((task, i) => (
              <View
                key={task.id}
                style={[
                  s.dot,
                  {
                    backgroundColor: i < done
                      ? colors.primary
                      : alpha(colors.textSecondary, 0.2),
                  },
                ]}
              />
            ))}
          </View>

          <PressableScale onPress={() => setEditing(true)} haptic="Light" scaleTo={0.9}>
            <View style={s.editBtn}>
              <Icon name="edit" size={15} color={colors.textSecondary} />
            </View>
          </PressableScale>
        </View>

        {tasks.map((task, index) => {
          const checked = isDone(task)
          const hint = hintFor(task)
          const last = index === tasks.length - 1

          return (
            <PressableScale
              key={task.id}
              onPress={() =>
                task.kind === 'count'
                  // Round back to nothing once the last one is counted, so a
                  // miscount is one more tap to put right rather than a trap.
                  ? setCount(task.id, checked ? 0 : (progress[task.id] ?? 0) + 1)
                  : toggle(task.id)
              }
              haptic="Light"
              scaleTo={0.98}
            >
              <View
                style={[
                  s.checkRow,
                  {
                    borderBottomColor: colors.separator,
                    borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
                  },
                ]}
              >
                <View
                  style={[
                    s.box,
                    {
                      borderRadius: radius.sm,
                      borderColor: checked ? colors.primary : colors.border,
                      backgroundColor: checked ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  {checked ? (
                    <Icon name="check" size={14} color={colors.textOnPrimary} />
                  ) : null}
                </View>
                <View style={s.flex}>
                  <Text
                    style={[
                      s.checkLabel,
                      {
                        color: checked ? colors.textSecondary : colors.textPrimary,
                        textDecorationLine: checked ? 'line-through' : 'none',
                      },
                    ]}
                  >
                    {task.label}
                  </Text>
                  {hint ? (
                    <Text style={[s.checkHint, { color: colors.textSecondary }]}>{hint}</Text>
                  ) : null}
                </View>
              </View>
            </PressableScale>
          )
        })}

        {tasks.length === 0 ? (
          <PressableScale onPress={() => setEditing(true)} haptic="Light" scaleTo={0.98}>
            <View style={s.checkRow}>
              <Icon name="plus" size={16} color={colors.primary} />
              <Text style={[s.checkLabel, { color: colors.primary }]}>
                أضِف إلى قائمة يومك
              </Text>
            </View>
          </PressableScale>
        ) : null}
      </SurfaceCard>

      <ChecklistEditor visible={editing} onClose={() => setEditing(false)} />
    </>
  )
}


function DailyRow({
  icon, label, hint, onPress, divided = false,
}: {
  icon: IconName
  label: string
  hint: string
  onPress: () => void
  divided?: boolean
}) {
  const { colors } = useTokens()
  return (
    <PressableScale onPress={onPress} haptic="Light" scaleTo={0.98}>
      <View
        style={[
          s.dailyRow,
          divided
            ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }
            : null,
        ]}
      >
        <IconBadge icon={icon} size={40} />
        <View style={s.flex}>
          <Text style={[s.cardTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={[s.checkHint, { color: colors.textSecondary }]} numberOfLines={1}>
            {hint}
          </Text>
        </View>
        <View style={s.chevron}>
          <Icon name="chevron" size={16} color={colors.textSecondary} />
        </View>
      </View>
    </PressableScale>
  )
}

const s = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 150, gap: 14 },
  flex: { flex: 1 },

  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 4 },
  greetingActions: { flexDirection: 'row', gap: 8 },
  salam: { fontSize: 12, fontWeight: '700' },
  greeting: { fontWeight: '800', marginTop: 2 },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },

  hero: { overflow: 'hidden' },
  heroLabel: { fontSize: 12, fontWeight: '600' },
  heroTitle: { fontWeight: '800', marginTop: 4 },
  heroAyah: { fontSize: 13, marginTop: 2 },
  heroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    marginTop: 16,
  },
  heroBtnText: { fontSize: 14, fontWeight: '700' },

  checkHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  editBtn: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  checkHeadText: { fontSize: 12, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },

  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  box: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  checkLabel: { fontSize: 14, fontWeight: '700' },
  checkHint: { fontSize: 11, marginTop: 2 },

  prayersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  prayerDots: { flexDirection: 'row', gap: 6 },
  prayerDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5 },

  prayerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardLabel: { fontSize: 11, fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  prayerLeft: { fontSize: 12, fontWeight: '700' },
  playDot: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },

  dailyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  chevron: { transform: [{ rotate: '90deg' }] },
})
