import { showAlert } from '@/components/AppAlert'
import { fmt } from '@/achievements/tracks'
import { balanceOf, toPounds, useWallet } from '@/store/wallet'
import type { ShopItem } from './catalog'

/** Asks before buying, says how much is in hand, and refuses when it is not enough. */
export function confirmBuy(item: ShopItem, then?: () => void) {
  const w = useWallet.getState()
  if (w.owned[item.id]) { then?.(); return }
  const have = toPounds(balanceOf(w.log))
  if (have < item.price) {
    showAlert(
      'رصيدك مش كفاية',
      `«${item.title}» بـ${fmt(item.price)} جنيه، ورصيدك ${fmt(have)} جنيه. كمّل وردك وأذكارك وهتوصل قريب بإذن الله.`,
    )
    return
  }
  showAlert(
    `تشتري «${item.title}»؟`,
    `السعر ${fmt(item.price)} جنيه من رصيدك (${fmt(have)} جنيه). هيفضل معاك على طول.`,
    [
      { text: 'لأ', style: 'cancel' },
      {
        text: 'اشتري',
        onPress: () => {
          const r = useWallet.getState().buy(item)
          if ('error' in r) showAlert('مقدرناش نكمّل', r.error)
          else then?.()
        },
      },
    ],
  )
}
