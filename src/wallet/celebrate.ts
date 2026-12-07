import { router } from 'expo-router'
import { alertOpen, showAlert } from '@/components/AppAlert'
import { fmt } from '@/achievements/tracks'
import { toPounds, useWallet } from '@/store/wallet'

/**
 * Tells the reader of a reward as it lands: «ما شاء الله! 🎉» and what it
 * added. Several at once are told together. If another dialog is up it
 * waits for it to close.
 */
export function startCelebrations(): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const tell = () => {
    timer = null
    const w = useWallet.getState()
    if (!w.fresh.length) return
    if (alertOpen()) { timer = setTimeout(tell, 2500); return }
    const keys = new Set(w.fresh)
    const got = w.log.filter((t) => t.kind === 'earn' && keys.has(t.key))
    for (const k of keys) w.dropFresh(k)
    if (!got.length) return
    const points = got.reduce((n, t) => n + t.points, 0)
    const why = got.length === 1 ? `${got[0].reason}\n\n` : `${got.slice(0, 4).map((t) => `• ${t.reason}`).join('\n')}${got.length > 4 ? `\n• و${fmt(got.length - 4)} كمان` : ''}\n\n`
    showAlert(
      'ما شاء الله! 🎉',
      `${why}حصلت على ${fmt(toPounds(points))} جنيه (${fmt(points)} نقطة) أضيفت إلى محفظتك في ورد`,
      [
        { text: 'تمام' },
        { text: 'افتح المحفظة', onPress: () => router.push('/wallet' as never) },
      ],
    )
  }
  const soon = () => { if (!timer) timer = setTimeout(tell, 900) }
  const off = useWallet.subscribe((s, was) => { if (s.fresh.length && s.fresh !== was.fresh) soon() })
  soon()
  return () => { off(); if (timer) clearTimeout(timer) }
}
