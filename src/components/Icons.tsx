import React from 'react'
import { Ionicons } from '@expo/vector-icons'
import Svg, {
  Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop,
} from 'react-native-svg'
import { useTokens } from '@/theme/ThemeProvider'
import {
  ART, ART_SCALE, ART_VIEWBOX, type ArtName, type IconArt, type IconShape,
} from '@/components/icon-art'

export type IconName =
  | 'play' | 'pause' | 'playAll' | 'playAllOn' | 'download' | 'search' | 'next' | 'prev' | 'rewind' | 'forward' | 'volumeLow' | 'volumeHigh' | 'volumeOff'
  | 'check' | 'trash' | 'volume' | 'menu' | 'x' | 'arrow'
  | 'radio' | 'book' | 'mic' | 'clock' | 'wifi' | 'offline' | 'repeat'
  | 'filter' | 'chevron' | 'home' | 'headphones' | 'beads'
  | 'moon' | 'compass' | 'heart' | 'bookmark' | 'bell'
  | 'mosque' | 'share' | 'settings' | 'live' | 'sun'
  | 'options' | 'textSize' | 'school' | 'expand' | 'palette' | 'scroll'
  | 'bookmarkFilled' | 'plus' | 'edit' | 'more' | 'shuffle'
  | 'eyeOff' | 'fast' | 'flame' | 'alarm' | 'trophy' | 'medal' | 'bulb' | 'erase' | 'pin' | 'timer' | 'lock' | 'link' | 'map' | 'games' | 'favorite' | 'favoriteOn' | 'leaf' | 'food' | 'travel' | 'phone' | 'card'
  // Drawn for this app, and named for what they mean in it rather than for
  // the shape they happen to be.
  | 'prayers' | 'quranWird' | 'jamaah' | 'fajr' | 'mushaf' | 'tafsir'
  | 'liveTv' | 'memorize' | 'read' | 'dayNight' | 'done'
  | 'tahlil' | 'hawqala' | 'salawat' | 'astaghfirullah'
  | 'adhkarMorning' | 'adhkarEvening' | 'arrowLeft' | 'arrowRight'
  // The five mihrab scenes, one for the hour of each adhan.
  | 'adhanFajr' | 'adhanDhuhr' | 'adhanAsr' | 'adhanMaghrib' | 'adhanIsha'

/**
 * The drawn set, by what the app calls each one.
 *
 * Everything here is rendered from `assets/svg`; everything absent from it
 * falls through to Ionicons below. The set was drawn for this app, so where
 * a name is a borrowed approximation — `beads` for the strand of a hundred
 * istighfars, `compass` for the place the times belong to — the art is the
 * real thing and the name is just the old handle, kept so no call site has
 * to change.
 */
const ART_FOR: Partial<Record<IconName, ArtName>> = {
  arrow: 'back',
  arrowLeft: 'arrow-left',
  arrowRight: 'arrow-right',
  astaghfirullah: 'astaghfirullah',
  adhanAsr: 'adhan-asr',
  adhanDhuhr: 'adhan-dhuhr',
  adhanFajr: 'adhan-fajr',
  adhanIsha: 'adhan-isha',
  adhanMaghrib: 'adhan-maghrib',
  adhkarEvening: 'adhkar-evening',
  adhkarMorning: 'adhkar-morning',
  beads: 'astaghfirullah',
  book: 'book',
  bookmark: 'ayah-bookmark',
  bookmarkFilled: 'ayah-bookmark',
  check: 'check',
  compass: 'location',
  dayNight: 'day-night',
  done: 'done',
  download: 'downloads',
  expand: 'focus-mode',
  eyeOff: 'lower-gaze',
  fajr: 'fajr',
  fast: 'fasting',
  hawqala: 'la-hawla',
  headphones: 'listen',
  heart: 'salawat',
  home: 'home',
  jamaah: 'jami',
  live: 'live',
  liveTv: 'live-tv',
  memorize: 'memorize',
  menu: 'menu',
  moon: 'adhkar-evening',
  mosque: 'mosque',
  mushaf: 'mushaf',
  options: 'options',
  palette: 'theme-mode',
  prayers: 'prayers',
  quranWird: 'quran-wird',
  radio: 'radio',
  read: 'read',
  salawat: 'salawat',
  school: 'test-yourself',
  scroll: 'auto-scroll',
  search: 'search',
  settings: 'settings',
  share: 'share',
  sun: 'sun',
  tafsir: 'tafsir',
  tahlil: 'la-ilaha-illallah',
  textSize: 'font-size',
}

