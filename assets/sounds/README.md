# Notification sounds

Everything here is **generated**. Do not edit the `.mp3` files by hand — they
are rebuilt from the original recordings in `sound-sources/` by:

```
npm run build:sounds
```

## What the conversion is for

The recordings arrive with Arabic names and at full studio weight. Each one is
decoded, folded to mono, resampled to at most 22.05kHz, levelled to the same
average loudness as the others, and written back as a 48kbps mp3 under a name
Android will accept — `[a-z][a-z0-9_]*`, since the file becomes a resource in
`res/raw` and Arabic filenames cannot be.

**They are not cut.** An adhan that stops halfway is not an adhan. Android
plays a notification sound to its end, so the whole call goes out.

**iOS will not.** Apple caps a notification sound at thirty seconds and
ignores anything longer, falling back to the system's own. It also wants
AIFF, WAV or CAF rather than mp3. Both are accepted trades for hearing the
adhan out on the platform this ships to; an iOS release would want a second,
shorter set in CAF beside these.

Mono at 22kHz because this is a voice coming out of a phone's notification
speaker; stereo at 44kHz would be four times the bytes for a difference that
cannot be heard there.

## One file, two jobs

The same mp3 is both the sound the system plays and the one the settings
screen plays when a muezzin is auditioned. The copy handed to the system is
not ours to reach — it goes into `res/raw` at build time, where there is no
dependable path back to it, and inside Expo Go it is not there at all — so
the file is also bundled through the packager and listed in `SOUND_PREVIEW`
in `src/sounds.ts`.

## Adding or replacing one

1. Put the mp3 under `sound-sources/`.
2. Add it to `SOUNDS` in `scripts/build-notification-sounds.mjs`, giving it an
   `out` name that matches `[a-z][a-z0-9_]*` and is not a Java keyword.
3. `npm run build:sounds`.
4. Add the same id to `REMINDER_SOUNDS` in `src/sounds.ts`, under the reminder
   it belongs to, and to `SOUND_PREVIEW` in the same file.
5. Add `./assets/sounds/<id>.mp3` to the `sounds` array of the
   `expo-notifications` plugin in `app.json`.

All four lists have to agree. A name in `REMINDER_SOUNDS` that is missing from
`app.json` is offered in the settings and then arrives silent; one missing from
`SOUND_PREVIEW` cannot be heard before it is chosen.

## Two things that need a fresh build

**The sounds are compiled into the app.** They are copied into
`android/app/src/main/res/raw` at prebuild time, so a new or changed sound does
not arrive over the air — it needs a new native build.

**Android fixes a channel's sound when the channel is first created**, and the
app is not allowed to change it afterwards; that setting belongs to the person,
not to us. `src/reminders.ts` works around this by giving every recording its
own channel, and by carrying a generation in the id (`adhan-adhan_hussary-full`)
so that replacing the audio behind a name asks for a new channel rather than
trying to alter one that is already made up. Bump `SOUND_GENERATION` whenever
the audio behind an existing name changes; the channels from earlier
generations are deleted on the next sync.
