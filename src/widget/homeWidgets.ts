import { AppState } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AZKAR_EVENING_ID, AZKAR_MORNING_ID, getAzkarDetail, SURAH_NAMES } from '@/api'
import { AYAH_TOPICS, THEMED_AYAHS, type ThemedAyah } from '@/data/themedAyahs'
import { PRAYERS } from '@/prayers'
import { useDaily } from '@/store/daily'
import { today, useTasbih } from '@/store/tasbih'
import type { Theme } from '@/theme/tokens'
import { AdhanAlarm } from '../../modules/adhan-alarm'
import { toArabicNum, WIDGET_DAYS_KEY, type WidgetSnapshot } from './widgetData'

/**
 * The widgets Android draws on its own (HomeWidgets.kt, build 33 on): the
 * clock, the prayers to mark, the beads, the adhkar, an ayah, the seasons and
 * the next fast. The app hands them all they show in one piece, and takes back
 * what was tapped on them while it was away.
 */
export const canHomeWidgets = () => !!AdhanAlarm?.setWidgetData

/** Longer than this does not sit on a widget in letters worth reading. */
const AYAH_MOST = 95

const verseRef = (v: ThemedAyah) =>
  `سورة ${SURAH_NAMES[v.s] ?? ''} · ${v.to ? `الآيات ${toArabicNum(v.a)}–${toArabicNum(v.to)}` : `آية ${toArabicNum(v.a)}`}`

/** The short ones, a topic at a time in turn, so two in a row are not of the same feeling. */
export function shortAyat(): { text: string; ref: string; uri: string }[] {
  const lists = AYAH_TOPICS.map((t) => THEMED_AYAHS[t.id].filter((v) => v.text.length <= AYAH_MOST))
  const seen = new Set<string>()
  const out: { text: string; ref: string; uri: string }[] = []
  for (let i = 0; lists.some((l) => i < l.length); i++) {
    for (const v of lists.map((l) => l[i])) {
      if (!v || seen.has(`${v.s}:${v.a}`)) continue
      seen.add(`${v.s}:${v.a}`)
      out.push({ text: v.text, ref: verseRef(v), uri: `quran/${v.s}?ayah=${v.a}` })
    }
  }
  return out
}

/** «٥:١٢ ص» and its moment, for each prayer of the days kept. */
export function prayersOf(days: WidgetSnapshot['days']): { at: number; name: string; time: string }[] {
  const out: { at: number; name: string; time: string }[] = []
  for (const [key, day] of Object.entries(days)) {
    const [dd, mm, yy] = key.split('-').map(Number)
    for (const p of PRAYERS) {
      const m = /(\d{1,2}):(\d{2})/.exec(day.timings[p.key as keyof typeof day.timings] ?? '')
      if (!m) continue
      const h = Number(m[1])
      out.push({
        at: new Date(yy, mm - 1, dd, h, Number(m[2])).getTime(),
        name: p.label,
        time: `${toArabicNum(h % 12 || 12)}:${toArabicNum(m[2])} ${h < 12 ? 'ص' : 'م'}`,
      })
    }
  }
  return out.sort((a, b) => a.at - b.at)
}

async function adhkarOf(id: number) {
  const set = await getAzkarDetail(id)
  if (!set) return null
  return {
    title: set.title,
    uri: `azkar/${id}?title=${encodeURIComponent(set.title)}`,
    items: set.items.map((i) => ({ t: String(i.ARABIC_TEXT ?? '').trim(), n: Math.max(1, Number(i.REPEAT) || 1) })).filter((i) => i.t),
  }
}

/** The adhkar and the ayat never change while the app is open. */
let fixed: Promise<object> | null = null
const fixedPart = () => (fixed ??= Promise.all([adhkarOf(AZKAR_MORNING_ID), adhkarOf(AZKAR_EVENING_ID)])
  .then(([morning, evening]) => ({ adhkar: { morning, evening }, ayat: shortAyat() }))
  .catch((e) => { fixed = null; throw e }))