/** The ones with no drawing of their own yet. */
const MAP: Partial<Record<IconName, keyof typeof Ionicons.glyphMap>> = {
  plus: 'add',
  edit: 'create-outline',
  play: 'play',
  pause: 'pause',
  /** «تشغيل الكل»: off, and on. */
  playAll: 'play-circle-outline',
  playAllOn: 'play-circle',
  next: 'play-skip-forward',
  prev: 'play-skip-back',
  rewind: 'play-back',
  forward: 'play-forward',
  volumeLow: 'volume-low',
  volumeHigh: 'volume-high',
  volumeOff: 'volume-mute',
  trash: 'trash-outline',
  volume: 'volume-medium-outline',
  x: 'close',
  mic: 'mic-outline',
  clock: 'time-outline',
  wifi: 'wifi-outline',
  offline: 'cloud-offline-outline',
  repeat: 'repeat',
  more: 'ellipsis-vertical',
  shuffle: 'shuffle',
  filter: 'filter-outline',
  chevron: 'chevron-down',
  bell: 'notifications-outline',
  /** The run of finished days. */
  flame: 'flame',
  alarm: 'alarm-outline',
  trophy: 'trophy-outline',
  bulb: 'bulb-outline',
  erase: 'backspace-outline',
  pin: 'location-outline',
  timer: 'stopwatch-outline',
  medal: 'medal',
  lock: 'lock-closed-outline',
  /** A section's ties to the same theme elsewhere in the mushaf. */
  link: 'git-network-outline',
  map: 'map-outline',
  games: 'game-controller-outline',
  /** «المفضلة»: a heart. (`heart` is the salawat drawing, not one.) */
  favorite: 'heart-outline',
  favoriteOn: 'heart',
  /** «أحيِ سنة»: the garden, and two of its beds. */
  leaf: 'leaf-outline',
  food: 'restaurant-outline',
  travel: 'airplane-outline',
  /** The ways to pay for a book: the phone line's balance, a bank card. */
  phone: 'phone-portrait-outline',
  card: 'card-outline',
}

/**
 * The gold the set is drawn in.
 *
 * Six stops, light to dark and back and down again, which is what makes a
 * flat stroke read as metal rather than as a yellow line. Laid out in the
 * art's own 64 grid, so the sheen falls the same way across every icon
 * whatever size it is asked for.
 */
const GOLD = [
  ['0', '#FFF6CF'],
  ['0.22', '#F0CD6A'],
  ['0.48', '#B98A2C'],
  ['0.62', '#E9C566'],
  ['0.82', '#9C6E1E'],
  ['1', '#6E4B12'],
] as const

function shapeOf(shape: IconShape, index: number, paint: string) {
  /*
   * A filled shape says so by overriding the group; everything else is drawn
   * with the group's stroke. A few carry a wash rather than a solid fill, or
   * a hairline finer than the rest of the icon — the arch's tint and the
   * dawn's rays — and those two overrides come through with them.
   */
  const own = {
    ...(shape.fill ? { fill: paint, stroke: 'none' as const } : null),
    ...(shape.fo != null ? { fillOpacity: shape.fo } : null),
    ...(shape.sw != null ? { strokeWidth: shape.sw } : null),
  }

  if (shape.t === 'c') {
    return <Circle key={index} cx={shape.cx} cy={shape.cy} r={shape.r} {...own} />
  }
  if (shape.t === 'r') {
    return (
      <Rect
        key={index}
        x={shape.x}
        y={shape.y}
        width={shape.w}
        height={shape.h}
        rx={shape.rx}
        {...own}
      />
    )
  }
  return <Path key={index} d={shape.d} {...own} />
}

/**
 * One of the drawn icons.
 *
 * Gold unless a colour is named. Naming one is how a caller says the icon is
 * somewhere gold cannot go — on a gold button, or greyed out because the row
 * it belongs to is finished — and then the whole icon is that colour and the
 * gradient is not built at all.
 */
function ArtIcon({ art, size, color }: { art: IconArt; size: number; color?: string }) {
  const paint = color ?? 'url(#gold)'
  const outside = art.k.filter((shape) => !shape.in)
  const inside = art.k.filter((shape) => shape.in)

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${ART_VIEWBOX} ${ART_VIEWBOX}`}>
      <Defs>
        {color ? null : (
          <LinearGradient
            id="gold"
            gradientUnits="userSpaceOnUse"
            x1="18"
            y1="9"
            x2="46"
            y2="55"
          >
            {GOLD.map(([offset, stopColor]) => (
              <Stop key={offset} offset={offset} stopColor={stopColor} />
            ))}
          </LinearGradient>
        )}
        {art.clip ? (
          <ClipPath id="arch">
            <Path d={art.clip} />
          </ClipPath>
        ) : null}
      </Defs>

      <G
        transform={`scale(${ART_SCALE})`}
        fill="none"
        stroke={paint}
        strokeWidth={art.sw}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {outside.map((shape, i) => shapeOf(shape, i, paint))}
        {/* The scene inside the arch, which the arch cuts to its own shape. */}
        {inside.length ? (
          <G clipPath="url(#arch)">
            {inside.map((shape, i) => shapeOf(shape, i, paint))}
          </G>
        ) : null}
      </G>
    </Svg>
  )
}

export function Icon({
  name,
  size = 20,
  color,
  gold = false,
}: {
  name: IconName
  size?: number
  /** Omit it to let the icon be gold. See `ArtIcon`. */
  color?: string
  /** Gold for the ones with no drawing of their own too, so a list mixing both reads as one set. */
  gold?: boolean
}) {
  const { colors } = useTokens()

  const art = ART_FOR[name]
  if (art) return <ArtIcon art={ART[art]} size={size} color={color} />

  const fallback = MAP[name]
  if (!fallback) return null
  return <Ionicons name={fallback} size={size} color={color ?? (gold ? colors.primary : colors.textPrimary)} />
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
