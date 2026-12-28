/** Where a text is kept, never the text itself: see scripts/build-journey.mjs for the kinds. */
export type Ref = `${'q' | 'r' | 'n' | 'u' | 's' | 'c'}:${string}`
/** A page of the app. */
export type Href = `/${string}`