/** The marks and the beads tapped on the home screen, into the app's own lists. */
function takeBack(): void {
  const raw = AdhanAlarm?.takeWidgetTaps?.()
  if (!raw) return
  try {
    const t = JSON.parse(raw) as { marks?: { day: string; mask: number }; beads?: { id: string; count: number; day: string } }
    if (t.marks?.day === today()) {
      const daily = useDaily.getState()
      const differs = (daily.todayProgress()['prayers'] ?? 0) ^ t.marks.mask
      PRAYERS.forEach((_, i) => { if (differs & (1 << i)) daily.toggleFlag('prayers', i) })
    }
    const beads = useTasbih.getState()
    if (t.beads?.day === today() && beads.adhkar.some((d) => d.id === t.beads!.id)) beads.setCount(t.beads.id, t.beads.count)
  } catch { /* nothing that can be read */ }
}

let look: object = {}
let last = ''

async function push(): Promise<void> {
  if (!canHomeWidgets()) return
  // Before both are read from disk they are blank, and would wipe the widgets' marks and count.
  if (!useDaily.persist.hasHydrated() || !useTasbih.persist.hasHydrated()) return
  let days: WidgetSnapshot['days'] = {}
  let rest: object
  try {
    const raw = await AsyncStorage.getItem(WIDGET_DAYS_KEY)
    days = raw ? (JSON.parse(raw) as WidgetSnapshot).days : {}
    rest = await fixedPart()
  } catch { return }
  // First what was tapped, or this would be written over it. Nothing waits between here and the end.
  takeBack()
  const beads = useTasbih.getState()
  const dhikr = beads.adhkar.find((d) => d.id === beads.activeId)
  const json = JSON.stringify({
    look,
    prayers: prayersOf(days),
    marks: { day: today(), mask: useDaily.getState().todayProgress()['prayers'] ?? 0 },
    ...(dhikr ? { beads: { id: dhikr.id, text: dhikr.text, target: dhikr.target, count: beads.countOf(dhikr.id), day: today() } } : {}),
    ...rest,
  })
  if (json === last) return
  last = json
  AdhanAlarm?.setWidgetData?.(json)
}

let soon: ReturnType<typeof setTimeout> | null = null
/** Once things have settled: a count on the beads is many changes, and one redraw. */
export function pushHomeWidgets(wait = 1200): void {
  if (!canHomeWidgets()) return
  if (soon) clearTimeout(soon)
  soon = setTimeout(() => { soon = null; void push() }, wait)
}

/** The app's colours as they are now, for the widgets to wear. */
export function dressHomeWidgets(colors: Theme['colors']): void {
  look = {
    surface: colors.surface, chip: colors.surface2, border: colors.borderStrong,
    gold: colors.primary, onGold: colors.textOnPrimary, text: colors.textPrimary, soft: colors.textSecondary,
    // The hour's picture behind, with light letters of its own; false gives the plain card in the colours above.
    picture: true,
  }
  pushHomeWidgets()
}

/** Call once. Keeps the widgets in step with the app, and the app with what was tapped on them. */
export function startHomeWidgets(): () => void {
  if (!canHomeWidgets()) return () => {}
  const ready = () => {
    if (!useDaily.persist.hasHydrated() || !useTasbih.persist.hasHydrated()) return
    takeBack()
    pushHomeWidgets()
  }
  ready()
  const undo = [
    useDaily.persist.onFinishHydration(ready),
    useTasbih.persist.onFinishHydration(ready),
    useDaily.subscribe((s, prev) => { if (s.progress !== prev.progress) pushHomeWidgets() }),
    useTasbih.subscribe((s, prev) => {
      if (s.counts !== prev.counts || s.activeId !== prev.activeId || s.adhkar !== prev.adhkar) pushHomeWidgets()
    }),
  ]
  const app = AppState.addEventListener('change', (st) => {
    if (st === 'active') ready()
    // Leaving: at once, as the home screen is what comes next.
    else if (st === 'background') pushHomeWidgets(0)
  })
  return () => { undo.forEach((u) => u()); app.remove() }
}

export const pinHomeWidget = (name: string): boolean => {
  try { return AdhanAlarm?.pinWidget?.(name) ?? false } catch { return false }
}
