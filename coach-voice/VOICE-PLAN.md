# Plan: more flexible Jimmy voice coverage

## Hard rule

The app is a static JS site on GitHub Pages. **Never generate speech while the app runs.** No calls to the Spark or Fish Speech from the browser, and no in-browser TTS models. All of Jimmy's audio is made ahead of time on the Spark (Fish Speech, voice `jimmy-long-reference-v2`) and served as static files. If any text has no matching clip, the browser's built-in voice (`speakFallback()` in `connect.mjs`) speaks it, exactly as it does today.

## How it should work

The engine stays **text-based**. The app only ever calls `coach.say(text)`; the optional recording ID is just a hint. The engine normalizes the text, covers as much of it as it can with recorded clips whose caption text matches, plays them in order, and lets the built-in voice speak any gaps. A whole-line match, a few pieces, or nothing at all all work. Nothing in the app has to know which lines are recorded.

## Current state (as of 2026-12-02)

- `jimmy/catalog.json`: 372 phrases with `id`, `group`, `pose`, `text`, optional `spoken` (a pronunciation hint) and `seed` (default 42).
- `build.mjs`: synthesizes each phrase on the Spark, encodes it as 64 kbps mono MP3 at 24 kHz, and caches it by hash of `['fish-mp3-v1', voiceId, spoken, seed]`, so a rerun only builds new or changed lines. It writes `jimmy/pack/pack.json`. The `audio/` folder is about 18 MB.
- `connect.mjs` `say(text, id)`: uses the clip named by `id` if its text matches. Otherwise `phraseSequence()` splits the text into sentences and matches the longest run of **whole sentences** through `byText`, which holds one clip per normalized text. Anything left goes to `speakFallback()`. Pieces smaller than a sentence never match today.
- Captions are mostly assembled from opening data at runtime: `src/play.js` (for example `'Let’s play the ' + lesson.name + '.'`), `src/free-play.js` (`openingAnnouncement`, `lessonCaption`, random `compliments` and `lines` arrays), and `src/main.js` `speak()`. Scanning the source for literal strings won't find them.
- `vite.config.js` precaches every clip in `pack.json` for offline use.

## Work, in order

### 1. One command to rebuild everything
Goal: one command finds what's missing, voices it on the Spark, and rebuilds the pack.

- Add `coach-voice/coverage.mjs`. It produces every caption the app can say by importing the same caption builders and repertoire data as the app. That covers every opening/counter intro, announcement, strength, plan, reminder, and every entry in the random-line arrays. It runs each caption through the **same matcher the runtime uses** (step 2), so a line counts as covered if pieces cover it, and it reports the parts that would fall back to the built-in voice.
- `--add-missing`: append each uncovered part to `catalog.json` with a stable generated ID (a group slug plus a short hash), a default pose, and `group: "Auto"`. Never edit or remove existing rows.
- Add an npm script, for example `npm run voice:build`, that runs `coverage.mjs --add-missing` and then `node build.mjs jimmy/catalog.json jimmy/pack`. It needs `FISH_SPEECH_BASE_URL` set to the Spark and FFmpeg on the PATH. If the Spark can't be reached, it fails clearly and leaves the existing pack untouched.
- Add `npm run voice:check`, which runs coverage only and makes no changes. Add a test, beside `tests/*.test.js`, that warns when coverage is below 100%.
- Add a dev-only log in `connect.mjs` of every text part that reaches `speakFallback()`: an in-memory set exposed as `window.__missingVoice`, with a `console.info` the first time each one appears. It must not run in production builds. This catches anything the coverage script misses.
- Whatever isn't built yet keeps working through the built-in voice. The rebuild only improves things; nothing depends on it.

### 2. Match pieces of a line, not just whole sentences (`connect.mjs`)
Goal: a caption is played from recorded pieces whenever its text matches them, even partway through a sentence.

- Replace `phraseSequence()` with a token matcher:
  - Normalize as today (lowercase, curly quote to `'`, collapse spaces). Split into word tokens and keep punctuation as boundary marks, but don't require it to match.
  - Build a token trie from every clip's normalized `text` (not `spoken`).
  - At each position, take the **longest** clip that matches the following tokens. Leftover tokens are joined into one gap that the built-in voice speaks.
  - Output stays the same shape: `[{ clip?, text }]`, played in order.
- Guard against choppy audio:
  - A clip only matches if it starts and ends on a word boundary.
  - Accept a match of fewer than 2 words only when the clip covers a whole sentence or clause (bounded by `. ! ? , ; :` or a dash). This keeps a stray "the" from becoming its own clip.
  - Prefer matches that end on punctuation when two candidates are the same length.
- Keep the ID shortcut: if `id` names a clip whose text matches the whole caption, play it directly.
- Seed the catalog with reusable pieces the app builds lines from, such as `Let's play the`, `You're facing the`, `Choose your reply.`, `Let's counter the`, and each opening name on its own (`Caro-Kann.`, `London System.`, …). Template captions then come out entirely in Jimmy's voice.
- Unit-test the matcher: a whole-line match, a two-piece match, a piece then a gap, a gap then a piece, no match at all, curly vs. straight quotes, and the short-match rule.

### 3. Several versions of common lines
Goal: lines like "Good eye." and "Block, move, or take?" don't sound canned.

- Catalog: give a phrase an optional integer `takes` (default 1). The builder creates `takes` clips using seeds `seed, seed+1, …`, with IDs `<id>`, `<id>~2`, `<id>~3`, all sharing the same `text`.
- `pack.json`: keep each version as its own clip entry, so `cues`, `duration` and `pose` stay per clip.
- `connect.mjs`: each trie or `byText` entry holds an array of clips. Pick one at random, and don't repeat the last one when there are two or more. Do the same when resolving by `id`.
- Start with the "At the board" group and the compliment/encouragement lines, about 3 versions each.

### 3b. Remove audio no line uses
- At the end of a successful `build.mjs` run, delete any file in `pack/audio/` that the catalog doesn't produce. That includes old takes left behind when a line's text, `spoken`, seed or `takes` changed. Only delete after `pack.json` is written, and log what was removed.
- 36 such files (1.0 MB) were deleted by hand on 2026-12-02.

### 4. (Optional, later) Generate every combination of a template
- For a template with a limited set of fill-ins, generate every combination as complete phrases rather than relying on word pieces. For example, a move callout is roughly 6 pieces × 64 squares × capture or not, about 770 clips.
- Do it as a generator script that writes catalog rows. Only worth doing once the app actually speaks moves.

### 5. (Optional) Smaller audio
- Switch the encoder from MP3 at 64 kbps to Opus in `.webm` or `.ogg` at about 24 kbps mono, which is roughly 3–4× smaller. Bump the cache key prefix (for example `fish-opus-v1`).
- Check Safari/iOS playback first. If it's unreliable there, keep MP3.

## Done when

- `npm run voice:build` rebuilds everything in one command, and `npm run voice:check` reports 0 missing parts for every caption the app can produce.
- A caption made of recorded pieces plays entirely in Jimmy's voice. A caption with partial matches plays the matched pieces as Jimmy and the gaps in the built-in voice. A caption with no matches still plays fully in the built-in voice.
- Lines with `takes` play a randomly chosen version without repeating the previous one twice in a row.
- No network or TTS calls happen at runtime other than fetching static files. The app still works offline after the first load.
- `coach-voice/README.md` documents the two npm scripts, piece matching, `takes` and `--add-missing`.
