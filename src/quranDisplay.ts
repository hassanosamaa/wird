/**
 * The round marks of the Uthmani rasm, dropped for display only.
 *
 *   U+06DE  rub el hizb       — a navigation ornament, not part of the words
 *   U+06DF  small high rounded zero — marks a letter written but not voiced
 *   U+06E0  small high rectangular zero — same, for a letter voiced when paused
 *   U+06EC  rounded high stop with filled centre — a recitation stop
 *
 * They read as heavy dark circles on screen. The stored text keeps them, so
 * sharing, search and the audio timing still see the full rasm; only what is
 * painted is thinned.
 */
const ROUND_MARKS = /[۞۟۠۬]/gu

export function forDisplay(text: string): string {
  return text.replace(ROUND_MARKS, '')
}
