import React, { useEffect, useMemo, useState } from 'react'
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  AZKAR_MORNING_ID, AZKAR_EVENING_ID, AZKAR_AFTER_PRAYER_ID, azkarRepeats, SURAH_NAMES, type PrayerTimings,
} from '@/api'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { PressableScale } from '@/components/PressableScale'
import { Icon } from '@/components/Icons'
import { GlassLayers, useGlass } from '@/components/CoverPage'
import { QiyamAlarmSheet } from '@/components/QiyamAlarmSheet'
import { SurfaceCard } from '@/components/ui'
import {
  useDaily, LEVEL_LABEL, windowOpen, windowState, opensAt, closesAt,
  type DailyTask,
} from '@/store/daily'
import {
  PRAYERS, prayerWindows, prayerState, canMarkPrayer, countPrayers,
  prayersGone as prayersGoneIn, prayersLost as prayersLostNow, marksOf,
} from '@/prayers'
import { useTasbih } from '@/store/tasbih'
import { useQuranStore } from '@/store/quran'
import { useAzkarProgress } from '@/store/azkarProgress'
import { useMyBook } from '@/store/myBook'
import { bookById } from '@/tazkiyahBooks'
import { useLap, useMarks } from '@/store/unlocks'
import { NAMES } from '@/namesOfAllah'
import { HADITHS } from '@/hadithNawawi'
import { SEERAH, SEERAH_KEY } from '@/seerah'
import { SAHABA, SAHABA_KEY } from '@/sahaba'
import { SCIENCE_BOOKS } from '@/sciences'
import { useSciences } from '@/store/sciences'
import { TAJWEED_KEY, TAJWEED_LESSONS } from '@/tajweedLessons'
import { toggleWirdRow } from '@/store/progress'
import { SUNNAH_DUAS } from '@/sunnahDuas'
import { RAWATIB, countRawatib, rawatibGone } from '@/rawatib'
import { useMemorize } from '@/store/memorize'
import { sectionsOfSurah } from '@/memorizeMap'
import { lapTitle } from '@/components/LapStage'
import { useMyBookFinished } from '@/components/BookDoneCard'

const BUILTIN_ROUTE: Record<string, string> = {
  'sunnah-prayers': '/rawatib',
  'tafsir-ayah': '/quran/ayah',
  memorize: '/quran/memorize',
  tajweed: '/tajweed',
  dua: '/sunnah-duas',
  mybook: '/mybook',
  sahaba: '/sahaba',
  sunnah: '/sunan',
  sciences: '/sciences',
}

const LESSONS_TOTAL = SCIENCE_BOOKS.reduce((n, b) => n + b.lessons, 0)

function toArabicNum(n: number | string) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d])
}

/** What the suggestions' `linkArg` means, where it names one of the wirds. */
const AZKAR_CATEGORY: Record<string, number | undefined> = {
  'الصباح': AZKAR_MORNING_ID,
  'المساء': AZKAR_EVENING_ID,
  'بعد الصلاة': AZKAR_AFTER_PRAYER_ID,
}

const WEEKDAY = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

/** The key the khatmah files a day's pages under. Local, like the day is. */
function todayKey(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return d.getFullYear() + '-' + m + '-' + day
}

/** A minute of the day as a clock reads it: ٤٢٠ → "٧:٠٠ ص". */
function clock(mins: number) {
  const h24 = Math.floor(mins / 60)
  const h = h24 % 12 === 0 ? 12 : h24 % 12
  const m = String(mins % 60).padStart(2, '0')
  return `${toArabicNum(h)}:${toArabicNum(m)} ${h24 < 12 ? 'ص' : 'م'}`
}

/**
 * The day's list, on the front page.
 *
 * Nothing here is fixed: the rows come from the store, where they can be
 * renamed, reordered, added to or taken out, and a level sets a sensible list
 * in one tap. Three things the card does that a paper list cannot:
 *
 *  - Every row that names something the app holds carries the way to it. The
 *    wird opens the mushaf at the last flag the reader put down, the adhkar
 *    open their own list, the counted dhikr opens the beads already set to the
 *    right words. A checklist that only accepts a tick makes the reader go and
 *    find the thing themselves, which is most of the reason such lists die.
 *  - Whatever the app counted, the app reads back: a dhikr from the beads, the
 *    wird from the mushaf, a set of adhkar from the adhkar screen where each
 *    one is tapped off as it is said. None of those three takes a tick, and
 *    none of them can be claimed. Everything the app cannot see — fasting,
 *    giving, holding the tongue — is still ticked by hand, because a list that
 *    congratulates someone for work they did not do is worse than no list.
 *  - Fasting Monday and Thursday is only asked for on Monday and Thursday. On
 *    a Tuesday it is neither done nor undone and does not count against the
 *    day, which would otherwise never finish.
 */
