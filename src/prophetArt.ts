import type { ImageSourcePropType } from 'react-native'

/** The scene each lesson wears, by its slug; built by scripts/build-prophet-art.cjs. */
const MUSA = require('../assets/prophets/musa.jpg')
const YUSUF = require('../assets/prophets/yusuf.jpg')
const MUSA_GLASS = require('../assets/prophets/musa-glass.jpg')
const YUSUF_GLASS = require('../assets/prophets/yusuf-glass.jpg')

export const PROPHET_ART: Record<string, ImageSourcePropType> = {
  'prophets-01': require('../assets/prophets/adam.jpg'),
  'prophets-02': require('../assets/prophets/nuh.jpg'),
  'prophets-03': require('../assets/prophets/salih.jpg'),
  'prophets-04': require('../assets/prophets/ibrahim.jpg'),
  'prophets-06': YUSUF,
  'prophets-07': YUSUF,
  'prophets-08': require('../assets/prophets/lut.jpg'),
  'prophets-09': require('../assets/prophets/ayyub.jpg'),
  'prophets-10': require('../assets/prophets/sulayman.jpg'),
  'prophets-11': MUSA,
  'prophets-12': MUSA,
  'prophets-13': MUSA,
  'prophets-14': require('../assets/prophets/yunus.jpg'),
  'prophets-15': require('../assets/prophets/isa.jpg'),
}

/** The same scenes blurred: the frosted glass under a card's words. */
export const PROPHET_GLASS: Record<string, ImageSourcePropType> = {
  'prophets-01': require('../assets/prophets/adam-glass.jpg'),
  'prophets-02': require('../assets/prophets/nuh-glass.jpg'),
  'prophets-03': require('../assets/prophets/salih-glass.jpg'),
  'prophets-04': require('../assets/prophets/ibrahim-glass.jpg'),
  'prophets-06': YUSUF_GLASS,
  'prophets-07': YUSUF_GLASS,
  'prophets-08': require('../assets/prophets/lut-glass.jpg'),
  'prophets-09': require('../assets/prophets/ayyub-glass.jpg'),
  'prophets-10': require('../assets/prophets/sulayman-glass.jpg'),
  'prophets-11': MUSA_GLASS,
  'prophets-12': MUSA_GLASS,
  'prophets-13': MUSA_GLASS,
  'prophets-14': require('../assets/prophets/yunus-glass.jpg'),
  'prophets-15': require('../assets/prophets/isa-glass.jpg'),
}
