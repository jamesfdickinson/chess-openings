# Coach voice packs

Open [Jimmy’s preview](jimmy/pack/preview.html) in a browser. Choose a phrase and press **Play phrase**, or choose a silent gesture. The audio controls support pausing and seeking. The preview works directly from disk.

Jimmy’s [phrase catalog](jimmy/catalog.json) covers all 21 openings, including the opening and counter introductions, both sides’ recognition announcements, opening strengths, and all three quiz clues per opening. Each counter has a recorded explanation of the opposing setup and the purpose of the reply. Announcements and tips can play in sequence. The pack also includes the guided reminders, variation-specific follow-ups, and board reactions.

## Build or change a pack

Use Node 22 or later, FFmpeg with the libmp3lame encoder on your PATH, and a Fish Speech server with the character’s reference voice registered. Put that server’s base URL in a `.env` file in the repo root as `FISH_SPEECH_BASE_URL=http://<spark-host>:8080` (copy `.env.example`). `npm run voice:build` loads it, and `.env` is not committed. A `FISH_SPEECH_BASE_URL` already set in the shell takes precedence. Set `FFMPEG` if the binary lives elsewhere.

From this directory, run

```sh
node build.mjs jimmy/catalog.json jimmy/pack
```

To use another character, copy the catalog and its source artwork, point `artwork.sheet` to the new image relative to the catalog, and set `name` and `voiceId`. Each talking row has three equally sized square cells, ordered closed, partly open, and wide open. The zero-based row numbers in `poses` select expressions. Optional gesture rows use a sequence of column numbers and a `step` in seconds.

Give each phrase a stable ID, caption (`text`), and speaking pose. Use `spoken` when the synthesizer needs a pronunciation hint, such as “eff seven” for “f7”. Change the phrase’s optional integer `seed` for a fresh take. The builder reuses finished MP3s on retry, including after an interrupted batch. Changing the synthesis text, voice or seed creates a new filename. The manifest lists the audio for the current catalog.

Each clip has one mouth timeline shared by all speaking expressions. An emotion selects the sprite row while the current audio time selects the column. Change **Speaking expression** during playback in the preview to try this. Hosts can call `player.setEmotion('concerned')` or map board states to speaking expressions in the profile’s `emotions` field.

Give a phrase an optional integer `takes` (default 1, at most 9) to record several versions of it. The builder makes take 1 with the phrase’s own ID and seed, then `<id>~2`, `<id>~3`, … with seeds `seed + 1`, `seed + 2`, …, all sharing the same `text`. Each take is its own clip in `pack.json` with its own audio, `duration`, `cues` and `pose`. The runtime picks a take at random and never repeats the previous take of that line when there are two or more, also when the line is requested by ID. The “At the board” lines (compliments, encouragement and board reactions) use three takes.

If any clip still needs voicing, the builder first checks FFmpeg, `FISH_SPEECH_BASE_URL` and that the server answers. If one of them is missing or unreachable it stops with a clear message and changes nothing in the output directory. If generation fails partway, the clips finished so far stay cached and `pack.json` is not rewritten. When every clip is already voiced, the builder only rebuilds the manifest and does not need the server.

## One-command rebuild and coverage

The app never generates speech while it runs. All of Jimmy’s audio is made ahead of time by the build below and served as static files; any text without a recording is spoken by the browser’s built-in voice.

Add these scripts to the app’s `package.json`:

```json
"voice:check": "node coach-voice/coverage.mjs",
"voice:build": "node coach-voice/coverage.mjs --add-missing && node --env-file-if-exists=.env coach-voice/build.mjs coach-voice/jimmy/catalog.json coach-voice/jimmy/pack"
```

Both run from the repository root; `build.mjs` resolves the catalog, artwork and output paths from its arguments, so the working directory does not matter otherwise.

- `npm run voice:check` lists what is missing and changes nothing. It builds every caption the app can say with `captions.mjs` (opening and counter introductions, announcements, strengths, plans, reminders, quiz feedback, board reactions and every entry of the random-line arrays) and runs each one through the same matcher the browser uses. Pass `--list` to print every uncovered part, `--strict` to exit with an error when anything is uncovered, and `--catalog`/`--pack` to point at other files.
- `npm run voice:build` appends a catalog row for each uncovered part (`--add-missing`), then voices the new rows on the Spark and rebuilds the pack. It needs `FISH_SPEECH_BASE_URL` and FFmpeg as described above.

`--add-missing` never edits or removes existing rows. New rows get `group: "Auto"`, the resting pose, a stable ID made of `auto-`, the first words of the text and a short hash of the normalized text, and a `spoken` hint for square names (“f7” becomes “eff seven”). Each uncovered part is split at sentence ends and widened to whole clauses, so every new row is one the matcher will use. Review or reword Auto rows before voicing them if you like; give a row a better ID and group by hand at any time before it is built.