export function DailyChecklist({
  dailyPages,
  timings,
  glass,
  title,
  flush = false,
}: {
  /** Edge to edge across the screen: square corners, no side edges. */
  flush?: boolean
  /** A heading drawn inside the card, at its top. */
  title?: React.ReactNode
  dailyPages: number
  /** Today's prayer times. They close the night, and the five windows. */
  timings?: PrayerTimings
  /** Standing on a picture rather than on the page's own ground. */
  glass?: boolean
}) {
  const { colors, radius, isDark } = useTokens()
  const router = useRouter()

  const {
    tasks, level, todayProgress, toggle, setCount, toggleFlag, logToday, streak, built,
  } = useDaily()
  const beads = useTasbih()
  const azkar = useAzkarProgress()
  const myBookFinished = useMyBookFinished()
  const namesLap = useLap('names', NAMES.length)
  const hadithLap = useLap('hadith', HADITHS.length)
  // The seerah is open whole: the row counts the chapters marked so far.
  const seerahDone = Object.keys(useMarks(SEERAH_KEY, SEERAH.length)).length
  const sahabaDone = Object.keys(useMarks(SAHABA_KEY, SAHABA.length)).length
  const lessonsDone = useSciences((s) => SCIENCE_BOOKS.reduce((n, b) => n + (s.books[b.id]?.done.length ?? 0), 0))
  const tajweedDone = Object.keys(useMarks(TAJWEED_KEY, TAJWEED_LESSONS.length)).length
  const mem = useMemorize()
  const myBookId = useMyBook((s) => s.bookId)
  const myBookTitle = myBookId ? bookById(myBookId)?.titleAr : undefined
  const { bookmarks, lastRead, khatmah } = useQuranStore()
  const wirdPlan = useQuranStore((st) => st.wirdPlan)
  const ensureWirdPlan = useQuranStore((st) => st.ensureWirdPlan)
  // Today's span is fixed the first time the day is looked at.
  useEffect(() => { ensureWirdPlan() }, [ensureWirdPlan, khatmah.dailyPages, wirdPlan?.day])
  const wirdSpan = wirdPlan && wirdPlan.day === todayKey() ? wirdPlan : null

  /**
   * Pages of the khatmah finished today, as the mushaf counted them.
   *
   * The same number the khatmah screen shows, read from the same place, so
   * the two can never disagree. It empties itself when the date turns over —
   * which is the whole of "the day ended and I lost it": there is no carrying
   * yesterday's pages into today and no ticking them late.
   */
  const pagesToday = khatmah.history[todayKey()] ?? 0

  const progress = todayProgress()
  const counted = beads.todayCounts()

  // Each wird item stands on its own glass card.
  const itemGlass = useGlass()
  const [alarm, setAlarm] = useState(false)

  const weekday = new Date().getDay()

  /*
   * A timed row has to close on its own.
   *
   * Someone who opens the app at ten to seven and leaves it there would
   * otherwise still be ticking Fajr at nine. The clock is read every half
   * minute, but only while some row's window is still open — which is to say
   * it stops the moment the last one closes, and never starts at all on a
   * list without a timed row in it.
   */
  const marks = useMemo(() => marksOf(timings), [timings])
  const windows = useMemo(() => prayerWindows(timings), [timings])

  const [now, setNow] = useState(() => new Date())
  const awaiting =
    tasks.some((t) => (t.until != null || t.from != null) && windowOpen(t, now, marks))
    // The wird counts down to midnight once the evening is on, and a
    // countdown that only moves when the screen is reopened is not one.
    || tasks.some((t) => t.builtin === 'wird' || t.builtin === 'prayers')

  /*
   * Coming back to the app is the usual way a window gets crossed — it is a
   * phone, and seven in the morning is not generally spent looking at it — and
   * a timer that was asleep in the background cannot be trusted to have
   * noticed. This one is not conditional: a phone left open overnight comes
   * back to a new day, and the row has to open again.
   */
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date())
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (!awaiting) return
    const id = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(id)
  }, [awaiting])

  /** Where the mushaf opens: the flag first, then wherever it was left. */
  const resume = bookmarks[0] ?? lastRead ?? null

  /** Only rows that belong to today are asked of today. */
  const belongs = (task: DailyTask) => !task.onlyOn || task.onlyOn.includes(weekday)

  /**
   * Whether this row's progress comes from the beads.
   *
   * Only where the dhikr is still on the strand — someone who deleted it from
   * the beads is counting it somewhere else, and the row goes back to a tick.
   */
  const fromBeads = (task: DailyTask) =>
    task.link === 'tasbih'
    && !!task.linkArg
    && beads.adhkar.some((d) => d.id === task.linkArg)

  /** The one row whose page-count comes from the mushaf, even though being
   *  "done" does not — see `wirdReady` below. */
  const fromKhatmah = (task: DailyTask) => task.builtin === 'wird'

  /**
   * Whether enough of today's pages have gone under the eye to mark the wird.
   *
   * Reaching a page used to BE the mark — the box ticked itself the moment
   * the count reached its target, with no say from the reader. That counted
   * a page skimmed past while searching for something else the same as a
   * page actually read, and never asked. Reaching the count now only opens
   * the box to being ticked; the tick itself is still the reader's to give.
   */
  const wirdReady = (_task: DailyTask) => false

  /**
   * How long each set on the list is, and how many times each of its adhkar
   * is said. Read from the bundled text, so it is right on the first paint
   * and costs nothing to ask for again.
   */
  const azkarTotals = useMemo(() => {
    const out: Record<number, number[]> = {}
    for (const task of tasks) {
      if (task.link !== 'azkar') continue
      const id = AZKAR_CATEGORY[task.linkArg ?? '']
      if (id != null && !out[id]) out[id] = azkarRepeats(id)
    }
    return out
  }, [tasks])

  /**
   * The set of adhkar this row stands for, if it stands for one.
   *
   * Only a row that points at a wird the app actually carries. A row written
   * by hand that merely searches the adhkar for a word has no set behind it
   * and nothing to count, so it keeps its tick.
   */
  const azkarOf = (task: DailyTask): number | null => {
    if (task.link !== 'azkar') return null
    const id = AZKAR_CATEGORY[task.linkArg ?? '']
    if (id == null) return null
    return (azkarTotals[id]?.length ?? 0) > 0 ? id : null
  }

  /** How many of a set are finished — the set's own count, from its screen. */
  const azkarDone = (set: number) =>
    azkar.done(String(set), azkarTotals[set] ?? [])

  /** The row that is five rows: see `PRAYERS`. */
  const isPrayers = (task: DailyTask) => task.builtin === 'prayers'
  /** The five sunnahs, marked one by one on their own page in each prayer's time. */
  const isRawatib = (task: DailyTask) => task.builtin === 'sunnah-prayers'

  const mins = now.getHours() * 60 + now.getMinutes()
  const prayerMask = progress['prayers'] ?? 0
  /** The adhkar after prayer: a mark for each of the five, set from the adhkar page. */
  const afterMask = progress['after-prayer'] ?? 0
  const isAfterPrayer = (task: DailyTask) => task.builtin === 'after-prayer'
  const rawatibMask = progress['sunnah-prayers'] ?? 0
  const goneRawatib = rawatibGone(rawatibMask, mins, windows)

  /**
   * Whether this prayer can be marked right now.
   *
   * Its own hour, and only its own hour: not before it has come in, because
   * nobody has prayed it yet, and not after the next adhan, because that is
   * the deadline the whole row is about. A prayer already marked can still be
   * un-marked while its window is open — a mis-tap is not a sin to be stuck
   * with — and once the window shuts, both directions are shut with it.
   */
  const canMark = (i: number) => canMarkPrayer(i, mins, windows)

  /** Prayers whose window shut before they were marked. */
  const gonePrayers = prayersGoneIn(prayerMask, mins, windows)

  /**
   * What it takes to finish this row today.
   *
   * The five are five. The target used to fall as prayers went by, so four
   * marks out of five could still close the row — which read as a full day
   * of prayer to anyone glancing at it, and was not one. See `prayersKept`.
   */
  const targetOf = (task: DailyTask) => {
    if (fromKhatmah(task)) return Math.max(1, dailyPages)
    if (isPrayers(task)) return PRAYERS.length
    if (isRawatib(task)) return RAWATIB.length
    if (isAfterPrayer(task)) return PRAYERS.length
    // Every dhikr in the set, each said its own number of times. The row is
    // done when the last one is, and not before.
    const set = azkarOf(task)
    if (set != null) return azkarTotals[set].length
    return task.target
  }

  const doneCount = (task: DailyTask) => {
    if (isPrayers(task)) return countPrayers(prayerMask)
    if (isRawatib(task)) return countRawatib(rawatibMask)
    if (isAfterPrayer(task)) return countPrayers(afterMask)
    const set = azkarOf(task)
    if (set != null) return azkarDone(set)
    if (fromBeads(task)) return counted[task.linkArg!] ?? 0
    return progress[task.id] ?? 0
  }

  // The `> 0` is for the day where every prayer went by unmarked: the target
  // falls to nothing, and nothing asked for is not the same as all done.
  //
  // The wird is the one row this does not answer for — see `wirdReady` — its
  // "done" is the mark itself, kept the same as any other checked row.
  const isDone = (task: DailyTask) =>
    fromKhatmah(task)
      ? (progress[task.id] ?? 0) > 0
      : targetOf(task) > 0 && doneCount(task) >= targetOf(task)

  /**
   * Asked for today, and its time has run out without it being done.
   *
   * A missed row is shown as missed and is not asked again, but it is not
   * counted against the day either: the alternative is a list that can never
   * be finished after one overslept morning, and a run of days that dies with
   * it. The row saying so is the whole of the honest answer.
   */
  const missed = (task: DailyTask) =>
    belongs(task)
    && !isDone(task)
    && (isPrayers(task)
      // One gone is enough: the five can no longer be five today.
      ? prayersLostNow(prayerMask, mins, windows)
      : isRawatib(task)
      ? goneRawatib.length > 0
      // Only 'gone' is missed. A row whose hour has not come round yet is
      // still ahead of the reader, not behind them.
      : windowState(task, now, marks) === 'gone')

  const todays = tasks.filter(belongs)
  const live = todays.filter((t) => !missed(t))
  const done = todays.filter(isDone).length
  const finished = live.length > 0 && done === live.length
  const gone = todays.length - live.length

  /*
   * The day is written down as it goes.
   *
   * Not at the end of it — there is no moment at the end of a day when the
   * app is open to close the books, and the ticks themselves are wiped when
   * the date turns over. So every change writes the whole day again, and the
   * last write before midnight is what the month remembers.
   *
   * The run of days rides along with it: it is written once the last box is
   * ticked and taken back if a box is un-ticked, so an accidental tap does
   * not buy a day.
   */
  const doneIds = todays.filter(isDone).map((t) => t.id).join(',')
  const askedIds = live.map((t) => t.id).join(',')
  const beadsToday = Object.values(counted).reduce((n, c) => n + c, 0)
  useEffect(() => {
    logToday({
      done: doneIds ? doneIds.split(',') : [],
      asked: askedIds ? askedIds.split(',') : [],
      pages: pagesToday,
      beads: beadsToday,
    })
  }, [doneIds, askedIds, pagesToday, beadsToday, logToday])

  const run = streak()

  /**
   * What the wird row says under its name.
   *
   * The count, always, because the pages are the whole of the task. Once the
   * count is there, the hint hands the rest to the reader themselves rather
   * than ticking the box for them. And late in the evening, what is left and
   * how long there is — the day ends at midnight and nothing crosses it, so
   * the one useful thing to say at eleven o'clock is how many pages stand
   * between here and losing it.
   */
  const wirdHint = (task: DailyTask) => {
    if (wirdSpan) {
      const [fs, fa] = wirdSpan.from
      const [ts, ta] = wirdSpan.to
      const name = (n: number) => SURAH_NAMES[n] ?? `سورة ${toArabicNum(n)}`
      const span = fs === ts
        ? `سورة ${name(fs)}: من آية ${toArabicNum(fa)} لآية ${toArabicNum(ta)}`
        : `من ${name(fs)} آية ${toArabicNum(fa)} لـ${name(ts)} آية ${toArabicNum(ta)}`
      if (isDone(task)) return `تمّ وردك · ${span}`
      return `${span} · علّم على آخر آية تخلص`
    }
    const target = targetOf(task)
    const count = `${toArabicNum(pagesToday)} من ${toArabicNum(target)} صفحات`
    if (isDone(task)) return `${count} · تمّ وردك`
    if (wirdReady(task)) return `${count} · وردك جاهز — علِّمه`
    const left = target - pagesToday
    if (now.getHours() >= 20) {
      return `باقي ${toArabicNum(left)} ${left === 1 ? 'صفحة' : 'صفحات'} قبل منتصف الليل`
    }
    return `${count} · تُحتسب من قراءتك`
  }

  /**
   * What the prayers row says under its name.
   *
   * Which ones went by, by name, because "فاتتك ٢" leaves the reader counting
   * backwards through their own day to work out which two. Otherwise: how
   * long is left on the one that is open now, which is the only number that
   * can still be acted on.
   */
  const prayersHint = () => {
    const gone = gonePrayers
    if (gone.length) {
      return gone.length === 1
        ? `فاتتك ${gone[0].label} — لا تكتمل الخمس اليوم`
        : `فاتتك ${toArabicNum(gone.length)} صلوات: ${gone.map((p) => p.label).join('، ')}`
    }

    const open = PRAYERS.findIndex(
      (_p, i) => prayerState(i, prayerMask, mins, windows) === 'now'
    )
    if (open >= 0) {
      const until = windows[open].until
      const left = until == null ? null : until - mins
      return left == null || left > 90
        ? `${PRAYERS[open].label} — علّمها قبل التي بعدها`
        : `${PRAYERS[open].label} — باقي ${toArabicNum(left)} دقيقة`
    }

    if (countPrayers(prayerMask) === PRAYERS.length) return 'الخمس في أوقاتها'
    const next = PRAYERS.findIndex(
      (_p, i) => prayerState(i, prayerMask, mins, windows) === 'soon'
    )
    return next >= 0 ? `القادمة: ${PRAYERS[next].label}` : null
  }

  /**
   * What an adhkar row says under its name.
   *
   * Counted in adhkar, not in repetitions: the reader wants to know how much
   * of the wird is behind them, and "٩ من ٢٤" answers that where "١٤٠ من
   * ٢٨٠ مرة" does not.
   */
  const azkarHint = (set: number) => {
    const total = azkarTotals[set].length
    const n = azkarDone(set)
    if (n >= total) return 'تمّت أذكارك'
    return `${toArabicNum(n)} من ${toArabicNum(total)} ذِكرًا · تُعدّ من قراءتك لها`
  }

  /** Where the memorization plan stands: today's ayahs, or that it is done. */
  const memorizeHint = () => {
    if (!mem.plan) return 'اختار السورة اللي هتحفظها'
    const ids = sectionsOfSurah(mem.plan.id).map((x) => x.id)
    const done = ids.filter((id) => mem.memorized?.[id]).length
    return done === ids.length
      ? 'أتممت حفظ السورة كاملة'
      : `حفظت ${toArabicNum(done)} من ${toArabicNum(ids.length)} مقاطع · افتح الخريطة الذهنية`
  }

  /** The one hint the app can fill in better than the reader can. */
  const hintFor = (task: DailyTask) => {
    if (!belongs(task)) {
      const days = (task.onlyOn ?? []).map((d) => WEEKDAY[d]).join(' و')
      return days ? `${days} فقط` : null
    }
    /*
     * A timed row says its time, and says when it has run out. It is the
     * first thing on the line because once the window has closed it is the
     * only thing on the row that still matters.
     */
    const opens = opensAt(task, marks)
    const closes = closesAt(task, marks)
    const state = windowState(task, now, marks)
    const named = (mark: DailyTask['until'], at: number) =>
      mark === 'fajr' ? `أذان الفجر (${clock(at)})` : clock(at)

    const timed =
      isDone(task)
        ? null
        : state === 'soon' && opens != null
          // Not yet its hour: say when it opens, not when it shuts.
          ? `يبدأ ${named(task.from, opens)}`
          : state === 'gone' && closes != null
            ? `فات وقته — كان إلى ${named(task.until, closes)}`
            : closes != null
              ? `إلى ${named(task.until, closes)}`
              : null

    const set = azkarOf(task)
    const base =
      task.builtin === 'mybook' && myBookFinished && !isDone(task)
        ? 'خلّصت الكتاب — اختار كتاب جديد'
        : task.builtin === 'names'
          ? `${lapTitle(namesLap)} · الاسم ${toArabicNum(namesLap.today)}`
          : task.builtin === 'hadith'
            ? `${lapTitle(hadithLap)} · الحديث ${toArabicNum(hadithLap.today)}: ${HADITHS[hadithLap.today - 1]?.name ?? ''}`
          : task.builtin === 'seerah'
            ? `خلّصت ${toArabicNum(seerahDone)} من ${toArabicNum(SEERAH.length)} باب`
          : task.builtin === 'sahaba'
            ? `قريت ${toArabicNum(sahabaDone)} من ${toArabicNum(SAHABA.length)} قصة`
          : task.builtin === 'sciences'
            ? `خلّصت ${toArabicNum(lessonsDone)} من ${toArabicNum(LESSONS_TOTAL)} درس`
          : task.builtin === 'tajweed'
            ? `خلّصت ${toArabicNum(tajweedDone)} من ${toArabicNum(TAJWEED_LESSONS.length)} درس`
            : task.builtin === 'dua'
              ? `${toArabicNum(SUNNAH_DUAS.length)} دعاء من السنة`
              : task.builtin === 'memorize'
                ? memorizeHint()
              : isRawatib(task)
                ? `${toArabicNum(countRawatib(rawatibMask))} من ${toArabicNum(RAWATIB.length)}`
                  + (goneRawatib.length ? ` · فاتت: ${goneRawatib.map((r) => r.label).join('، ')}` : '')
                :
      isPrayers(task)
        ? prayersHint()
        : fromKhatmah(task)
          ? wirdHint(task)
          : isAfterPrayer(task)
            ? (countPrayers(afterMask) >= PRAYERS.length
              ? 'بعد الخمس صلوات، تقبّل الله'
              : `${toArabicNum(countPrayers(afterMask))} من ${toArabicNum(PRAYERS.length)} صلوات · افتحها بعد كل صلاة`)
          : set != null
            ? azkarHint(set)
            : fromBeads(task)
              ? `${toArabicNum(doneCount(task))} من ${toArabicNum(task.target)} · من السبحة`
              : task.kind === 'count'
                ? `${toArabicNum(doneCount(task))} من ${toArabicNum(task.target)}`
                : null

    if (timed && base) return `${timed} · ${base}`
    return timed ?? base
  }

  /** Where the row takes the reader, if anywhere. */
  const go = (task: DailyTask) => {
    // The Quran wird opens where today's span begins.
    if (task.builtin === 'wird' && wirdSpan) {
      router.push(`/quran/${wirdSpan.from[0]}?ayah=${wirdSpan.from[1]}` as never)
      return
    }
    // Memorization always opens on the surah's mind map (BUILTIN_ROUTE);
    // each section there leads on to the mushaf.
    // These rows' pages moved after lists were saved; route by what the row is.
    const own = task.builtin ? BUILTIN_ROUTE[task.builtin] : undefined
    if (own) {
      router.push(own as never)
      return
    }
    switch (task.link) {
      case 'quran':
        /*
         * Most Quran rows open wherever the reader already is — the wird
         * picks up from the bookmark, same as the mushaf card on the home
         * screen. Friday's Kahf and the Mulk before sleep are the exception:
         * each names its own surah in `linkArg`, because the one thing a
         * row like that must never do is open on whatever happens to be
         * bookmarked instead.
         */
        router.push(
          (task.linkArg
            ? `/quran/${task.linkArg}`
            : resume
              ? `/quran/${resume.surahId}?ayah=${resume.ayahNum}`
              : '/quran/1') as never
        )
        return
      case 'reflect':
        router.push('/reflect' as never)
        return
      case 'hadith':
        router.push('/hadith' as never)
        return
      case 'duas':
        router.push('/sunnah-duas' as never)
        return
      case 'rawatib':
        router.push('/rawatib' as never)
        return
      case 'names':
        router.push('/names' as never)
        return
      case 'seerah':
        // All the chapters, to read and mark in whatever order.
        router.push('/seerah' as never)
        return
      case 'tafsir':
        router.push('/quran/ayah' as never)
        return
      case 'memorize':
        router.push('/quran/memorize' as never)
        return
      case 'tajweed':
        router.push('/tajweed' as never)
        return
      case 'mybook':
        router.push('/mybook' as never)
        return
      case 'azkar': {
        /*
         * The two wirds are categories of their own, so the row lands on the
         * list itself rather than on a search for a word in its title.
         * Anything else the reader wrote still falls back to the search.
         */
        const wird = AZKAR_CATEGORY[task.linkArg ?? '']
        if (wird) {
          router.push({
            pathname: '/azkar/[id]',
            params: { id: String(wird), title: task.label },
          } as never)
          return
        }
        router.push({
          pathname: '/azkar',
          params: task.linkArg ? { q: task.linkArg } : {},
        } as never)
        return
      }
      case 'tasbih':
        router.push(
          // The wird's own count goes along: «استغفار ١٠٠٠» opens on 1000.
          (task.linkArg ? `/tasbih?dhikr=${task.linkArg}&target=${task.target}` : '/tasbih') as never
        )
        return
      case 'prayer':
        router.push('/prayer' as never)
        return
      case 'qiyam':
        setAlarm(true)
        return
      default:
        // Nothing to open, so pressing the row does what the box does.
        tick(task)
    }
  }

  const tick = (task: DailyTask) => {
    if (!belongs(task)) return
    // Its time has gone, or has not come. The box is the one thing on the
    // row that stops answering; the row itself still opens what it points at.
    if (windowState(task, now, marks) !== "open") {
      if (task.link) go(task)
      return
    }
    if (isRawatib(task)) {
      go(task)
      return
    }
    if (isPrayers(task)) {
      // Marked on the chips below, one prayer at a time. The box is a total,
      // and a total is not something you can tap.
      go(task)
      return
    }
    if (fromKhatmah(task)) {
      // Before today's count is there, a tick would be a claim the app can
      // see is untrue, so the tap does the only useful thing instead. Once
      // it is there, the tap is the mark itself — and the same tap takes it
      // back, the same as any other row.
      if (wirdReady(task) || isDone(task)) { toggle(task.id); return }
      // Straight to where today's span begins.
      if (wirdSpan) {
        router.push(`/quran/${wirdSpan.from[0]}?ayah=${wirdSpan.from[1]}` as never)
        return
      }
      go(task)
      return
    }
    if (azkarOf(task) != null) {
      // Said one by one on the adhkar screen, and counted there. The box
      // opens the wird at whatever is left of it.
      go(task)
      return
    }
    if (fromBeads(task)) {
      // Counted elsewhere; the only honest thing a tap can do is go there.
      router.push(`/tasbih?dhikr=${task.linkArg}&target=${task.target}` as never)
      return
    }
    if (task.kind === 'count') {
      // Round back to nothing once the last one is counted, so a miscount is
      // one more tap to put right rather than a trap.
      setCount(task.id, isDone(task) ? 0 : doneCount(task) + 1)
    } else if (!toggleWirdRow(task.builtin ?? task.id)) {
      // A marked list (hadith, Names, seerah, the book) ticks its item too;
      // everything else is a plain tick.
      toggle(task.id)
    }
  }

  /** Out of what is still askable, so one missed dawn cannot pin the bar. */
  const asked = live.length || todays.length
  // The bar matches the header: out of everything on today's list.
  const pct = todays.length ? done / todays.length : 0

  return (
    <>
      <SurfaceCard padding={0} glass={glass} frost={glass} radius={flush ? 0 : undefined} style={flush ? s.flush : undefined}>
        {title ? <View style={s.titleSlot}>{title}</View> : null}
        <View style={s.head}>
          <Text style={[s.headCount, { color: colors.textPrimary }]}>
            {todays.length
              ? `${toArabicNum(done)} من ${toArabicNum(todays.length)} · ${toArabicNum(Math.round((done / todays.length) * 100))}٪`
              : 'لا توجد مهام بعد'}
          </Text>

          {/* Said once at the top as well as on the row, because the row may
              be the eighth one down and this is the part of the day that
              cannot be put right later. */}
          {gone > 0 ? (
            <Text
              style={[s.goneText, { color: colors.warning }]}
            >
              {gone === 1 ? 'فات وقت واحدة' : `فات وقت ${toArabicNum(gone)}`}
            </Text>
          ) : null}

          {level ? (
            <View
              style={[
                s.chip,
                {
                  borderColor: colors.border,
                  borderRadius: radius.sm,
                  backgroundColor: alpha(colors.primary, 0.08),
                },
              ]}
            >
              <Text style={[s.chipText, { color: colors.primary }]}>
                {LEVEL_LABEL[level]}
              </Text>
            </View>
          ) : null}

          <View style={s.flex} />

          {/* The run of days: the one thing a list gives back that paper
              does not, so it sits where it will be seen — and it opens the
              month behind it, which is the rest of the same answer. */}
          <PressableScale
            onPress={() => router.push('/stats' as never)}
            haptic="Light"
            scaleTo={0.9}
          >
            <View style={s.run}>
              <Icon
                name={run > 1 ? 'flame' : 'school'}
                size={16}
                color={run > 1 ? colors.secondary : colors.textSecondary}
              />
              {run > 1 ? (
                <Text style={[s.runText, { color: colors.secondary }]}>
                  {toArabicNum(run)}
                </Text>
              ) : null}
            </View>
          </PressableScale>

        </View>

        {/* How far through the day, before any of the words are read. */}
        {todays.length ? (
          <View style={[s.track, { backgroundColor: isDark ? alpha('#FFFFFF', 0.1) : alpha(colors.textPrimary, 0.1) }]}>
            <View
              style={[
                s.fill,
                {
                  width: `${Math.round(pct * 100)}%`,
                  backgroundColor: finished ? colors.success : colors.primary,
                },
              ]}
            />
          </View>
        ) : null}

        {/*
          Only today's own rows. A row tied to a weekday that is not today —
          Friday's al-Kahf, the Monday/Thursday fast — used to stay on the
          list anyway, greyed out and silently refusing the tap: a box that
          looks like it should answer and does not is worse than no box at
          all. It belongs back here the day it is actually asked for.
        */}
        {todays.map((task, index) => {
          const checked = isDone(task)
          // One missed sunnah loses the row for today, but the ones still in
          // their time are worth marking, so the rawatib row keeps opening.
          const closed = missed(task) && !isRawatib(task)
          const lost = missed(task)
          const hint = hintFor(task)
          const last = index === todays.length - 1
          const opens = !!task.link

          return (
            <View
              key={task.id}
              style={[
                s.item,
                {
                  borderColor: checked ? alpha(colors.primary, 0.45) : itemGlass.border,
                  marginBottom: last ? 4 : 8,
                },
              ]}
            >
              <GlassLayers
                fill={checked ? alpha(colors.primary, 0.1) : itemGlass.fill}
                shine={itemGlass.shine}
                r={20}
              />
              <View style={s.rowLine}>
              {/* The words sit at the right, where they are read from, and
                  the marks at the left, where the hand already is. */}
              <PressableScale
                // Once its hour has gone, the row is done being asked
                // about: there is nothing left to open. Before its hour,
                // it still leads somewhere — the azkar page, say — which is
                // why only 'gone' is gated here and not 'soon'.
                onPress={() => { if (!closed) go(task) }}
                haptic="Light"
                scaleTo={0.99}
                style={s.flex}
              >
                <View style={s.labelWrap}>
                  {/* Gold, done or not; muted only once its hour has gone. */}
                  {task.icon ? (
                    <View
                      style={[
                        s.iconTile,
                        { backgroundColor: alpha(closed ? colors.textSecondary : colors.primary, 0.12) },
                      ]}
                    >
                      <Icon
                        name={task.icon}
                        size={30}
                        gold
                        color={closed ? colors.textSecondary : undefined}
                      />
                    </View>
                  ) : null}
                  <View style={s.flex}>
                    <Text
                      style={[
                        s.label,
                        {
                          color:
                            checked || closed ? colors.textSecondary : colors.textPrimary,
                          // The line through is "done", and only "done".
                          textDecorationLine: checked ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {task.builtin === 'mybook' && myBookTitle
                        ? `${task.label}: ${myBookTitle}`
                        : task.builtin === 'memorize' && mem.plan
                          ? `حفظ سورة ${SURAH_NAMES[mem.plan.id] ?? toArabicNum(mem.plan.id)}`
                          : task.builtin === 'seerah'
                            ? 'السيرة النبوية'
                            : task.label}
                    </Text>
                    {hint ? (
                      <Text
                        style={[
                          s.hint,
                          { color: lost ? colors.warning : colors.textSecondary },
                        ]}
                      >
                        {hint}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </PressableScale>

              {/* Once the row is closed there is nowhere left to go, so the
                  mark that said so is taken down with it. */}
              {opens && !closed ? (
                <View style={s.chevron}>
                  <Icon
                    name={task.link === 'qiyam' ? 'alarm' : 'chevron'}
                    size={task.link === 'qiyam' ? 18 : 16}
                    color={colors.textSecondary}
                  />
                </View>
              ) : null}

              {/* The box is its own target: a tick is a tick, and should not
                  be one mis-tap away from leaving the screen. */}
              <Pressable
                onPress={() => tick(task)}
                disabled={closed}
                hitSlop={10}
                style={s.boxHit}
              >
                <View
                  style={[
                    s.box,
                    {
                      borderRadius: radius.sm,
                      borderColor: checked
                        ? colors.primary
                        : closed
                          ? colors.separator
                          : colors.borderControl,
                      backgroundColor: checked ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  {checked ? (
                    <Icon name="check" size={16} color={colors.textOnPrimary} />
                  ) : closed ? (
                    // Not an empty box, which reads as "still to do", and not
                    // a tick, which would be a lie.
                    <Icon name="x" size={14} color={colors.textSecondary} />
                  ) : (task.kind === 'count' || isPrayers(task)
                    || azkarOf(task) != null)
                    && doneCount(task) > 0 ? (
                    <Text style={[s.boxNum, { color: colors.primary }]}>
                      {toArabicNum(doneCount(task))}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              </View>

              {/* The five, each with its own hour and its own deadline. The
                  chips sit outside the pressable above: a prayer is marked
                  here, not by opening anything. */}
              {isPrayers(task) ? (
                <View style={s.chips}>
                  {PRAYERS.map((prayer, i) => {
                    const st = prayerState(i, prayerMask, mins, windows)
                    const can = canMark(i)
                    const paint =
                      st === 'done'
                        ? { border: colors.primary, text: colors.primary,
                          fill: alpha(colors.primary, 0.12) }
                        : st === 'gone'
                          ? { border: colors.border, text: colors.warning,
                            fill: 'transparent' }
                          : st === 'now'
                            ? { border: colors.borderControl, text: colors.textPrimary,
                              fill: 'transparent' }
                            : { border: colors.separator, text: colors.textSecondary,
                              fill: 'transparent' }
                    return (
                      <Pressable
                        key={prayer.key}
                        onPress={() => toggleFlag('prayers', i)}
                        disabled={!can}
                        style={[
                          s.prayerChip,
                          {
                            borderRadius: radius.sm,
                            borderColor: paint.border,
                            backgroundColor: paint.fill,
                            opacity: st === 'soon' ? 0.55 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.prayerChipText,
                            {
                              color: paint.text,
                              textDecorationLine:
                                st === 'gone' ? 'line-through' : 'none',
                            },
                          ]}
                        >
                          {prayer.label}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              ) : null}
            </View>
          )
        })}

        {/* «اعمل وردك»: the way into building the list step by step — loud
            until the reader has built one, a quiet line after. */}
        <PressableScale onPress={() => router.push('/wird/build' as never)} haptic="Light" scaleTo={0.97}>
          <View
            style={[
              s.addBtn,
              { borderColor: alpha(colors.primary, 0.5), backgroundColor: alpha(colors.primary, built || tasks.length ? 0.1 : 0.2) },
            ]}
          >
            <Icon name="plus" size={18} color={colors.primary} />
            <Text style={[s.addTxt, { color: colors.primary }]}>
              {built || tasks.length ? 'زوّد على وردك' : 'اعمل وردك'}
            </Text>
          </View>
        </PressableScale>

      </SurfaceCard>

      <QiyamAlarmSheet visible={alarm} onClose={() => setAlarm(false)} />
    </>
  )
}

const s = StyleSheet.create({
  flex: { flex: 1 },

  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 9,
  },
  // Edge to edge: no frame to draw round it.
  flush: { borderWidth: 0 },
  titleSlot: { paddingHorizontal: 16, paddingTop: 14 },
  headCount: { fontSize: 14, fontWeight: '800', flexShrink: 1 },
  sealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 13,
    marginTop: 4,
  },
  sealText: { fontSize: 13, fontWeight: '700' },
  chip: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 7, paddingVertical: 2 },
  chipText: { fontSize: 10, fontWeight: '700', lineHeight: 15 },
  goneText: { fontSize: 11, fontWeight: '700', lineHeight: 16, flexShrink: 1 },
  run: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 4, paddingVertical: 4 },
  runText: { fontSize: 12, fontWeight: '800', lineHeight: 17 },

  // A rounded bar inset under the head, rather than a hairline across it.
  track: { height: 5, borderRadius: 3, overflow: 'hidden', marginHorizontal: 16, marginBottom: 12 },
  fill: { height: '100%', borderRadius: 3 },

  row: { paddingHorizontal: 16, paddingVertical: 10 },
  item: {
    marginHorizontal: 12, paddingHorizontal: 12, paddingVertical: 12,
    borderRadius: 20, borderWidth: 1, overflow: 'hidden',
  },
  iconTile: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 12, marginTop: 8, marginBottom: 4, paddingVertical: 13,
    borderRadius: 999, borderWidth: 1,
  },
  addTxt: { fontSize: 15, fontWeight: '800' },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },

  chips: { flexDirection: 'row', gap: 5, marginTop: 9, marginEnd: 34 },
  prayerChip: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prayerChipText: { fontSize: 10, fontWeight: '700', lineHeight: 14 },
  boxHit: { paddingVertical: 2 },
  box: {
    width: 26,
    height: 26,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxNum: { fontSize: 11, fontWeight: '800', lineHeight: 15 },

  labelWrap: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { fontSize: 15, fontWeight: '700', textAlign: 'left', lineHeight: 22 },
  hint: { fontSize: 11.5, marginTop: 2, textAlign: 'left', lineHeight: 16 },
  chevron: { transform: [{ rotate: '90deg' }] },
})
