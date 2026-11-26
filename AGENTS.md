# figma-make-app

React + Vite + Tailwind CSS project running inside Figma Make.

## Development Server

A Vite development server is **already running** on `$PORT` (default 8443). You don't need to start it manually.

- Preview URL: The user can access the running app through the preview panel
- Hot reload: Changes to source files are reflected immediately

## Project Structure

This is the canonical project structure. Start with task-relevant files below. Only follow imports or inspect other files when required, when a documented path is missing, or when the repository contradicts this guide.

- `src/main.tsx` - React entrypoint; imports `src/index.css` and mounts `src/App.tsx` into the `#root` element
- `src/App.tsx` - Primary application component and the usual starting point for UI work
- `src/index.css` - Global CSS entrypoint and Tailwind CSS v4 import
- `index.html` - Vite HTML shell containing the `#root` element and loading `src/main.tsx`
- `package.json` - Project dependencies and the Vite build, development, preview, and formatting scripts
- `vite.config.ts` - Vite configuration with React, Tailwind CSS v4, and Figma Make plugins plus the `@` alias for `src`
- `.mise.toml` - Toolchain versions for Node.js and pnpm

## Dependencies

- Runtime: React 19 and React DOM 19
- Styling: Tailwind CSS v4 with the `@tailwindcss/vite` plugin
- Build tooling: Vite 8, TypeScript 5.7, and `@vitejs/plugin-react`
- Formatting: oxfmt

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/vite` plugin configured in `vite.config.ts`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Use Tailwind utility classes directly in JSX and put global CSS or Tailwind v4 theme customization in `src/index.css`. This scaffold does not need a Tailwind config file or PostCSS config.

`src/main.tsx` imports `src/index.css`, so global font wiring belongs in `src/index.css`. Keep CSS `@import` statements first, then add any `@font-face` rules and font-family defaults there.

## Design system — Nova

The app's visual decisions live in **Nova**, a browsable design system built
from this repository:

https://claude.ai/artifact/8qkrfh9yjB8MuAX46gkoSi

It holds the palette across the three themes, the type scale, the spacing and
radius grids, the component guidelines, the three font files and the app's
marks. Read its `project/README.md` before any UI work.

In code the single source of truth is `src/theme/tokens.ts`, which carries the
same values. The rules that matter:

- **Read a token, never a literal.** A hex, a size or a radius written into a
  component is a bug. Get them from `useTokens()`.
- **One gold fill per screen.** `colors.primary` is the only accent; spend it
  on the active tab, the primary button or the bookmark — not all three.
- **`borderControl` for anything you can operate**; `border` and
  `borderStrong` are dividers and do not clear 3:1.
- **`start` and `end`, never `left` and `right`.** The app forces RTL and
  swaps every `left` silently. See Nova's `direction.md`.
- **Arabic-Indic numerals** everywhere a number is shown to the reader.
- **The mushaf has its own surface and face** — `quranPaper`, `quranText` and
  the Hafs font, with the reader free to set 18px–40px.

Nova is flat: surfaces are opaque and stepped, `glassBlurIntensity` is 0, and
only a bottom sheet and the player bar cast a shadow. The `Glass*` components
keep their names but no longer blur.
