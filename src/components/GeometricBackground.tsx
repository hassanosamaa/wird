import React, { memo } from 'react'
import { StyleSheet } from 'react-native'
import Svg, { Defs, Pattern, Rect, G, Path, Circle } from 'react-native-svg'

/**
 * The rotated squares are turned with an SVG transform string rather than the
 * `rotation` + `origin` pair react-native-svg also accepts.
 *
 * Those two are a shorthand meant for native: on web the library turns them
 * into a kebab-case `transform-origin` attribute, which React 19 refuses with
 * "Invalid DOM property transform-origin". A transform string carries its own
 * centre of rotation and is read on both platforms, so the shape is unchanged
 * and nothing reaches the DOM that it will not take.
 */

interface GeometricBackgroundProps {
  /** Stroke color — include opacity in the value, e.g. rgba(212,175,55,0.05) */
  color?: string
  /** Pattern tile size in px */
  tileSize?: number
  /** Pattern variant */
  variant?: 'star8' | 'arabesque' | 'grid'
}

/**
 * Repeating Islamic geometric SVG pattern rendered as an absolute-fill layer.
 * Keep opacity between 3–6% so it never competes with content.
 */
export const GeometricBackground = memo(function GeometricBackground({
  color = 'rgba(212,175,55,0.05)',
  tileSize = 72,
  variant = 'star8',
}: GeometricBackgroundProps) {
  const half = tileSize / 2
  const q = tileSize / 4

  const patternContent = (() => {
    switch (variant) {
      case 'arabesque':
        return (
          <G fill="none" stroke={color} strokeWidth={1}>
            {/* Outer 8-point star */}
            <Path
              d={`M${half} ${q} L${half + q * 0.7} ${q + q * 0.7} L${half + q} ${half}
                L${half + q * 0.7} ${half + q * 0.7} L${half} ${half + q}
                L${half - q * 0.7} ${half + q * 0.7} L${half - q} ${half}
                L${half - q * 0.7} ${q + q * 0.7} Z`}
            />
            {/* Inner rotated square */}
            <Rect
              x={half - q * 0.6}
              y={half - q * 0.6}
              width={q * 1.2}
              height={q * 1.2}
              transform={`rotate(45 ${half} ${half})`}
            />
            {/* Corner dots */}
            <Circle cx={0} cy={0} r={2} />
            <Circle cx={tileSize} cy={0} r={2} />
            <Circle cx={0} cy={tileSize} r={2} />
            <Circle cx={tileSize} cy={tileSize} r={2} />
          </G>
        )

      case 'grid':
        return (
          <G fill="none" stroke={color} strokeWidth={0.75}>
            <Path d={`M0 ${half} L${tileSize} ${half}`} />
            <Path d={`M${half} 0 L${half} ${tileSize}`} />
            <Circle cx={half} cy={half} r={4} />
            <Rect
              x={half - 10}
              y={half - 10}
              width={20}
              height={20}
              transform={`rotate(45 ${half} ${half})`}
            />
          </G>
        )

      case 'star8':
      default:
        // Classic 8-point star (khātam sulaymān)
        return (
          <G fill="none" stroke={color} strokeWidth={1}>
            {/* Outer octagon points */}
            <Path
              d={`M${half} ${q * 0.4}
                L${half + q * 0.85} ${q * 0.85}
                L${half + q * 1.6} ${half}
                L${half + q * 0.85} ${half + q * 0.85}
                L${half} ${half + q * 1.6}
                L${half - q * 0.85} ${half + q * 0.85}
                L${half - q * 1.6} ${half}
                L${half - q * 0.85} ${q * 0.85} Z`}
            />
            {/* Rotated square for the 8-pointed star fill */}
            <Rect
              x={half - q * 0.95}
              y={half - q * 0.95}
              width={q * 1.9}
              height={q * 1.9}
              transform={`rotate(45 ${half} ${half})`}
            />
            {/* Inner circle */}
            <Circle cx={half} cy={half} r={q * 0.3} />
          </G>
        )
    }
  })()

  return (
    <Svg
      width="100%"
      height="100%"
      style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
    >
      <Defs>
        <Pattern
          id={`geo_${variant}`}
          width={tileSize}
          height={tileSize}
          patternUnits="userSpaceOnUse"
        >
          {patternContent}
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#geo_${variant})`} />
    </Svg>
  )
})
