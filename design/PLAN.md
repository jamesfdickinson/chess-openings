# Simplification plan

Agreed 2026-12-02. Prototype: [prototype.html](prototype.html), served by Vite at `/design/prototype.html`.

**Goal:** learn openings and drill them until they stick. The flow should be simple and linear, show progress all the time, and never bore the player. You dig into anything else from the menu. The app is designed for phones first, then desktop.

## Principles

- At most 2 buttons per panel, with labels of 1–2 words. Jimmy's lines stay around 12 words.
- One flat menu, with no sections and no submenus.
- The start is relaxed: the board, and a single suggestion from Jimmy that you can ignore by making a move.

## Flow

- **App opens on the board.** Jimmy makes one suggestion, the next step from your progress, with one button that names it and shows its progress: **Start Italian ◐○○**. Never "0 / 85". The board is turned to the right color for the suggestion. If you make a move instead, a free game starts.
- **First visit:** "I'm Jimmy. Want to learn the Italian? Or just make a move and play."
- **Rotation:** start with 1 opening in progress. A second joins after your first line from memory, and that's the limit. Jimmy never suggests the same opening twice in a row; he picks the one played longest ago. **↻** shows the other opening in progress. When an opening is finished, its counter starts, then the next opening on the path. About 1 suggestion in 4 is a **quick check**: one run from memory of a finished opening not played for 7 days. After every 3 finished openings, he suggests a **Quiz** round.
- **Path order:** easy openings first, alternating White and Black: Italian, Fried Liver, Caro-Kann, London… Each counter follows its opening.
- **Inside an opening:** Jimmy introduces it in one line (when to use it, how many lines), with **Start** / **Read**. Learn line 1 with Jimmy, then play it once **From memory**, and so on for each line. It finishes with a mixed run where Milo picks the line.
- **Strict lessons, in both Learn and from memory:** a move off the line is taken back with "Not the line. Try again." Accepted move orders still count. After 2 misses, or if you tap **Show me**, Jimmy shows the move, and that run doesn't count as from memory. Milo stays on the line. "Outside the lesson" and "Opponent diverted" results go away.
- **Learn ends with a quick question** ("Tap the pawn your bishop attacks"), as it does today.
- **Line complete:** the board stays on screen. The card shows ✓, the line name, the opening's dots, and Jimmy's one-line plan for what comes next. One button: **From memory** (after learning) or **Next**. No Play on button: Milo replies after a pause, and your next move keeps playing.
- **Traps (bonus):** a few trap lines per opening, on the opening's page, offered once after finishing that opening, and flagged by Jimmy in free games. They don't count toward the gold ★.
- **Game end** (free game, or after playing on from a finished line): the board stays on screen. The result goes in Jimmy's panel, with the openings each side played (each one tappable) and **Next** / **New game**. "No opening identified" goes away.
- **Free game:** names the openings both sides play.
- **No confirmation dialogs.** Progress saves as you go, and leaving just leaves. The only dialog left is pawn promotion.

## Progress

- Each line has 3 states: ○ new, ◐ learned with Jimmy, ● done from memory in a later session.
- On the game page progress shows at three moments only: move dots in the header during a line, the ✓ card when a line is finished, and the near-goal bar under Jimmy's suggestion.
- An opening's row turns gold ★ when it and its counter are both done from memory, and Jimmy says something. There are no other unlockables.

## Screens

- **Menu:** Continue · Openings · Quiz · Free game · Settings.
- **Openings:** one list, with each counter on its own row directly under its opening ("↳ vs it: Two Knights Defense"). Each row shows its dots, and the total ("9 of 85 lines") appears at the top. All / White / Black filter. Tap a row to open that opening's page.
- **One opening:** when to use it, your lines and the counter's lines (each with dots and a single **Play** button), the move tree, and **Print**. This replaces the study-sheet popup and the Opening flow page.
- **Game page:** a one-line header ("Italian Game · Line 1 of 3 ●●○○○"). The status row shows whose move it is and the recent moves. Undo and Flip appear only in free games, and points only after a capture. Jimmy shows one message and at most one or two buttons.
- **Quiz** (was Quick recognition): answer choices are look-alikes that share the first moves.
- **Settings:** Opponent skill, Show Jimmy, Coach voice. About (version, install, credits) at the bottom.
- **Install and updates:** Install sits in the header by mute, only when the browser offers it. Online opens the newest page; offline uses the stored release. Updates fetch only changed files.

## Removed

The Learn/Play × Openings/Counters menu, the 5 mastery stars, the random pool and enable toggles, the hidden mystery counter mode, the peek warning, the "End this drill?" dialogs, the Progress page, the separate Opening flow page, and Free play's start-of-game Learn buttons.

## Bugs

- The "What next?" note goes out of date (it says to prepare d4 after d4 has been played).
- Milo's header says "Free play" during a lesson.
- Placeholder counter names: "London System-Counter", "Colle–Zukertort System-Counter", "Scandinavian Defense-Counter".
- When a game ends, the board disappears behind a results page.

## Jimmy's voice

From [coach-voice/VOICE-PLAN.md](../coach-voice/VOICE-PLAN.md). Jimmy's speech is never generated while the app runs. Clips are made ahead of time on the Spark, and the browser's built-in voice covers any gaps.

1. **One rebuild command:** `coverage.mjs` builds every caption the app can say and reports the parts with no clip. `--add-missing` adds catalog rows. `npm run voice:build` runs that and then rebuilds the pack, and `npm run voice:check` only reports. In development, `window.__missingVoice` logs every fallback.
2. **Piece matching:** a token-trie matcher plays recorded pieces from partway through a sentence, with a short-match guard. The catalog gets reusable pieces ("Let's play the", opening names).
3. **Several takes:** a `takes` field gives several versions of common lines, played at random without repeating the last one.
4. (Optional, later) Generate every combination of a template.
5. (Optional) Smaller Opus audio.

Because the new flow changes what Jimmy says, run `npm run voice:check` after the UI work to list the new lines to voice.

## Build phases

1. Clean up: bugs, the flat menu, Settings, and removing the dialogs and old features.
2. Path: path order, rotation, Jimmy's suggestion, the Openings page, the board-first start.
3. Lessons: strict mode, Show me, the line card, the game page, game end.
4. Extras: the page per opening, look-alike Quiz choices, quick checks, gold rows.
