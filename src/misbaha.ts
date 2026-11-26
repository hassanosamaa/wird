/**
 * The shape of a misbaha, worked out in numbers.
 *
 * A misbaha is a long loop, not a circle: the beads run up one side, round
 * the top, and down the other to the imam bead at the foot, where the two
 * ends of the cord are joined and the tassel hangs. The outline here is a
 * stadium — two straight runs with a half-round cap at each end — and the
 * beads are spaced along it **by arc length**, which is the whole reason this
 * is arithmetic and not angles: spaced by angle they would crowd on the caps
 * and spread out on the straights, which is not what a strand does.
 */

export interface Point {
  x: number
  y: number
}

export interface StrandGeometry {
  /** A point on the cord. `t` runs 0–1 from the foot, up the right side. */
  at: (t: number) => Point
  /** Bead radius: as large as will fit without two beads touching. */
  beadR: number
  /** The cord itself, as an SVG path. */
  cord: string
  cx: number
  cy: number
  /** Places on the cord: the beads, plus the imam bead's own at the foot. */
  slots: number
  /** The lowest point of the loop, where the imam bead sits. */
  foot: number
}

/**
 * Lays out a strand of `perLap` beads inside a square of `size`, leaving
 * `tassel` of that square free at the bottom for what hangs below the foot.
 */
export function strandGeometry(
  size: number,
  perLap: number,
  tassel: number
): StrandGeometry {
  /*
   * Narrow enough that the loop reads as a strand at a glance and not as an
   * oval — about three to two, tall — and no narrower, because the count
   * sits inside it and has to have room to be read.
   */
  const width = size * 0.54
  const r = width / 2

  /*
   * The loop is sized from the beads rather than the other way round: with a
   * slot for the imam bead there are perLap + 1 of them, and each wants its
   * own share of the cord with a little air on either side.
   */
  const guessR = Math.max(2, Math.min(13, (size * 0.9) / (perLap + 1)))
  const pad = guessR + 2

  const straight = Math.max(0, size - tassel - 2 * pad - width)
  const perimeter = 2 * straight + 2 * Math.PI * r
  const slots = perLap + 1
  const spacing = perimeter / slots

  // Beads must not touch: at most nine tenths of the spacing across.
  const beadR = Math.max(2, Math.min(guessR, spacing * 0.45))

  const cx = size / 2
  const cy = pad + width / 2 + straight / 2
  const top = cy - straight / 2
  const bottom = cy + straight / 2

  const at = (t: number): Point => {
    const cap = (Math.PI * r) / 2
    let s = (((t % 1) + 1) % 1) * perimeter

    // The near quarter of the foot cap, from its lowest point rightwards.
    if (s < cap) {
      const a = Math.PI / 2 - s / r
      return { x: cx + r * Math.cos(a), y: bottom + r * Math.sin(a) }
    }
    s -= cap

    // Up the right-hand side.
    if (s < straight) return { x: cx + r, y: bottom - s }
    s -= straight

    // Over the head.
    if (s < Math.PI * r) {
      const a = s / r
      return { x: cx + r * Math.cos(a), y: top - r * Math.sin(a) }
    }
    s -= Math.PI * r

    // Down the left-hand side.
    if (s < straight) return { x: cx - r, y: top + s }
    s -= straight

    // And the far quarter of the foot cap, back round to the imam bead.
    const a = Math.PI - s / r
    return { x: cx + r * Math.cos(a), y: bottom + r * Math.sin(a) }
  }

  const cord =
    `M ${cx - r} ${top}`
    + ` A ${r} ${r} 0 0 1 ${cx + r} ${top}`
    + ` L ${cx + r} ${bottom}`
    + ` A ${r} ${r} 0 0 1 ${cx - r} ${bottom}`
    + ' Z'

  return { at, beadR, cord, cx, cy, slots, foot: bottom + r }
}
