import React, { useMemo } from 'react'
import Svg, {
  Circle, Defs, Line, Path, RadialGradient, Rect, Stop,
} from 'react-native-svg'
import { useTokens } from '@/theme/ThemeProvider'
import { alpha } from '@/theme/tokens'
import { strandGeometry } from '@/misbaha'

interface Props {
  size: number
  /** How many beads the strand holds — one lap of it. */
  perLap: number
  /** How many of this lap have been told. */
  inLap: number
  /** Dimmed while the target is already reached. */
  complete?: boolean
}

/**
 * Below this the strand is drawn plain: the tassel and the separators are
 * detail, and detail at thumbnail size is only noise.
 */
const FULL_DETAIL = 140

/** How much of the square the tassel hangs into. Nothing, when it is small. */
function tasselOf(size: number): number {
  return size >= FULL_DETAIL ? size * 0.13 : 0
}

/**
 * How far above the middle of the square the loop's middle sits.
 *
 * The tassel hangs below the loop and takes its room out of the same square,
 * so the loop rides up by half of it. Anything laid over the beads — the
 * count, in both places this is used — has to ride up by the same amount, or
 * it sits low inside the strand instead of in the middle of it.
 */
export function beadsCentreOffset(size: number): number {
  return tasselOf(size) / 2
}

/**
 * The strand, as a misbaha and not as a ring.
 *
 * A misbaha is a long loop, not a circle: the beads run up one side, round
 * the top, and down the other to the imam bead at the foot, where the two
 * ends of the cord are joined and the tassel hangs. Drawn as a circle it read
 * as a progress dial with dots on it — accurate about the count and wrong
 * about the thing.
 *
 * The shape is a stadium: two straight runs with a half-round cap at each
 * end. Beads are spaced along it by arc length rather than by angle, so they
 * sit an even distance apart all the way round instead of crowding on the
 * caps.
 *
 * Long counts are told in laps. A hundred on a thirty-three bead strand is
 * three times round and one more, which is how it is actually counted, so the
 * strand shows the lap in hand and the number beneath carries the total.
 */
export function TasbihBeads({ size, perLap, inLap, complete = false }: Props) {
  const { colors } = useTokens()

  const detailed = size >= FULL_DETAIL
  const tassel = tasselOf(size)

  const geometry = useMemo(
    () => strandGeometry(size, perLap, tassel),
    [size, perLap, tassel]
  )

  const { at, beadR, cord, cx, slots, foot } = geometry

  const beads = useMemo(
    () =>
      Array.from({ length: perLap }, (_, i) => {
        const point = at((i + 1) / slots)
        return { i, x: point.x, y: point.y }
      }),
    [perLap, at, slots]
  )

  /*
   * The two small beads that divide a thirty-three strand into three elevens.
   * They are on the cord, not of the count — which is exactly what they are
   * on a real strand, and what makes eleven tellable without looking.
   */
  const dividers = useMemo(() => {
    if (!detailed || perLap % 3 !== 0 || perLap < 9) return []
    const step = perLap / 3
    return [step, step * 2].map((n) => at((n + 0.5) / slots))
  }, [detailed, perLap, at, slots])

  return (
    <Svg width={size} height={size}>
      <Defs>
        {/* A little depth, so a bead reads as a bead and not as a dot. */}
        <RadialGradient id="told" cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor={colors.primaryLight} />
          <Stop offset="1" stopColor={colors.primary} />
        </RadialGradient>
        <RadialGradient id="untold" cx="35%" cy="30%" r="75%">
          <Stop offset="0" stopColor={alpha(colors.textSecondary, 0.22)} />
          <Stop offset="1" stopColor={alpha(colors.textSecondary, 0.12)} />
        </RadialGradient>
        <RadialGradient id="imam" cx="35%" cy="25%" r="80%">
          <Stop offset="0" stopColor={alpha(colors.secondary, 0.75)} />
          <Stop offset="1" stopColor={alpha(colors.secondary, 0.45)} />
        </RadialGradient>
      </Defs>

      {/* The cord. */}
      <Path
        d={cord}
        stroke={alpha(colors.textSecondary, 0.22)}
        strokeWidth={1}
        fill="none"
      />

      {dividers.map((point, i) => (
        <Circle
          key={'divider-' + i}
          cx={point.x}
          cy={point.y}
          r={Math.max(1.2, beadR * 0.3)}
          fill={alpha(colors.textSecondary, 0.45)}
        />
      ))}

      {beads.map((bead) => {
        const told = bead.i < inLap
        // The one about to be told, so the thumb knows where it is.
        const next = bead.i === inLap && !complete
        return (
          <Circle
            key={bead.i}
            cx={bead.x}
            cy={bead.y}
            r={told ? beadR : beadR * 0.82}
            fill={told ? 'url(#told)' : 'url(#untold)'}
            stroke={next ? colors.secondary : 'none'}
            strokeWidth={next ? 1.5 : 0}
            opacity={complete && !told ? 0.4 : 1}
          />
        )
      })}

      {/*
        The imam bead, at the foot where the cord is joined.
       *
       * Longer than it is wide, the way it is turned on a real strand, and
       * the one place the eye can start a lap from without counting.
       */}
      <Rect
        x={cx - beadR * 0.78}
        y={foot - beadR * 1.15}
        width={beadR * 1.56}
        height={beadR * 2.5}
        rx={beadR * 0.78}
        fill="url(#imam)"
      />

      {/* And the tassel below it, which is what makes it a misbaha. */}
      {detailed ? (
        <>
          <Line
            x1={cx}
            y1={foot + beadR * 1.35}
            x2={cx}
            y2={foot + beadR * 1.35 + tassel * 0.22}
            stroke={alpha(colors.secondary, 0.45)}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
          {[-1, -0.35, 0.35, 1].map((spread, i) => (
            <Line
              key={'thread-' + i}
              x1={cx}
              y1={foot + beadR * 1.35 + tassel * 0.22}
              x2={cx + spread * tassel * 0.2}
              y2={foot + beadR * 1.35 + tassel * 0.78}
              stroke={alpha(colors.secondary, 0.32)}
              strokeWidth={1.2}
              strokeLinecap="round"
            />
          ))}
        </>
      ) : null}
    </Svg>
  )
}