Coverage reports two numbers:

- **Catalog** matches captions against the catalog’s `text`. A row that is written but not voiced yet counts as covered, because the next voice build records it. `voice:check` reaching 0 missing parts means the catalog is complete.
- **Pack** matches against the clips that exist in `pack.json`, which is what the browser plays in Jimmy’s voice today. The runtime only ever matches clips that are in the loaded pack, so unbuilt rows keep using the device voice until the build runs. The report also counts catalog clips (including takes) that are not in the pack yet.

Coverage reads `captions.mjs`, which copies the app’s caption templates into one block at the top of the file. Update that block when a spoken caption changes in `src/`. `tests/voice-coverage.test.js` warns, without failing, when catalog coverage is below 100%.

In development builds, `connect.mjs` also records every text part that reaches the device voice in `window.__missingVoice` (a `Set`) and logs it with `console.info` the first time. This catches captions the coverage script doesn’t know about. Production builds strip it.

## Piece matching

A caption doesn’t need a recording of its own. The runtime normalizes the text (lowercase, curly apostrophes to straight, collapsed spaces), splits it into words, and covers it from left to right with the **longest** recorded clip whose words match next. Punctuation marks sentence and clause boundaries but never has to match. Words no clip covers are joined into one gap for the device voice. So a whole-line recording, a few pieces, or nothing at all all work, and the result plays in order.

- Clips match whole words only.
- A clip of one word matches only when it covers a whole sentence or clause in the caption, bounded by `. ! ? , ; :`, a dash or the edge of the text. A stray “the” never becomes its own clip.
- When two clips match the same words, the one whose text ends on punctuation wins, then the one whose punctuation matches the caption’s.

The catalog’s “Pieces” group holds reusable parts the app builds lines from, such as “Let’s play the”, “You’re facing the”, “Choose your reply.” and each opening name on its own, so template captions can play entirely in Jimmy’s voice. The matcher (`phraseSequence`, `phraseSegments`, `createPhraseIndex`, `createTakePicker`) is exported from `connect.mjs` and has no DOM dependencies; see `tests/voice-matcher.test.js`.

## Use a pack in another app

For game-style playback with fallbacks, import `connectCoach` from `connect.mjs` and pass the character’s profile. Copy `connect.mjs`, `player.mjs`, and the profile’s runtime media to the host. Profile paths resolve from the document’s base URL or the base URL passed as the second argument.

```js
const coach = connectCoach(profile);
coach.mount(portraitSlot, 'idle');
await coach.say('Good eye.');
```

Mount again after a host rerender to keep the current performance on screen. Pass a face such as `concern` to play its gesture, or `null` as the slot to detach the portrait. Use `coach.stop()` when leaving a session or muting voice. Speech accepts an optional recording ID and resolves at completion or cancellation. The ID is only a hint: it plays directly when that recording’s text matches the whole caption. Otherwise the caption is matched by text against the recorded pieces (see [Piece matching](#piece-matching)), and any words without a recording are spoken by the device voice. Profiles can supply alternate recordings and still portraits for missing media. Chess Openings selects its profile in `src/coach-profile.js`.

Copy `player.mjs` and the built pack directory. The runtime needs a square portrait element, an audio element, and the URL of the pack. Start voice playback on a user gesture where required by the browser. The player also accepts a host-controlled audio element with native controls.

```js
import { createCoachPlayer } from './player.mjs';

const packURL = new URL('./jimmy/pack/pack.json', import.meta.url);
const response = await fetch(packURL);
if (!response.ok) throw Error('Unable to load coach pack');
const pack = await response.json();
const coach = createCoachPlayer(portraitElement, audioElement, pack, packURL);

playButton.onclick = () => coach.play('their-check-03');
stopButton.onclick = () => coach.stop();
nodButton.onclick = () => coach.gesture('nod');
// Call coach.dispose() when the host removes the player.
```

The manifest’s `audio` and `artwork.sheet` URLs resolve relative to `pack.json`. Each `{at, mouth}` cue holds from `at` seconds until the next cue. The builder measures the final MP3 in 50 ms windows using ChessAndrew’s amplitude thresholds. The player reads the audio element’s playback time, closes the mouth on pause or completion, and respects reduced motion. A static host can serve the finished assets without a speech service.

## Source and verification

Jimmy uses ChessAndrew’s registered Fish Speech voice `jimmy-long-reference-v2`. His portraits come from ChessAndrew’s `jimmy-talking-sheet.png`, `jimmy-silent-gesture-sheet.png`, and `jimmy-silent-head-sheet.png`. The runtime sprite combines those rows into a 240-pixel square per frame. The opening names and clues are a snapshot of the Chess Openings repertoire.

To check browser playback with the workspace’s development dependencies and installed Chrome, run `node test-preview.mjs jimmy/pack/preview.html` from this directory.
