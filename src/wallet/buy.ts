import { showAlert } from '@/components/AppAlert'
import { fmt } from '@/achievements/tracks'
import { balanceOf, useWallet } from '@/store/wallet'
import type { ShopItem } from './catalog'

/** Asks before buying, says how much is in hand, and refuses when it is not enough. */
export function confirmBuy(item: ShopItem, then?: () => void) {
  const w = useWallet.getState()
  if (w.owned[item.id]) { then?.(); return }
  const have = balanceOf(w.log)
  if (have < item.price) {
    showAlert(
      'نقطك مش كفاية',
      `«${item.title}» بـ${fmt(item.price)} نقطة، ومعاك ${fmt(have)} نقطة. كمّل وردك وأذكارك وهتوصل قريب بإذن الله.`,
    )
    return
  }
  showAlert(
    `تشتري «${item.title}»؟`,
    `هنخصم ${fmt(item.price)} نقطة من رصيدك (معاك ${fmt(have)} نقطة).\n\nالشراء بالنقط بيتحفظ على الموبايل ده بس، ومابيرجعش لو مسحت التطبيق.`,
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
