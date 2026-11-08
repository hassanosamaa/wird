import React from 'react'
import { Ionicons } from '@expo/vector-icons'
import Svg, { Path, G } from 'react-native-svg'
import { useTokens } from '@/theme/ThemeProvider'

export type IconName =
  | 'play' | 'pause' | 'download' | 'search' | 'next' | 'prev'
  | 'check' | 'trash' | 'volume' | 'menu' | 'x' | 'arrow'
  | 'radio' | 'book' | 'mic' | 'clock' | 'wifi' | 'repeat'
  | 'filter' | 'chevron' | 'home' | 'headphones' | 'beads'
  | 'moon' | 'compass' | 'heart' | 'bookmark' | 'bell'
  | 'mosque' | 'share' | 'settings' | 'live' | 'sun'
  | 'options' | 'textSize' | 'school' | 'expand' | 'palette' | 'scroll'
  | 'bookmarkFilled' | 'plus' | 'edit'

const MAP: Record<IconName, keyof typeof Ionicons.glyphMap> = {
  plus: 'add',
  edit: 'create-outline',
  play: 'play',
  pause: 'pause',
  download: 'download-outline',
  search: 'search-outline',
  next: 'play-skip-forward',
  prev: 'play-skip-back',
  check: 'checkmark',
  trash: 'trash-outline',
  volume: 'volume-medium-outline',
  menu: 'menu-outline',
  x: 'close',
  arrow: 'arrow-back',
  radio: 'radio-outline',
  book: 'book-outline',
  mic: 'mic-outline',
  clock: 'time-outline',
  wifi: 'wifi-outline',
  repeat: 'repeat',
  filter: 'filter-outline',
  chevron: 'chevron-down',
  home: 'home-outline',
  headphones: 'headset-outline',
  beads: 'ellipsis-horizontal-circle-outline',
  moon: 'moon-outline',
  compass: 'compass-outline',
  heart: 'heart-outline',
  bookmark: 'bookmark-outline',
  bell: 'notifications-outline',
  mosque: 'business-outline',
  share: 'share-outline',
  settings: 'settings-outline',
  live: 'pulse-outline',
  sun: 'sunny-outline',
  options: 'options-outline',
  textSize: 'text-outline',
  school: 'school-outline',
  expand: 'expand-outline',
  palette: 'color-palette-outline',
  scroll: 'arrow-down-circle-outline',
  // Solid, unlike the outline used in menus: on the page it has to read as a
  // mark at body size, where an outline closes up into a smudge.
  bookmarkFilled: 'bookmark',
}

export function Icon({
  name,
  size = 20,
  color,
}: {
  name: IconName
  size?: number
  color?: string
}) {
  const { colors } = useTokens()
  return <Ionicons name={MAP[name]} size={size} color={color ?? colors.textPrimary} />
}

export function Crescent({ size = 48, color }: { size?: number; color?: string }) {
  const { colors } = useTokens()
  const fill = color ?? colors.secondary
  return (
    <Svg viewBox="0 0 100 100" width={size} height={size} fill="none">
      <Path d="M64 8a44 44 0 1 0 0 84A36 36 0 1 1 64 8Z" fill={fill} />
      <Path
        d="M78 30l3.2 8.4L90 41.6l-8.8 3.2L78 53l-3.2-8.2L66 41.6l8.8-3.2Z"
        fill={fill}
      />
    </Svg>
  )
}

export function Equalizer({ active, color }: { active: boolean; color?: string }) {
  const { colors } = useTokens()
  if (!active) return null
  const stroke = color ?? colors.primary
  return (
    <Svg width={16} height={16} viewBox="0 0 16 16">
      <G>
        {[0, 1, 2, 3].map((i) => (
          <Path
            key={i}
            d={`M${2 + i * 4} 16 V8`}
            stroke={stroke}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        ))}
      </G>
    </Svg>
  )
}
