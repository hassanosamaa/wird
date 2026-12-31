import React, { useEffect, useMemo, useState } from 'react'
import { AppState, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
  AZKAR_MORNING_ID, AZKAR_EVENING_ID, AZKAR_AFTER_PRAYER_ID, azkarRepeats, type PrayerTimings,
} from '@/api'
import { PRAYERS, marksOf, prayerWindows } from '@/prayers'
import { useAzkarProgress } from '@/store/azkarProgress'
import { useDaily } from '@/store/daily'
import { useQuranStore } from '@/store/quran'
import { useMyBook } from '@/store/myBook'
import { dailyPlan, todayKey as videoDayKey, useDailyVideo } from '@/dailyVideo'
import { Icon, type IconName } from '@/components/Icons'
import { PressableScale } from '@/components/PressableScale'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'

/** The local calendar day, the one the reader is in. */
function dayKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** The reminders put away today with «تمّ», so the next one takes their place. */
const useNudgeHidden = create<{ day: string; hidden: string[]; hide: (id: string) => void }>()(
  persist(
    (set, get) => ({
      day: dayKey(),
      hidden: [],
      hide: (id) => {
        const today = dayKey()
        const kept = get().day === today ? get().hidden : []
        set({ day: today, hidden: [...kept, id] })
      },
    }),
    { name: 'home-nudge', storage: createJSONStorage(() => AsyncStorage) },
  ),
)

interface Nudge {
  id: string
  icon: IconName
  /** The small line above: why now. */
  kicker: string
  title: string
  note: string
  /** Where a tap takes the reader. */
  href: string | { pathname: string; params: Record<string, string> }
}

/** How long after an adhan its adhkar are asked for. */
const AFTER_PRAYER_MINUTES = 45
/** How long after Isha the Mulk starts to be asked for: the hour of sleep. */
const MULK_AFTER_ISHA = 60

const azkarHref = (id: number, title: string) => ({
  pathname: '/azkar/[id]',
  params: { id: String(id), title },
})

/**
 * Whatever matters most right now, as one quiet line on the home page.
 *
 * Things with an hour come first, while their hour is open and they are not
 * done: the adhkar after the prayer just called, the morning's, the
 * evening's, Friday's Kahf, the fast tomorrow, the Mulk before sleep. Then
 * today's video and the Quran wird. When none of those is owed, one of the
 * open-ended good things, turned over through the day. «تمّ» puts a
 * reminder away for the rest of the day and the next one takes its place.
 */
