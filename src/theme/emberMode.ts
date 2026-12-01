/**
 * Whether the game-style pages (the beads, the quiz) are drawn dark or light.
 *
 * They follow the app's own chosen look. The root ThemeProvider writes it on
 * every render, before any page under it renders, so a page reading the
 * Ember palette always sees the current one. Kept in a file of its own so the
 * provider and the Ember components need not import each other.
 */
let dark = true

export function setEmberDark(next: boolean): void {
  dark = next
}

export function emberIsDark(): boolean {
  return dark
}
