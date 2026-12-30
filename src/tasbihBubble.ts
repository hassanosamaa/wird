import { AppState } from 'react-native'
import { AdhanAlarm } from '../modules/adhan-alarm'
import { showAlert } from '@/components/AppAlert'
import { today, useTasbih } from '@/store/tasbih'
import { useTasbihAuto } from '@/store/tasbihAuto'

/**
 * The beads floating over other apps (build 25 on): left mid-count, the app
 * puts a small ring counter on the screen with the dhikr and its count, and
 * takes the count back when it comes to the front again. Left on «تلقائي», the
 * ring goes on counting by itself at the same pace (from build 33).
 */

/** Whether this install has the floating beads at all. */
export const canBubble = () => !!AdhanAlarm?.showTasbihBubble

/** A count stopped part-way today on the beads in hand, or null. */
function unfinished() {
  const s = useTasbih.getState()
  const d = s.adhkar.find((x) => x.id === s.activeId)
  if (!d) return null
  const count = s.countOf(d.id)
  const pace = useTasbihAuto.getState().pace
  if ((count <= 0 && !pace) || count >= d.target) return null
  // Counted today and not hours ago: the beads were really just put down.
  if (!pace && Date.now() - s.touchedAt > 6 * 3600_000) return null
  return { id: d.id, text: d.text, count, target: d.target, day: today(), paceMs: Math.round((pace ?? 0) * 1000) }
}

function putOut() {
  if (!canBubble() || useTasbih.getState().float !== 'on') return
  if (!AdhanAlarm?.canFloat?.()) return
  const u = unfinished()
  if (u) AdhanAlarm?.showTasbihBubble?.(JSON.stringify(u))
}

function takeBack() {
  const raw = AdhanAlarm?.takeTasbihBubble?.()
  if (!raw) return
  try {
    const r = JSON.parse(raw) as { id: string; count: number; day: string; held?: boolean }
    const s = useTasbih.getState()
    if (r.day !== today() || !s.adhkar.some((d) => d.id === r.id)) return
    // Never less than the app already has: the bubble only ever adds.
    const by = Math.max(0, r.count - s.countOf(r.id))
    if (by) s.setCount(r.id, r.count)
    useTasbihAuto.setState({ back: { id: r.id, by, held: !!r.held } })
  } catch { /* nothing to take */ }
}

/** Out when the app goes to the back, back in when it comes to the front. Call once. */
export function startTasbihBubble() {
  if (!canBubble()) return () => {}
  // Only once the saved counts are read, or they would be written over the bubble's.
  if (useTasbih.persist.hasHydrated()) takeBack()
  const hydrated = useTasbih.persist.onFinishHydration(() => takeBack())
  const sub = AppState.addEventListener('change', (st) => {
    if (st === 'background') putOut()
    else if (st === 'active' && useTasbih.persist.hasHydrated()) takeBack()
  })
  return () => { sub.remove(); hydrated() }
}

/** Turns the floating beads on, sending the reader to the permission first when it is missing. */
export function turnBubbleOn() {
  useTasbih.getState().setFloat('on')
  if (!AdhanAlarm?.canFloat?.()) {
    showAlert('اسمح بالظهور فوق التطبيقات', 'هنفتحلك الإعدادات، فعّل «الظهور فوق التطبيقات الأخرى» لتطبيق رفيق المسلم وارجع.', [
      { text: 'بعدين', style: 'cancel' },
      { text: 'افتح الإعدادات', onPress: () => { AdhanAlarm?.openFloatSettings?.() } },
    ])
  }
}

/** Asked once, the first time the beads are left mid-count. */
export function askBubbleOnce() {
  if (!canBubble() || useTasbih.getState().float !== 'ask' || !unfinished()) return
  showAlert('السبحة تفضل معاك؟', 'لما تخرج من التطبيق وإنت لسه مكمّلتش، تظهرلك سبحة صغيرة فوق أي تطبيق تكمّل عليها العدّ.', [
    { text: 'لا', style: 'cancel', onPress: (replaced) => { if (!replaced) useTasbih.getState().setFloat('off') } },
    { text: 'أيوه', onPress: turnBubbleOn },
  ])
}

/** From the side menu: says whether the floating beads are on, and turns them the other way. */
export function toggleBubble() {
  const on = useTasbih.getState().float === 'on' && !!AdhanAlarm?.canFloat?.()
  if (on) {
    showAlert('السبحة العايمة شغّالة', 'لما تخرج من التطبيق وإنت لسه مكمّلتش التسبيح، بتظهرلك سبحة صغيرة فوق أي تطبيق.', [
      { text: 'سيبها', style: 'cancel' },
      { text: 'اقفلها', style: 'destructive', onPress: () => useTasbih.getState().setFloat('off') },
    ])
    return
  }
  showAlert('السبحة العايمة', 'لما تخرج من التطبيق وإنت لسه مكمّلتش التسبيح، تظهرلك سبحة صغيرة فوق أي تطبيق تكمّل عليها العدّ، والعدد بيرجع للتطبيق.', [
    { text: 'لا', style: 'cancel' },
    { text: 'شغّلها', onPress: turnBubbleOn },
  ])
}
