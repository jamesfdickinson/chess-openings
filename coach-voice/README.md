# Coach voice packs

Open [Jimmy’s preview](jimmy/pack/preview.html) in a browser. Choose a phrase and press **Play phrase**, or choose a silent gesture. The audio controls support pausing and seeking. The preview works directly from disk.

Jimmy’s [phrase catalog](jimmy/catalog.json) covers all 21 openings, including the opening and counter introductions, both sides’ recognition announcements, opening strengths, and all three quiz clues per opening. Each counter has a recorded explanation of the opposing setup and the purpose of the reply. Announcements and tips can play in sequence. The pack also includes the guided reminders, variation-specific follow-ups, and board reactions.

## Build or change a pack

Use Node 22 or later, FFmpeg with the libmp3lame encoder on your PATH, and a Fish Speech server with the character’s reference voice registered. Set `FISH_SPEECH_BASE_URL` to that server’s base URL. On Windows, for example, set `$env:FISH_SPEECH_BASE_URL = 'http://<spark-host>:8080'` in PowerShell. Set `FFMPEG` if the binary lives elsewhere.

From this directory, run

```sh
node build.mjs jimmy/catalog.json jimmy/pack
```

To use another character, copy the catalog and its source artwork, point `artwork.sheet` to the new image relative to the catalog, and set `name` and `voiceId`. Each talking row has three equally sized square cells, ordered closed, partly open, and wide open. The zero-based row numbers in `poses` select expressions. Optional gesture rows use a sequence of column numbers and a `step` in seconds.

Give each phrase a stable ID, caption (`text`), and speaking pose. Use `spoken` when the synthesizer needs a pronunciation hint, such as “eff seven” for “f7”. Change the phrase’s optional integer `seed` for a fresh take. The builder reuses finished MP3s on retry, including after an interrupted batch. Changing the synthesis text, voice or seed creates a new filename. The manifest lists the audio for the current catalog.

Each clip has one mouth timeline shared by all speaking expressions. An emotion selects the sprite row while the current audio time selects the column. Change **Speaking expression** during playback in the preview to try this. Hosts can call `player.setEmotion('concerned')` or map board states to speaking expressions in the profile’s `emotions` field.

## Use a pack in another app

For game-style playback with fallbacks, import `connectCoach` from `connect.mjs` and pass the character’s profile. Copy `connect.mjs`, `player.mjs`, and the profile’s runtime media to the host. Profile paths resolve from the document’s base URL or the base URL passed as the second argument.

```js
const coach = connectCoach(profile);
coach.mount(portraitSlot, 'idle');
await coach.say('Good eye.');
```

Mount again after a host rerender to keep the current performance on screen. Pass a face such as `concern` to play its gesture, or `null` as the slot to detach the portrait. Use `coach.stop()` when leaving a session or muting voice. Speech accepts an optional recording ID and resolves at completion or cancellation. A recording can cover a whole caption or part of it. The player follows the remaining sentences with matching recordings or device speech. Profiles can supply alternate recordings and still portraits for missing media. Chess Openings selects its profile in `src/coach-profile.js`.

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