export function HomeNudge({ timings }: { timings?: PrayerTimings }) {
  const router = useRouter()
  const { colors, radius } = useTokens()

  // The minute, kept current: the right reminder changes as the day goes on.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') setNow(new Date()) })
    return () => { clearInterval(t); sub.remove() }
  }, [])

  const today = dayKey(now)
  const hiddenDay = useNudgeHidden((st) => st.day)
  const hiddenList = useNudgeHidden((st) => st.hidden)
  const hide = useNudgeHidden((st) => st.hide)
  const hidden = hiddenDay === today ? hiddenList : []

  const azkar = useAzkarProgress()
  const progressDay = useDaily((st) => st.day)
  const progress = useDaily((st) => st.progress)
  const dayProgress = progressDay === today ? progress : {}
  const khatmah = useQuranStore((st) => st.khatmah)
  const wirdPlan = useQuranStore((st) => st.wirdPlan)
  const bookId = useMyBook((st) => st.bookId)
  const videoFile = useDailyVideo((st) => st.file)
  const videoSeen = useDailyVideo((st) => st.seen)
  const video = useMemo(() => dailyPlan(videoFile).today, [videoFile])

  const nudge = useMemo<Nudge | null>(() => {
    const mins = now.getHours() * 60 + now.getMinutes()
    const marks = marksOf(timings)
    const at = (k: keyof typeof marks) => marks[k] ?? null
    const weekday = now.getDay()
    const setDone = (id: number) => {
      const totals = azkarRepeats(id)
      return totals.length > 0 && azkar.done(String(id), totals) >= totals.length
    }
    const ticked = (id: string) => (dayProgress[id] ?? 0) > 0

    const owed: Nudge[] = []

    // The adhkar after the prayer whose adhan was just called.
    const windows = prayerWindows(timings)
    const slot = windows.findIndex((w) => w.from != null && mins >= w.from && mins < w.from + AFTER_PRAYER_MINUTES)
    const afterMask = dayProgress['after-prayer'] ?? 0
    if (slot >= 0 && !(afterMask & (1 << slot))) {
      owed.push({
        id: `after-${slot}`,
        icon: 'prayers',
        kicker: `بعد صلاة ${PRAYERS[slot].label}`,
        title: 'أذكار بعد الصلاة',
        note: 'دقيقتين بعد التسليم، قبل ما تقوم.',
        href: azkarHref(AZKAR_AFTER_PRAYER_ID, 'أذكار بعد الصلاة'),
      })
    }

    // The morning's, from Fajr to Dhuhr.
    const fajr = at('fajr'), dhuhr = at('dhuhr'), asr = at('asr'), maghrib = at('maghrib'), isha = at('isha')
    const inMorning = fajr != null && dhuhr != null ? mins >= fajr && mins < dhuhr : mins >= 5 * 60 && mins < 12 * 60
    if (inMorning && !setDone(AZKAR_MORNING_ID)) {
      owed.push({
        id: 'morning',
        icon: 'adhkarMorning',
        kicker: 'وقتها دلوقتي',
        title: 'أذكار الصباح',
        note: 'لسه ما قرأتهاش النهارده — حصّن يومك من أوله.',
        href: azkarHref(AZKAR_MORNING_ID, 'أذكار الصباح'),
      })
    }

    // The evening's, from Asr to the end of the day.
    const inEvening = asr != null ? mins >= asr : mins >= 15 * 60
    if (inEvening && !setDone(AZKAR_EVENING_ID)) {
      owed.push({
        id: 'evening',
        icon: 'adhkarEvening',
        kicker: 'وقتها دلوقتي',
        title: 'أذكار المساء',
        note: 'لسه ما قرأتهاش النهارده — اختم يومك بيها.',
        href: azkarHref(AZKAR_EVENING_ID, 'أذكار المساء'),
      })
    }

    // Al-Kahf: from Thursday's sunset through Friday.
    const kahfNight = weekday === 4 && (maghrib != null ? mins >= maghrib : mins >= 18 * 60)
    if ((weekday === 5 || kahfNight) && !ticked('kahf')) {
      owed.push({
        id: 'kahf',
        icon: 'mushaf',
        kicker: weekday === 5 ? 'يوم الجمعة' : 'ليلة الجمعة',
        title: 'سورة الكهف',
        note: 'نورٌ لك ما بين الجمعتين.',
        href: '/quran/18',
      })
    }

    // Tomorrow is Monday or Thursday: the fast, said the evening before.
    const eveBefore = (weekday === 0 || weekday === 3) && (asr != null ? mins >= asr : mins >= 15 * 60)
    if (eveBefore) {
      owed.push({
        id: 'fast',
        icon: 'fast',
        kicker: weekday === 0 ? 'بكرة الاثنين' : 'بكرة الخميس',
        title: 'انوِ الصيام',
        note: 'تُعرض الأعمال يوم الاثنين والخميس، فأحبّ أن يُعرض عملك وأنت صائم.',
        href: '/prayer',
      })
    }

    // The Mulk, an hour after Isha and on to the end of the day.
    const sleepHour = isha != null ? mins >= isha + MULK_AFTER_ISHA : mins >= 21 * 60
    if (sleepHour && !ticked('mulk')) {
      owed.push({
        id: 'mulk',
        icon: 'dayNight',
        kicker: 'قبل النوم',
        title: 'سورة الملك',
        note: 'المانعة من عذاب القبر — عشر دقايق قبل ما تنام.',
        href: '/quran/67',
      })
    }

    // Today's video, not yet watched.
    if (video && videoSeen !== videoDayKey()) {
      owed.push({
        id: 'video',
        icon: 'play',
        kicker: 'معلومة اليوم',
        title: video.title ? `«${video.title}»` : 'فيديو اليوم',
        note: 'دقيقة تتعلّم فيها حاجة جديدة.',
        href: '/daily-play',
      })
    }

    // The Quran wird, not yet read today.
    const pagesToday = khatmah.history?.[today] ?? 0
    if (khatmah.dailyPages > 0 && pagesToday < khatmah.dailyPages && !ticked('wird')) {
      owed.push({
        id: 'wird',
        icon: 'quranWird',
        kicker: 'وردك',
        title: 'اقرأ وردك',
        note: pagesToday > 0
          ? `فاضلك ${toArabicNum(khatmah.dailyPages - pagesToday)} من ${toArabicNum(khatmah.dailyPages)} صفحات النهارده.`
          : `${toArabicNum(khatmah.dailyPages)} صفحات النهارده — ولو آية.`,
        href: wirdPlan ? `/quran/${wirdPlan.from[0]}?ayah=${wirdPlan.from[1]}` : '/quran/khatmah',
      })
    }

    const first = owed.find((n) => !hidden.includes(n.id))
    if (first) return first

    // Nothing owed: one of the open-ended good things, a new one every few hours.
    const open = ([
      { id: 'istighfar', icon: 'astaghfirullah', kicker: 'دقيقة فاضية؟', title: 'أستغفر الله', note: 'املأ صحيفتك — مئة استغفار في دقيقتين.', href: '/tasbih?dhikr=istighfar&target=100' },
      { id: 'ayah', icon: 'tafsir', kicker: 'آية اليوم', title: 'آية وتفسيرها', note: 'آية واحدة تقف عندها وتفهمها.', href: '/quran/ayah' },
      { id: 'seerah', icon: 'read', kicker: 'من السيرة', title: 'السيرة النبوية', note: 'اقرا أو اسمع فصل من حياة النبي ﷺ.', href: '/seerah' },
      { id: 'trivia', icon: 'games', kicker: 'العب واستفد', title: 'سؤال وجواب', note: 'اختبر معلوماتك الدينية في دقيقتين.', href: '/trivia' },
      ...(bookId ? [{ id: 'mybook', icon: 'book' as IconName, kicker: 'كتابك', title: 'اقرأ في كتابك', note: 'صفحة النهارده من الكتاب اللي بدأته.', href: '/mybook' }] : []),
      { id: 'dua', icon: 'heart', kicker: 'ادعُ', title: 'دعاء من السنة', note: 'ادعُ ربك بدعاء النبي ﷺ.', href: '/sunnah-duas' },
    ] as Nudge[]).filter((n) => !hidden.includes(n.id))
    if (!open.length) return null
    const turn = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86_400_000) * 8
      + Math.floor(now.getHours() / 3)
    return open[turn % open.length]
  }, [now, timings, azkar, dayProgress, khatmah, wirdPlan, bookId, video, videoSeen, hidden, today])

  if (!nudge) return null

  return (
    <PressableScale onPress={() => router.push(nudge.href as never)} haptic="Light" scaleTo={0.98}>
      <View
        style={[
          s.card,
          { borderRadius: radius.xl, backgroundColor: alpha(colors.bgFrom, 0.72), borderColor: colors.borderStrong },
        ]}
      >
        <View style={[s.badge, { backgroundColor: colors.goldWash, borderColor: alpha(colors.primary, 0.45) }]}>
          <Icon name={nudge.icon} size={22} color={colors.primary} />
        </View>
        <View style={s.body}>
          <Text style={[s.kicker, { color: colors.primary }]} numberOfLines={1}>{nudge.kicker}</Text>
          <Text style={[s.title, { color: colors.textPrimary }]} numberOfLines={1}>{nudge.title}</Text>
          <Text style={[s.note, { color: colors.textSecondary }]} numberOfLines={2}>{nudge.note}</Text>
        </View>
        <PressableScale
          onPress={() => hide(nudge.id)}
          haptic="Light"
          scaleTo={0.9}
          accessibilityLabel="تمّ، اخفيها النهارده"
        >
          <View style={[s.done, { borderColor: colors.borderControl }]}>
            <Icon name="check" size={13} color={colors.textSecondary} />
            <Text style={[s.doneTxt, { color: colors.textSecondary }]}>تمّ</Text>
          </View>
        </PressableScale>
      </View>
    </PressableScale>
  )
}

function toArabicNum(n: number | string) {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 14, paddingStart: 14, paddingEnd: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1,
  },
  body: { flex: 1, gap: 2 },
  kicker: { fontSize: 11.5, fontWeight: '700', textAlign: 'left' },
  title: { fontSize: 16.5, fontWeight: '800', textAlign: 'left' },
  note: { fontSize: 12.5, lineHeight: 19, textAlign: 'left' },
  done: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 10,
    borderRadius: 16, borderWidth: 1,
  },
  doneTxt: { fontSize: 12, fontWeight: '700' },
})
