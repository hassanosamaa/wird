import React from 'react'
import { Platform, StyleSheet, Text, TextInput, type StyleProp, type TextStyle } from 'react-native'
import { typography } from './tokens'

/**
 * Gives every <Text> and <TextInput> in the app a default Arabic face.
 *
 * The obvious approach — `Text.defaultProps.style` — silently does nothing
 * here. Babel compiles JSX through the automatic runtime, so elements are
 * built by `jsx()` from react/jsx-runtime, and React 19 dropped defaultProps
 * resolution from that path (only the legacy `createElement` still honours
 * them). So the element factories themselves are wrapped instead, and the
 * default style is injected as the element is created.
 *
 * The injected family is placed *first* in the style array, which makes it a
 * default rather than an override: anything a component sets itself, such as
 * the mushaf's Quran face, still wins.
 *
 * Call once, before the first render.
 */

/** Guards against a second call re-wrapping the already-wrapped factories. */
let applied = false

type Factory = (type: unknown, props: Record<string, unknown>, ...rest: unknown[]) => unknown

/** The components that should pick up the UI face. */
function isTextLike(type: unknown): boolean {
  return type === Text || type === TextInput
}

function withDefaultFamily(
  type: unknown,
  props: Record<string, unknown> | null | undefined
): Record<string, unknown> | null | undefined {
  if (!props || !isTextLike(type)) return props
  /*
   * Android's default "highQuality" line breaking measures some Arabic runs
   * a hair narrower than it draws them, and a one-line label then loses its
   * last letters to an ellipsis — "الف." for الفجر. The simple strategy
   * measures what it draws. A component can still ask for another.
   */
  if (Platform.OS === 'android' && type === Text && props.textBreakStrategy == null) {
    props = { ...props, textBreakStrategy: 'simple' }
  }
  const style = (props as { style?: unknown }).style
  const flat = (StyleSheet.flatten(style as StyleProp<TextStyle>) ?? {}) as TextStyle
  /*
   * Bold text gets the real SemiBold face. Asking Android for a bold weight
   * of the Regular file makes it fake one: the line is measured at regular
   * width and drawn wider, so the last word of a label is cut off.
   */
  if (!flat.fontFamily && isBold(flat.fontWeight)) {
    return {
      ...props,
      style: [{ fontFamily: typography.arabicUIBold }, style, { fontWeight: 'normal' }],
    }
  }
  return { ...props, style: [{ fontFamily: typography.arabicUI }, style] }
}

function isBold(weight: TextStyle['fontWeight']): boolean {
  if (weight == null) return false
  if (weight === 'bold') return true
  const n = Number(weight)
  return Number.isFinite(n) && n >= 600
}

function wrap(mod: Record<string, unknown>, key: string): boolean {
  const original = mod[key]
  if (typeof original !== 'function') return false

  const descriptor = Object.getOwnPropertyDescriptor(mod, key)
  if (descriptor && !descriptor.writable && !descriptor.configurable) return false

  const wrapped: Factory = (type, props, ...rest) =>
    (original as Factory)(type, withDefaultFamily(type, props) as Record<string, unknown>, ...rest)

  try {
    Object.defineProperty(mod, key, {
      value: wrapped,
      writable: true,
      configurable: true,
      enumerable: descriptor ? descriptor.enumerable : true,
    })
    return true
  } catch {
    return false
  }
}

export function applyUIFont(): boolean {
  if (applied) return true

  let wrappedAny = false

  // The automatic runtime, which is what app JSX actually compiles to; the dev
  // runtime is a separate module and is the one used in development builds.
  // Metro resolves requires statically, so each one is spelled out in full.
  const runtimes: Record<string, unknown>[] = []
  /* eslint-disable @typescript-eslint/no-require-imports */
  try { runtimes.push(require('react/jsx-runtime')) } catch {}
  try { runtimes.push(require('react/jsx-dev-runtime')) } catch {}
  /* eslint-enable @typescript-eslint/no-require-imports */

  for (const mod of runtimes) {
    for (const key of ['jsx', 'jsxs', 'jsxDEV']) {
      if (wrap(mod, key)) wrappedAny = true
    }
  }

  // Legacy path, still used by some libraries compiled with the classic
  // transform. Patched through the React namespace object.
  if (wrap(React as unknown as Record<string, unknown>, 'createElement')) {
    wrappedAny = true
  }

  applied = wrappedAny
  return wrappedAny
}
