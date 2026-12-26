import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { IconName } from '@/components/Icons'
import { markMinute, type DayMark, type DayMarks } from '@/prayers'
import { MORNING_HOURS, EVENING_HOURS } from '@/azkarHours'

/**
 * The one answer a stale day gives back, always this same object.
 *
 * `todayProgress` used to hand back a fresh `{}` on a day that had not been
 * written yet, which read as "empty" everywhere it was called directly — but
 * `PrayerHero` reads it through a store selector, and a selector that returns
 * a new object every time it runs is exactly what `useSyncExternalStore`
 * calls "unstable", and it re-renders forever trying to settle on one. A
 * day's own `progress` is already stable once it exists; this is the other
 * half of that, so the stale case is too.
 */
const EMPTY_PROGRESS: Record<string, number> = {}

/** Local calendar day, which is the day the reader is actually in. */
function today(): string {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/**
 * How a task is ticked.
 *
 * Most are done or not. Some are counted — the five prayers only amount to a
 * finished day together, and a hundred of a dhikr is a hundred, not a tick.
 */
export type TaskKind = 'check' | 'count'

/**
 * How much a day is being asked to hold.
 *
 * Not a judgement on anyone: a level is a starting list, picked once and then
 * edited freely. Someone beginning again after years away and someone who has
 * never missed a qiyam are both better served by a list they can actually
 * finish than by the same list.
 */
export type DailyLevel =
  | 'muslim' | 'steady' | 'dhakir' | 'mindful' | 'striving'
  | 'learner' | 'abid' | 'devoted' | 'pious'

/**
 * The nine, from an ordinary Muslim's day to a devout one, in the order a
 * reader climbs through them.
 *
 * Every suggestion names the level it *starts* at, not the ones it belongs
 * to one by one — a row that opens at `hard` is on `hard` and everything
 * past it, the same way a row set at `easy` has been on every list since.
 * `LEVELS_FROM` is what turns a starting point into that full run, so a
 * suggestion's `levels` field is never typed out by hand past its first
 * entry.
 */
export const LEVELS: DailyLevel[] = [
  'muslim', 'steady', 'dhakir', 'mindful', 'striving', 'learner', 'abid', 'devoted', 'pious',
]

function LEVELS_FROM(start: DailyLevel): DailyLevel[] {
  return LEVELS.slice(LEVELS.indexOf(start))
}

export const LEVEL_LABEL: Record<DailyLevel, string> = {
  muslim: 'مسلم',
  steady: 'مواظب',
  dhakir: 'ذاكر',
  mindful: 'متّقٍ',
  striving: 'مجتهد',
  learner: 'طالب علم',
  abid: 'عابد',
  devoted: 'ملتزم',
  pious: 'متديّن',
}

export const LEVEL_NOTE: Record<DailyLevel, string> = {
  muslim: 'الأساس — الصلوات الخمس وأذكار الصباح والمساء',
  steady: 'مع ورد قرآن يومي واستغفار',
  dhakir: 'ذكر ودعاء على مدار اليوم',
  mindful: 'غضّ البصر، وسورة الملك، والكهف يوم الجمعة',
  striving: 'السنن الرواتب وصلاة الفجر جماعة',
  learner: 'حديث واسم من أسماء الله وتفسير آية ودرس تجويد',
  abid: 'قيام وصيام وتسبيح أكثر',
  devoted: 'حفظ القرآن وصدقة كل يوم',
  pious: 'كل ما سبق، مع كتاب تقرؤه بابًا كل يوم',
}

/**
 * The screen a row opens.
 *
 * A checklist that only accepts a tick asks the reader to go and find the
 * thing themselves, then come back and say they did it. Every row that names
 * something the app already holds carries the way to it.
 */
export type DailyLink =
  | 'quran' | 'azkar' | 'tasbih' | 'prayer' | 'qiyam'
  | 'reflect' | 'hadith' | 'duas' | 'riyad' | 'names' | 'tafsir' | 'memorize' | 'mybook' | 'tajweed'
  | 'rawatib' | 'seerah' | 'sahaba' | 'sciences' | 'sunnah'

export interface DailyTask {
  id: string
  label: string
  kind: TaskKind
  /** How many it takes to count as done. Only meaningful for `count`. */
  target: number
  /** Set on the ones the app suggests; absent on anything written by hand. */
  builtin?: string
  /** Which screen the row opens, when the app can take the reader there. */
  link?: DailyLink
  /**
   * What that screen needs: a search term for the azkar, the id of a dhikr
   * for the beads, a surah number for the mushaf — Friday's Kahf and the
   * Mulk before sleep both open on their own surah rather than wherever the
   * bookmark sits. Meaningless for the rest.
   */
  linkArg?: string
  /** The face of the row. */
  icon?: IconName
  /**
   * The weekdays this belongs to, Sunday being 0. Absent means every day.
   *
   * Fasting Monday and Thursday is the reason this exists: on a Tuesday the
   * row is neither done nor undone, and counting it against the day would
   * leave the list permanently unfinished.
   */
  onlyOn?: number[]
  /**
   * When this can first be done, as a minute from midnight or an adhan.
   * Absent means from the moment the date turns over.
   *
   * Some worship has a beginning as well as an end. The morning wird is the
   * plain case: at one in the morning it is not yet the morning, and a row
   * that could be ticked then would let the whole thing be said at the wrong
   * end of the day.
   */
  from?: DayMark
  /**
   * The minute of the day this can last be done, counted from midnight, or
   * an adhan, which moves with the calendar. Absent means any time before the
   * date turns over.
   *
   * Some worship has a time and the time ends. Fajr in congregation is the
   * plain case: at eight in the morning there is no longer a true answer to
   * whether it will be prayed today, so the row stops asking and says it was
   * missed. Qiyam is the stricter one — the night is over when the adhan is
   * called, and so is the chance to say it was stood. The day can still be
   * finished without either; see `windowState`.
   */
  until?: DayMark
}

/** One of the things the app knows how to suggest. */
export interface Suggestion {
  key: string
  label: string
  kind: TaskKind
  target: number
  icon: IconName
  link?: DailyLink
  linkArg?: string
  onlyOn?: number[]
  /** When it can first be done. See `DailyTask.from`. */
  from?: DayMark
  /** The last minute of the day it can be done. See `DailyTask.until`. */
  until?: DayMark
  /** Which starting lists include it. */
  levels: DailyLevel[]
  /** A word on what it is, for the picker. */
  note?: string
}

/**
 * Everything the app can put on the list, and where each one leads.
 *
 * The ids double as the ids of the tasks themselves, so moving between levels
 * or adding something back keeps whatever was already ticked today — the
 * same task, not a new one that happens to be worded the same.
 *
 * The five on the beads use the dhikr ids from `src/store/tasbih.ts`, which
 * is what lets the row open the beads already set to the right words.
 */
export const SUGGESTIONS: Suggestion[] = [
  {
    key: 'prayers',
    label: 'الصلوات الخمس',
    kind: 'count',
    target: 5,
    icon: 'prayers',
    link: 'prayer',
    levels: LEVELS_FROM('muslim'),
    note: 'كل صلاة تُعلَّم قبل دخول التي بعدها',
  },
  {
    key: 'morning',
    label: 'أذكار الصباح',
    kind: 'check',
    target: 1,
    icon: 'adhkarMorning',
    link: 'azkar',
    linkArg: 'الصباح',
    // Its hour is the wird's own, kept in one place — see MORNING_HOURS.
    from: MORNING_HOURS.from,
    until: MORNING_HOURS.until,
    levels: LEVELS_FROM('muslim'),
    note: 'وقتها من الفجر إلى الظهر — تُعدّ ذِكرًا ذِكرًا من صفحة الأذكار',
  },
  {
    key: 'evening',
    label: 'أذكار المساء',
    kind: 'check',
    target: 1,
    icon: 'adhkarEvening',
    link: 'azkar',
    linkArg: 'المساء',
    // See EVENING_HOURS, which the adhkar page reads from too.
    from: EVENING_HOURS.from,
    until: EVENING_HOURS.until,
    levels: LEVELS_FROM('muslim'),
    note: 'وقتها من العصر إلى آخر اليوم — تُعدّ ذِكرًا ذِكرًا من صفحة الأذكار',
  },
  {
    key: 'after-prayer',
    label: 'أذكار بعد الصلاة',
    kind: 'count',
    target: 5,
    icon: 'prayers',
    link: 'azkar',
    linkArg: 'بعد الصلاة',
    levels: LEVELS_FROM('muslim'),
    note: 'بعد كل صلاة من الخمسة — تُعدّ ذِكرًا ذِكرًا من صفحة الأذكار',
  },
  {
    key: 'wird',
    label: 'ورد القرآن',
    kind: 'check',
    target: 1,
    icon: 'quranWird',
    link: 'quran',
    levels: LEVELS_FROM('steady'),
    note: 'يُحتسب من قراءتك في المصحف — لا يُعلَّم باليد',
  },
  {
    key: 'istighfar',
    label: 'أستغفر الله',
    kind: 'count',
    target: 99,
    icon: 'astaghfirullah',
    link: 'tasbih',
    linkArg: 'istighfar',
    levels: LEVELS_FROM('steady'),
    note: 'يُحتسب من السبحة',
  },
  {
    key: 'salawat',
    label: 'الصلاة على النبي ﷺ',
    kind: 'count',
    target: 99,
    icon: 'salawat',
    link: 'tasbih',
    linkArg: 'salawat',
    levels: LEVELS_FROM('dhakir'),
    note: 'يُحتسب من السبحة',
  },
  {
    key: 'tahlil',
    label: 'لا إله إلا الله',
    kind: 'count',
    target: 99,
    icon: 'tahlil',
    link: 'tasbih',
    linkArg: 'tahlil',
    levels: LEVELS_FROM('abid'),
    note: 'يُحتسب من السبحة',
  },
  {
    key: 'hawqala',
    label: 'لا حول ولا قوّة إلا بالله',
    kind: 'count',
    target: 99,
    icon: 'hawqala',
    link: 'tasbih',
    linkArg: 'hawqala',
    levels: LEVELS_FROM('dhakir'),
    note: 'يُحتسب من السبحة',
  },
  {
    key: 'subhan',
    label: 'سبحان الله',
    kind: 'count',
    target: 99,
    icon: 'beads',
    link: 'tasbih',
    linkArg: 'subhan',
    levels: LEVELS_FROM('abid'),
    note: 'يُحتسب من السبحة',
  },
  {
    key: 'qiyam',
    label: 'قيام الليل',
    kind: 'check',
    target: 1,
    icon: 'moon',
    link: 'qiyam',
    until: 'fajr',
    levels: LEVELS_FROM('abid'),
    note: 'اضبط منبّهًا يوقظك — وينتهي وقته بأذان الفجر',
  },
  {
    key: 'fajr-jamaah',
    label: 'صلاة الفجر جماعة',
    kind: 'check',
    target: 1,
    icon: 'jamaah',
    link: 'prayer',
    until: 7 * 60,
    levels: LEVELS_FROM('striving'),
    note: 'ينتهي وقته السابعة صباحًا',
  },
  {
    key: 'fasting',
    label: 'صيام الاثنين والخميس',
    kind: 'check',
    target: 1,
    icon: 'fast',
    onlyOn: [1, 4],
    levels: LEVELS_FROM('abid'),
    note: 'يظهر يومي الاثنين والخميس فقط',
  },
  {
    key: 'gaze',
    label: 'غضّ البصر',
    kind: 'check',
    target: 1,
    icon: 'eyeOff',
    levels: LEVELS_FROM('mindful'),
  },

  // ── طالب علم — a bit of learning alongside the worship ──────────────────
  {
    key: 'hadith',
    label: 'حديث من الأربعين النووية',
    kind: 'check',
    target: 1,
    icon: 'book',
    link: 'hadith',
    levels: LEVELS_FROM('learner'),
    note: 'حديث اليوم بشرحه — يتغيّر كل يوم ويدور على الأربعين كلها',
  },
  {
    key: 'names',
    label: 'اسم من أسماء الله الحسنى',
    kind: 'check',
    target: 1,
    icon: 'sun',
    link: 'names',
    levels: LEVELS_FROM('learner'),
    note: 'اسم اليوم بمعناه — يتغيّر كل يوم ويدور على التسعة والتسعين',
  },
  {
    key: 'seerah',
    label: 'السيرة النبوية',
    kind: 'check',
    target: 1,
    icon: 'read',
    link: 'seerah',
    levels: LEVELS_FROM('learner'),
    note: 'الأبواب كلها قدامك من مولده ﷺ لحد وفاته — علّم على اللي تخلّصه',
  },
  // The rest of the library: offered to whoever builds a wird, in no level's list.
  {
    key: 'sunnah',
    label: 'أحيِ سنة',
    kind: 'check',
    target: 1,
    icon: 'leaf',
    link: 'sunnah',
    levels: [],
    note: 'سنة واحدة كل يوم في وقتها — تتعلّم لوحدها لما تطبّقها',
  },
  {
    key: 'sahaba',
    label: 'قصص الصحابة',
    kind: 'check',
    target: 1,
    icon: 'favorite',
    link: 'sahaba',
    levels: [],
    note: 'قصة صحابي تقراها لنفسك أو لأولادك — علّم على اللي تخلّصها',
  },
  {
    key: 'sciences',
    label: 'علوم شرعية',
    kind: 'check',
    target: 1,
    icon: 'bulb',
    link: 'sciences',
    levels: [],
    note: 'درس من كتب العلوم الشرعية — يتعلّم لوحده لما تخلّص درس جديد',
  },
  {
    key: 'tafsir-ayah',
    label: 'تفسير آية',
    kind: 'check',
    target: 1,
    icon: 'tafsir',
    link: 'tafsir',
    levels: LEVELS_FROM('learner'),
    note: 'آية عشوائية من القرآن وتفسيرها، تتغيّر كل يوم',
  },
  {
    key: 'tajweed',
    label: 'درس تجويد',
    kind: 'check',
    target: 1,
    icon: 'school',
    link: 'tajweed',
    levels: LEVELS_FROM('learner'),
    note: 'حكم من أحكام التجويد بشرحه، وتسمعه في الآيات بصوت الحصري',
  },
  {
    key: 'memorize',
    label: 'حفظ القرآن',
    kind: 'check',
    target: 1,
    icon: 'memorize',
    link: 'memorize',
    levels: LEVELS_FROM('devoted'),
    note: 'حصة اليوم من خطتك — جزء أو سورة تختارها، بعدد آيات يومي',
  },

  // ── ملتزم — sunnah and giving, alongside the night ──────────────────────
  {
    key: 'sunnah-prayers',
    label: 'السنن الرواتب',
    kind: 'count',
    target: 5,
    icon: 'mosque',
    link: 'rawatib',
    levels: LEVELS_FROM('striving'),
    note: 'خمس سنن مع الصلوات — كل واحدة تُعلَّم في وقت صلاتها',
  },
  {
    key: 'sadaqah',
    label: 'صدقة',
    kind: 'check',
    target: 1,
    icon: 'heart',
    levels: LEVELS_FROM('devoted'),
    note: 'ولو قليلة — "اتقوا النار ولو بشق تمرة"',
  },
  {
    key: 'mulk',
    label: 'سورة الملك قبل النوم',
    kind: 'check',
    target: 1,
    icon: 'dayNight',
    link: 'quran',
    linkArg: '67',
    levels: LEVELS_FROM('mindful'),
    note: '"هي المانعة، هي المنجية" — وقتها قبل قيام الليل',
  },

  // ── شامل — the fuller library ───────────────────────────────────────────
  {
    key: 'dua',
    label: 'دعاء',
    kind: 'check',
    target: 1,
    icon: 'beads',
    link: 'duas',
    levels: LEVELS_FROM('dhakir'),
    note: 'دعاء من أدعية السنة كل يوم — خمسون دعاءً بالترتيب',
  },
  {
    key: 'mybook',
    label: 'كتابي',
    kind: 'check',
    target: 1,
    icon: 'book',
    link: 'mybook',
    levels: LEVELS_FROM('pious'),
    note: 'باب واحد يوميًا من كتاب تختاره من الإعدادات',
  },

  // Friday's own, the way Monday and Thursday are fasting's.
  {
    key: 'kahf',
    label: 'سورة الكهف',
    kind: 'check',
    target: 1,
    icon: 'mushaf',
    link: 'quran',
    linkArg: '18',
    onlyOn: [5],
    levels: LEVELS_FROM('mindful'),
    note: 'يظهر يوم الجمعة فقط',
  },
]

export function taskFrom(s: Suggestion): DailyTask {
  return {
    id: s.key,
    label: s.label,
    kind: s.kind,
    target: s.target,
    builtin: s.key,
    link: s.link,
    linkArg: s.linkArg,
    icon: s.icon,
    onlyOn: s.onlyOn,
    from: s.from,
    until: s.until,
  }
}

/**
 * Whether a timed row can still be ticked.
 *
 * Two things it deliberately does not do. It never closes on a row that is
 * already done: ticking Fajr at six and opening the app at nine should not
 * turn a kept promise into a missed one. And a closed row is not counted
 * against the day — the day's list goes on without it, because a run of
 * thirty days that ends on one overslept morning is a punishment, and the
 * row saying "فات وقته" is already the whole of the honest answer.
 */
/** Where a task stands against its own hour. */
export type WindowState =
  /** Its hour has not come in. Nothing to tick yet, and nothing missed. */
  | 'soon'
  /** Now. */
  | 'open'
  /** Its hour came and went. */
  | 'gone'

/**
 * Whether a task's hour has come, is here, or has gone.
 *
 * Three states and not two, because "not open" covers two opposite things:
 * the morning wird at one in the morning has not come round yet, and the
 * same row at midnight has been missed. Treating them alike would mark half
 * the list as missed every night.
 *
 * An end that cannot be resolved — an adhan on a day whose times never
 * loaded — leaves that end wide open. A day out of signal is not a day of
 * missed worship.
 */
export function windowState(
  task: DailyTask,
  now: Date = new Date(),
  marks: DayMarks = {}
): WindowState {
  const mins = now.getHours() * 60 + now.getMinutes()
  const from = opensAt(task, marks)
  const until = closesAt(task, marks)

  if (from != null && mins < from) return 'soon'
  if (until != null && mins >= until) return 'gone'
  return 'open'
}

/** Whether it can be done right now. */
export function windowOpen(
  task: DailyTask,
  now: Date = new Date(),
  marks: DayMarks = {}
): boolean {
  return windowState(task, now, marks) === 'open'
}

/** The minute its hour comes in, or null where it has no opening. */
export function opensAt(task: DailyTask, marks: DayMarks = {}): number | null {
  return markMinute(task.from, marks)
}

/**
 * The minute this row closes at, or null if it does not close today.
 *
 * A row tied to the dawn stays open while the dawn is unknown. The times come
 * from the network, and a day spent on a train with no signal should not be a
 * day where everything quietly reads as missed.
 */
export function closesAt(task: DailyTask, marks: DayMarks = {}): number | null {
  return markMinute(task.until, marks)
}

// The clock reader lives in src/prayers.ts, beside the five windows.

/** The list a level starts the reader with. */
export function tasksForLevel(level: DailyLevel): DailyTask[] {
  return SUGGESTIONS.filter((s) => s.levels.includes(level)).map(taskFrom)
}

export function defaultTasks(): DailyTask[] {
  return tasksForLevel('muslim')
}

/**
 * What a day came to.
 *
 * Written while the day is still on, and left alone once it is over. The
 * tasks are kept by id rather than by name so that renaming a row does not
 * rewrite the past, and `asked` is kept beside `done` because "three of
 * four" and "three of twelve" are not the same day — and because what the
 * list asked for in March is not what it asks for now.
 */
export interface DayLog {
  /** Ids finished. */
  done: string[]
  /** Ids the day actually asked for: the out-of-season and the missed are
   *  not in here, the same as they are not counted against the day. */
  asked: string[]
  /** Pages of the khatmah read. */
  pages: number
  /** Beads counted, all adhkar together. */
  beads: number
}

interface DailyStore {
  tasks: DailyTask[]
  /** Which starting list is in use, or null once the reader edited it. */
  level: DailyLevel | null
  /** The day `progress` belongs to. */
  day: string
  /** Task id to how far it got today. */
  progress: Record<string, number>
  /**
   * The days that were finished, newest first, kept for the run of them.
   *
   * Only the dates: a hundred days is a few hundred bytes, and the run is the
   * one thing a checklist can give back that a piece of paper cannot.
   */
  finished: string[]
  /**
   * What each day came to, by date, newest pruned to a year or so.
   *
   * The ticks themselves are cleared when the date turns over — a day's
   * worship is that day's — so if nothing wrote them down before midnight
   * there would be nothing to look back at. This is that writing down, and
   * it is the only thing in the app that remembers a day after it has ended.
   */
  log: Record<string, DayLog>

  /** Today's progress, blank again once the date has turned over. */
  todayProgress: () => Record<string, number>
  toggle: (id: string) => void
  setCount: (id: string, n: number) => void
  /**
   * Turns one of a row's several marks on or off.
   *
   * The five prayers are the reason this exists. They are not a count from
   * nothing to five — they are five separate things, each with an hour of its
   * own and a deadline of its own, and "three prayed" is not an answer to
   * "which three". So the row's progress is kept as a field of bits, one per
   * prayer, and a count is only what you get when you add them up.
   */
  toggleFlag: (id: string, index: number) => void
  /**
   * Writes down where today stands, and keeps the run of days with it.
   *
   * Called as the day goes rather than at the end of it, because there is no
   * end of it to call anything at: nobody opens the app at 23:59 to let it
   * close the books. So every change writes the day again, and whatever the
   * last write said is what the month will remember.
   */
  logToday: (entry: DayLog) => void
  /** How many days in a row end at today or yesterday. */
  streak: () => number

  setLevel: (level: DailyLevel) => void
  addTask: (label: string) => void
  addSuggestion: (key: string) => void
  renameTask: (id: string, label: string) => void
  removeTask: (id: string) => void
  moveTask: (id: string, by: number) => void
  restoreDefaults: () => void
  /** True once the reader has built their own wird with «اعمل وردك». */
  built?: boolean
  /** Replaces the whole list with one the reader built step by step. */
  setWird: (tasks: DailyTask[]) => void
}

/** Yesterday's date string, for the run. */
function yesterday(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** The day before the given one, same format. */
function dayBefore(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const date = new Date(y, m - 1, d - 1)
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mm}-${dd}`
}

/**
 * The day's list, and how far through it the reader is.
 *
 * Ticked by hand rather than inferred, with one exception: a dhikr counted on
 * the beads was counted, and the app saw every tap, so those rows read their
 * progress from the beads instead of asking twice. Everything else the app
 * can only see the opening of, not the reading — and a list that congratulates
 * someone for work they did not do is worse than no list.
 *
 * The list itself is kept; the ticks are cleared when the date turns over,
 * because a day's worship is that day's.
 */
export const useDaily = create<DailyStore>()(
  persist(
    (set, get) => ({
      tasks: defaultTasks(),
      level: 'muslim',
      day: today(),
      progress: {},
      finished: [],
      log: {},

      todayProgress: () => (get().day === today() ? get().progress : EMPTY_PROGRESS),

      toggle: (id) =>
        set((s) => {
          const base = s.day === today() ? s.progress : {}
          return {
            day: today(),
            progress: { ...base, [id]: base[id] ? 0 : 1 },
          }
        }),

      toggleFlag: (id, index) =>
        set((s) => {
          if (index < 0 || index > 30) return s
          const base = s.day === today() ? s.progress : {}
          return {
            day: today(),
            progress: { ...base, [id]: (base[id] ?? 0) ^ (1 << index) },
          }
        }),

      setCount: (id, n) =>
        set((s) => {
          const base = s.day === today() ? s.progress : {}
          const task = s.tasks.find((t) => t.id === id)
          const top = task?.target ?? 1
          return {
            day: today(),
            progress: { ...base, [id]: Math.max(0, Math.min(top, n)) },
          }
        }),

      logToday: (entry) =>
        set((s) => {
          const d = today()
          const prev = s.log[d]
          const same =
            prev
            && prev.pages === entry.pages
            && prev.beads === entry.beads
            && prev.done.join() === entry.done.join()
            && prev.asked.join() === entry.asked.join()

          // A day that finished and stayed finished writes nothing at all,
          // which matters: this runs on every change to the card.
          const full = entry.asked.length > 0 && entry.done.length >= entry.asked.length
          const has = s.finished.includes(d)
          if (same && full === has) return s

          const log = { ...s.log }
          if (!same) {
            log[d] = entry
            const days = Object.keys(log).sort()
            // A year and a month or so. Longer than anyone looks back, short
            // enough that the whole thing stays a few tens of kilobytes.
            for (const old of days.slice(0, Math.max(0, days.length - 400))) {
              delete log[old]
            }
          }

          return {
            log,
            finished: full === has
              ? s.finished
              : full
                ? [d, ...s.finished].slice(0, 400)
                : s.finished.filter((x) => x !== d),
          }
        }),

      /*
       * Counted back from today, or from yesterday when today is not finished
       * yet — otherwise a run of thirty days would read as nothing every
       * morning until the last box was ticked, which is exactly when the
       * encouragement is wanted.
       */
      streak: () => {
        const days = new Set(get().finished)
        let cursor = days.has(today()) ? today() : yesterday()
        if (!days.has(cursor)) return 0
        let run = 0
        while (days.has(cursor)) {
          run++
          cursor = dayBefore(cursor)
        }
        return run
      },

      setLevel: (level) =>
        set((s) => {
          /*
           * A reworded row keeps its wording.
           *
           * Someone who wrote "ورد القرآن — جزء" meant it, and having a change
           * of level quietly undo their wording would teach them not to touch
           * either control again.
           */
          const reworded = new Map(
            s.tasks.filter((t) => t.builtin).map((t) => [t.id, t.label])
          )
          const next = tasksForLevel(level).map((t) =>
            reworded.has(t.id) ? { ...t, label: reworded.get(t.id)! } : t
          )
          // Anything written by hand is the reader's, not the level's, so it
          // survives the swap and stays at the end.
          const own = s.tasks.filter((t) => !t.builtin)
          return { level, tasks: [...next, ...own] }
        }),

      addTask: (label) =>
        set((s) => {
          const clean = label.trim()
          if (!clean) return s
          return {
            level: null,
            tasks: [
              ...s.tasks,
              {
                // Unique without a uuid library: the clock does not repeat.
                id: 'task-' + Date.now().toString(36),
                label: clean,
                kind: 'check' as const,
                target: 1,
              },
            ],
          }
        }),

      addSuggestion: (key) =>
        set((s) => {
          if (s.tasks.some((t) => t.id === key)) return s
          const found = SUGGESTIONS.find((x) => x.key === key)
          if (!found) return s
          return { level: null, tasks: [...s.tasks, taskFrom(found)] }
        }),

      renameTask: (id, label) =>
        set((s) => {
          const clean = label.trim()
          if (!clean) return s
          return {
            level: null,
            tasks: s.tasks.map((t) => (t.id === id ? { ...t, label: clean } : t)),
          }
        }),

      removeTask: (id) =>
        set((s) => {
          const { [id]: _gone, ...rest } = s.progress
          return {
            level: null,
            tasks: s.tasks.filter((t) => t.id !== id),
            progress: rest,
          }
        }),

      moveTask: (id, by) =>
        set((s) => {
          const from = s.tasks.findIndex((t) => t.id === id)
          const to = from + by
          if (from < 0 || to < 0 || to >= s.tasks.length) return s
          const tasks = [...s.tasks]
          const [moved] = tasks.splice(from, 1)
          tasks.splice(to, 0, moved)
          return { tasks }
        }),

      restoreDefaults: () => set({ tasks: defaultTasks(), level: 'muslim' }),

      setWird: (tasks) =>
        set((s) => {
          // Today's ticks stay with the rows that stay; a row taken out takes
          // its tick with it.
          const keep = new Set(tasks.map((t) => t.id))
          const progress = Object.fromEntries(
            Object.entries(s.progress).filter(([id]) => keep.has(id))
          )
          // Still a level's list only if it is exactly that level's list.
          const mine = tasks.filter((t) => t.builtin).map((t) => t.id)
          const own = tasks.some((t) => !t.builtin)
          const level = own ? null : LEVELS.find((lv) => {
            const want = tasksForLevel(lv).map((t) => t.id)
            return want.length === mine.length && want.every((id) => mine.includes(id))
          }) ?? null
          return { tasks, progress, level, built: true }
        }),
    }),
    {
      name: 'islamic-daily',
      storage: createJSONStorage(() => AsyncStorage),
      version: 14,
      /**
       * Version 4 kept the prayers as a plain count, nought to five. It is
       * now a field of bits, one per prayer, so that each can have its own
       * deadline — and a count of three has to become *which* three. In order
       * is the only answer available and very nearly always the right one,
       * since the prayers are ticked as the day goes.
       *
       * Only today's count could be affected; yesterday's was cleared when
       * the date turned over.
       *
       * Version 3 is version 4 without the timed rows, so a list stored then
       * has a Fajr row that never closes. The window is a property of the
       * suggestion rather than of anything the reader chose, so it is read
       * back off the suggestion by id, the same way the links and icons were.
       *
       * Version 1 held one fixed day — `{ state: { day, morning, evening,
       * wird, prayers } }` — with no list to edit. Version 2 had the editable
       * list but no levels, no links and no run of days.
       *
       * The four ids version 2 shipped with — morning, evening, wird,
       * prayers — are three of the suggestions' ids and the fourth, so they
       * are matched up rather than replaced: the reader keeps their list, and
       * it gains the arrows and the icons it did not have before.
       */
      migrate: (persisted, version) => {
        // The retired "خاطرة دينية" row lives on in lists saved before it was dropped.
        const RETIRED = new Set(['reflection'])
        // The fixed Riyad row became "كتابي", which reads whichever book settings chose.
        const myBook = SUGGESTIONS.find((x) => x.key === 'mybook')
        const dropRetired = (s: DailyStore) => {
          const tasks = s.tasks ?? []
          const hasMyBook = tasks.some((t) => (t.builtin ?? t.id) === 'mybook')
          // Today's rawatib were a count of rak'at; read as marks it would be nonsense.
          const { ['sunnah-prayers']: _oldCount, ...withoutRawatib } = s.progress ?? {}
          const progress = version < 11 ? withoutRawatib : (s.progress ?? {})
          const next = tasks
              .filter((t) => !RETIRED.has(t.builtin ?? t.id))
              .flatMap((t) => {
                if ((t.builtin ?? t.id) !== 'riyad') return [t]
                return !hasMyBook && myBook ? [taskFrom(myBook)] : []
              })
              .map((t) => (t.label === 'تفسير آية وحفظها' ? { ...t, label: 'تفسير آية' } : t))
              // Where a built-in row leads belongs to the suggestion, not the copy on
              // disk — "تفسير آية" and "حفظ" were saved pointing at the mushaf.
              .map((t) => {
                const known = t.builtin ? SUGGESTIONS.find((x) => x.key === t.builtin) : undefined
                return known ? { ...t, link: known.link, linkArg: known.linkArg, icon: known.icon } : t
              })
              // The rawatib went from a count of twelve rak'at to five marks.
              .map((t) => (t.builtin === 'sunnah-prayers' ? { ...t, target: 5 } : t))
              // The adhkar after prayer went from one tick a day to one after each of the five.
              .map((t) => (t.builtin === 'after-prayer' ? { ...t, kind: 'count' as const, target: 5 } : t))
          // Six levels became nine. A saved list keeps a level's name only if it
          // is exactly that level's list now; otherwise it is the reader's own.
          let level = s.level
          if (version < 12) {
            const mine = new Set(next.filter((t) => t.builtin).map((t) => t.builtin as string))
            level = LEVELS.find((lv) => {
              const want = tasksForLevel(lv).map((t) => t.id)
              return want.length === mine.size && want.every((id) => mine.has(id))
            }) ?? null
          }
          // The adhkar after prayer joined the wird: put on every list once, under the evening's.
          if (version < 13 && !next.some((t) => (t.builtin ?? t.id) === 'after-prayer')) {
            const after = SUGGESTIONS.find((x) => x.key === 'after-prayer')
            if (after) {
              const at = next.findIndex((t) => (t.builtin ?? t.id) === 'evening')
              next.splice(at < 0 ? next.length : at + 1, 0, taskFrom(after))
            }
          }
          return { ...s, progress, tasks: next, level }
        }
        if (version >= 6) return dropRetired(persisted as DailyStore)

        /**
         * Puts the hours back on the rows that have them.
         *
         * A list on disk was written before the two adhkar wirds had an
         * opening and a closing, so its rows carry neither and would stay
         * open all night. The windows belong to the suggestion, not to the
         * copy on disk, so they are taken from the suggestion again —
         * everything the reader actually chose about the row, its name and
         * its place in the list, is left alone.
         */
        const withHours = (tasks: DailyTask[] | undefined) =>
          (tasks ?? defaultTasks()).filter((t) => !RETIRED.has(t.builtin ?? t.id)).map((t) => {
            const known = SUGGESTIONS.find((s) => s.key === (t.builtin ?? t.id))
            return known ? { ...t, from: known.from, until: known.until } : t
          })

        if (version >= 5) {
          const old = persisted as Partial<DailyStore>
          return { ...old, tasks: withHours(old.tasks) } as DailyStore
        }

        /** A count of prayers becomes the first that many, in order. */
        const asFlags = (progress: Record<string, number> | undefined) => {
          const n = progress?.prayers
          if (typeof n !== 'number' || n <= 0 || n > 5) return progress ?? {}
          return { ...progress, prayers: (1 << n) - 1 }
        }

        if (version >= 3) {
          const old = persisted as Partial<DailyStore>
          return {
            ...old,
            progress: asFlags(old.progress),
            tasks: withHours(old.tasks),
          } as DailyStore
        }

        if (version >= 2) {
          const old = persisted as Partial<DailyStore>
          const tasks = withHours((old.tasks ?? defaultTasks()).map((t) => {
            const known = SUGGESTIONS.find((s) => s.key === t.id)
            if (!known) return t
            return {
              ...t,
              builtin: known.key,
              link: known.link,
              linkArg: known.linkArg,
              icon: known.icon,
              onlyOn: known.onlyOn,
            }
          }))
          return {
            ...old,
            tasks,
            progress: asFlags(old.progress),
            // Edited by hand at some point, almost certainly — and claiming a
            // level the list does not match would be worse than claiming none.
            level: null,
            finished: [],
          } as DailyStore
        }

        const old = (persisted as { state?: Record<string, unknown> } | null)?.state
        const progress: Record<string, number> = {}
        if (old) {
          if (old.morning) progress.morning = 1
          if (old.evening) progress.evening = 1
          if (old.wird) progress.wird = 1
          if (typeof old.prayers === 'number') progress.prayers = old.prayers
        }
        return {
          tasks: defaultTasks(),
          level: 'muslim',
          day: typeof old?.day === 'string' ? old.day : today(),
          progress: asFlags(progress),
          finished: [],
        } as unknown as DailyStore
      },
    }
  )
)
