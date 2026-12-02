# Chess Openings — requirements for review

**Draft for approval before implementation.** Study an opening on paper, learn how to play against each common reply, then recognize the opening from the other side and find a counter without hints.

## Opening library

The proposed starter set gives the player four openings as White and two defenses as Black. In **Play the opening**, the player takes the color listed. In **Play the counter**, the computer takes that color and the player learns the response. Each counter is one practical repertoire choice. The difficulty describes learning the proposed lesson and its branches. Computer playing strength is a separate setting.

### Six openings enabled on first use

| Opening | Play as | Lesson difficulty | Strength or idea | Counter to learn from the other side |
| --- | --- | --- | --- | --- |
| Italian Game | White | Beginner | Develop the bishop to c4, aiming at f7, and prepare to castle. | **Two Knights Defense.** After 1.e4 e5 2.Nf3 Nc6 3.Bc4, play 3...Nf6 to attack e4. |
| London System | White | Beginner | Develop the dark-squared bishop before e3 supports the d4 pawn. | **Early ...c5.** After 1.d4 d5 2.Bf4 Nf6 3.e3, play 3...c5 to challenge d4 before White completes the setup. |
| Caro-Kann Defense | Black | Beginner | Meet e4 with ...c6 and support the central break ...d5. | **Advance Variation.** After 1.e4 c6 2.d4 d5, play 3.e5 to gain space, then support the pawn chain. |
| Sicilian Defense | Black | Intermediate | Use the c-pawn to contest d4 and create an unbalanced position. | **Alapin Variation.** After 1.e4 c5, play 2.c3 to prepare d4. Learn how that plan changes after ...Nf6 or ...d5. |
| Fried Liver Attack | White | Intermediate | Recognize when a knight sacrifice on f7 draws the black king into the open. After 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5 d5 5.exd5 Nxd5, play 6.Nxf7. | **Avoid the sacrifice with 5...Na5.** Attack the bishop on c4. The White lesson also teaches how to respond when Black chooses this defense. |
| Colle–Zukertort System | White | Beginner | Build around d4, Nf3, e3 and Bd3, then use b3 and Bb2 to put the second bishop on the long diagonal. | **Challenge d4 with ...c5.** Support the central fight with ...Nc6. For example, 1.d4 d5 2.Nf3 Nf6 3.e3 e6 4.Bd3 c5 5.b3 Nc6. |

The Fried Liver is a specific line of the Italian Game and has its own practice record.

### Fourteen more lessons available to enable individually

Each optional lesson can be practiced from either side.

| Opening | Play as | Lesson difficulty | Strength or idea | Counter to learn from the other side |
| --- | --- | --- | --- | --- |
| Scotch Game | White | Beginner | Open the center early with d4. | **Classical Variation.** After 1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Nxd4, play 4...Bc5 to pressure the knight. |
| Queen's Gambit | White | Intermediate | Offer the c-pawn to draw Black's d-pawn away from the center. | **Queen's Gambit Declined.** Meet 1.d4 d5 2.c4 with 2...e6 to support d5. |
| Ruy López | White | Intermediate | Use Bb5 to pressure the knight supporting e5. | **Morphy Defense.** After 1.e4 e5 2.Nf3 Nc6 3.Bb5, play 3...a6 to question the bishop. |
| English Opening | White | Intermediate | Control d5 from the flank and keep the central pawn structure flexible. | **Symmetrical Variation.** Meet 1.c4 with 1...c5 and develop toward the center. |
| Vienna Game | White | Beginner | Develop the queen's knight early and keep the f-pawn free. | **Falkbeer Variation.** After 1.e4 e5 2.Nc3, play 2...Nf6 to pressure e4. |
| French Defense | Black | Intermediate | Build a supported center with ...e6 and ...d5, then attack White's pawn chain. | **Advance Variation.** After 1.e4 e6 2.d4 d5, play 3.e5 and prepare to support d4 against ...c5. |
| Scandinavian Defense | Black | Beginner | Challenge e4 immediately with ...d5. | **Main-line response.** After 1.e4 d5 2.exd5 Qxd5, play 3.Nc3 to develop while attacking the queen. |
| King's Indian Defense | Black | Advanced | Develop the bishop to g7 and time a pawn break against White's center. | **Classical Variation.** Build the d4–e4 center, develop Nf3 and Be2, and castle. |
| Slav Defense | Black | Intermediate | Support d5 with ...c6 while keeping the c8 bishop free. | **Exchange Variation.** After 1.d4 d5 2.c4 c6, play 3.cxd5 and develop after ...cxd5. |
| Pirc Defense | Black | Advanced | Invite White to occupy the center, then challenge it with pieces and pawn breaks. | **Austrian Attack.** After 1.e4 d6 2.d4 Nf6 3.Nc3 g6, play 4.f4 to build a broad pawn center. |
| King's Gambit | White | Intermediate | Offer the f-pawn to draw Black's e-pawn away from the center and prepare d4. | **King's Gambit Accepted.** After 1.e4 e5 2.f4, take with 2...exf4. Against 3.Nf3, challenge the center with 3...d5. |
| Catalan Opening | White | Advanced | Combine d4 and c4 with a bishop on g2 to put long-term pressure on Black's queenside. | **Open Catalan.** After 1.d4 Nf6 2.c4 e6 3.g3 d5 4.Bg2, play 4...dxc4. Learn when to return the extra pawn to finish development. |
| Petrov's Defense | Black | Intermediate | Meet the attack on e5 by attacking White's e4 pawn with the other knight. | **Classical Attack.** After 1.e4 e5 2.Nf3 Nf6 3.Nxe5 d6 4.Nf3 Nxe4, play 5.d4 to claim space in the center. |
| Dutch Defense | Black | Intermediate | Play ...f5 against d4 to control e4 and prepare kingside play. | **Staunton Gambit.** After 1.d4 f5, play 2.e4. If Black accepts with 2...fxe4, play 3.Nc3 to develop and attack the pawn. |

Settings lists the opening, difficulty, and taught counter beside each random-pool toggle. The Openings screen provides practice and printable study sheets. Enabling an opening immediately adds both roles to practice. Disabling it removes it from the practice pool and preserves its study sheet and history. An empty pool prompts the player to enable an opening. Opening names and positions can be checked against the [Lichess opening dataset](https://github.com/lichess-org/chess-openings).

## What a practice session does

On launch and each new free game, randomly assign the player White or Black with equal probability. Orient the board toward the player and let White move first. Keep the opening hidden until either side reaches a recognizable position. Jimmy names it on that move. Jimmy nods for a sound counter and uses a silent concerned gesture for a tactical threat. The gesture clears when the threat passes. Continue normal play beyond the opening. Free games do not count as guided or independent drills.

| Player choice | Guided | Without help |
| --- | --- | --- |
| **Play the opening** | Show the next idea, a suitable move, and why it fits the computer's actual reply. | Let the player build the opening independently. Explain the result at the end. |
| **Play the counter** | The computer demonstrates the opening. Point out how to recognize it and guide the player through the response. | Let the player find the response. In mixed practice, hide the opening name and identifying lesson text until the review. |

- **Start a drill from the menu.** Learn and Play suggest up to two lessons. Browse all provides search and Random practice. Details shows the difficulty and five mastery stars. Each unassisted completion fills one star for the selected role. In memory practice, the computer prioritizes replies from a learned variation awaiting independent completion. Play counters accepts any legal reply, including when the opening has no taught counter. An unassisted win or draw can also earn the star, once per game.
- **Start a drill from Openings.** Pick any lesson or a random enabled lesson, with guidance or from memory. Settings controls the opponent skill. Orient the board from the player's side.
- **Teach on the board in both roles.** Highlight the moving piece and its destination. When several moves satisfy the step, selecting a piece isolates its options. Show the notation, origin, destination, and a short reason beside the highlights. If the coach is hidden, the reason remains available under **Why this move?**. Unguided practice hides both until the player requests a hint.
- **When playing an opening**, the computer deliberately plays its common replies. Each lesson defines the key decision positions, the common replies to teach at each one, and the continuation the player should learn against each reply. Use an opening reference or game database to select those replies during lesson design and bundle the lines for offline use. The number of branches follows the position. All designated branches are required for full coverage.
- **When practicing a counter**, the computer plays the opening. At a decision point with several common, sound continuations for the opening side, vary which one it plays across sessions. Teach the player how to counter each one. When only one continuation fits, the computer can repeat it. If a check, capture, or player deviation changes the available choices, respond to the actual position and resume the opening plan when it still fits.
- **Choose what to practice.** In either role, the player can drill one named branch on repeat or let the app rotate through the branches. In rotation, offer every untried branch before repeating one when the player's moves allow it. Then favor branches still needing independent completion while continuing to mix in the others. Track rotation separately for playing and countering each opening. Computer strength controls the difficulty of play outside the lesson lines. All skill levels can encounter every required branch.
- **Recognize before revealing.** Mixed counter practice chooses an enabled opening privately. Where several openings still share the same position, keep the identity hidden and accept compatible moves. At review, show the distinguishing move or position. If play diverges before one arises, record that fact.
- **Complete the line and play on.** Each role has a target position or observable board goals. On success, save credit once, keep the board active, and let the computer continue at the selected skill. Jimmy briefly acknowledges the setup and can point out a benefit on the board. A Summary button in his panel opens the lesson review. If the objective becomes unreachable or the game ends before completion, show the result.

- **Variation selection.** Each opening or counter card starts a session. Its **Details** button opens the study sheet with named variations and their completion status. Guided lessons introduce the variation when the position identifies it. Players can also choose a specific line from Details to practice its replies.

## Quick Recognition

**Goal.** Recognize seven different openings as quickly and accurately as possible while both sides are still playing. Quick Recognition works offline on phone and desktop.

- **Choose seven distinct targets.** Sample enabled openings without replacement. If fewer than seven are enabled, fill the remaining slots from the other library openings for this run only. Show that rule before starting while keeping the targets a surprise. For example, a first run uses the six starters plus one optional opening. Shuffle their order and preserve the player's library settings.
- **Hold the opening on screen.** Allow 0.7 seconds between moves until the defining position. Show **Your guess** and hold the board with the answer buttons available and the recognition clock running until the player answers.
- **Allow an immediate guess.** Show up to four shuffled opening-name buttons from the first move. The player can tap at any point during playback, even before enough moves have appeared to distinguish the choices. Choose names so the demonstrated opening has one correct answer once established. For example, omit the parent Italian Game from the choices in a Fried Liver round. Jimmy waits for the guess before giving any cue.
- **Pause after the first tap.** Lock the guess and stop the recognition clock. Show the defining position, even for an early guess. Jimmy says whether the answer was right, names the opening, and gives one short recognition clue. Choose randomly from that opening’s clues and avoid its last clue. Hold the position for at least 2.5 seconds so the player can read or hear the feedback before advancing.
- **Time and score the run.** Start each round's clock when its first move and answer buttons are available. Stop it on the first guess. Show the running time and round number. Finish with total recognition time (the sum of the seven round times) and accuracy out of seven. A wrong guess counts its actual elapsed time and earns zero points.
- **Record past attempts on the device.** Save every completed run with its date, total time, score, and all seven round results. Each result shows the actual opening, the player's guess, and the time to answer. Let the player revisit this history after closing the app, offline, and after an update. Show the fastest 7/7 run as the personal best so guessing blindly cannot set a speed record. Recognition results stay separate from opening and counter practice credit.

## Coach Jimmy

- **Middlegame follow-up.** In Free play and after a completed lesson, Jimmy can give one short observation about an opening benefit the player still has. Wait for a quiet turn and check the current position before mentioning the player's pawn shield, queenside space, center, or bishop pressure. Play counters keeps its gesture-and-compliment coaching.

- **Guided practice.** Jimmy names the opening at the start and gives a brief reminder every third learner turn on a taught line. In opening and counter lessons, rotate among relevant ideas across replays, remembering recent reminders on the device. Selecting a piece updates the highlights and written reasons silently. Use Jimmy’s recordings where available and device speech for other authored lines.
- **Unguided practice.** Jimmy usually watches silently. As the player considers a move, he can look worried if the opponent has a real threat or lean forward in anticipation if the player has a strong opportunity. Use the current position from the player's side, whether White or Black. Give each cue once per threat or opportunity and keep the piece, square, and move for the player to find. These general reactions preserve independent credit. A player who wants a completely quiet board can hide Jimmy.
- **Opening recognition.** Once the moves on the board identify the player’s opening, including through a different move order, Jimmy credits them once and explains a strength or a plan. For example, “You played the Colle–Zukertort System. Look for a chance to push e4. Opening the center gives your bishops more room.” In Free play and named counter practice, Jimmy speaks the computer’s opening name once the position establishes it. Wait while several openings fit. In mixed unguided counter practice, save the observation for the review so the player gets to recognize it first.
- **Keep the board moving.** Let a spoken phrase and its caption finish across ordinary moves. A newer opening announcement waits for the current phrase. Player input and computer replies continue on their usual timing. Mute and leaving the session stop playback.
- **Offline use.** Package Jimmy’s phrases, voice clips, mouth timing, and expression artwork together. The game selects a coach profile and caches its runtime assets for offline play. A matching recording drives the mouth across speaking expressions. Missing resources fall back to available recordings, still portraits, and device speech. Keep captions and board highlights available with audio muted or offline.

## How progress is earned

- Track each opening separately for **playing it** and **countering it**. Show independent completions, independent attempts, guided attempts, and the most recent practice date. Show an untried role as *Not practiced*.
- Give each role a progress chart with one labeled row per required branch, visible even before the first attempt. Show the reply or variation, guided and independent attempts, independent completions, and a **Practice this line** action. Credit only the branch actually played once the player reaches its objective. Shared introductory moves earn no branch completion.
- For example, after 1.e4 c6 2.d4 d5, a Caro-Kann lesson can teach Black to meet **3.e5** (Advance), **3.exd5** (Exchange), and **3.Nc3** (knight development). With those three assigned replies, independently completing the Advance twice still shows **1 of 3 branches completed without help**. A guided Exchange attempt appears in its own row. Full independent coverage requires a completion on all three.
- Award independent completion when the player meets the lesson objective without assistance. Accept documented alternatives, equivalent positions reached in a different move order, and lesson-specific piece or pawn setups that satisfy the objective. For example, in a quiet London line, Nf3 and e3 may be played in either order if both paths reach the same position. A generic developing move earns only the goals it actually satisfies.
- An unguided player may reveal a hint and continue. Mark that attempt assisted from that point. A repeat starts a fresh attempt.
- If the opponent prevents the target through sound play, show the goals reached and label the drill *Opponent diverted*. Exclude it from the independent success rate. Distinguish this from a player missing a reachable goal.
- Save progress and enabled openings on the device across reloads, offline use, and app updates. The proposed first release uses browser-local storage. A phone and a desktop each keep their own history.

## Study sheets

Every opening has a standalone sheet available before practice, including when the opening is disabled. Include the identifying position, the strength of the opening, and numbered moves with a plain-language reason for each step from both seats. At each branching position, print the shared moves once, then give each required reply its own labeled continuation and explain how the plan changes. Use the same branch names as the progress chart. Use board diagrams with coordinates, mark the side to move, and include a short notation key so the sheet works beside a physical board.

**Print** produces a readable sheet on Letter or A4 paper, with diagrams legible in grayscale, move numbers kept with their explanations, and app controls omitted. Studying and printing must work offline once the app is ready.

## Platform and local testing

- Keep ChessAndrew's compact header, centered pixel board, and Jimmy panel beneath the board. Use a dark plum and lavender palette with gold accents. Use full pages for the menu, session options, settings, library, and progress. Keep the shell in plain HTML and the reusable theme in a standalone CSS folder with its font. Keep labels short and reserve explanations for teaching and study.

- Use plain JavaScript ES modules, Vite, and open-source chess.js, matching ChessAndrew and the preference for raw JavaScript. The proposed base needs no TypeScript compilation step. Use chess.js for legal moves, move history, and position handling. Run the computer opponent locally in a worker, independently of Jimmy's playback. [ChessAndrew package manifest](../ChessAndrew/package.json)
- Support desktop mouse and phone touch input, including tapping the piece and its destination. Keep the whole board usable in portrait orientation and the current instructions within reach.
- Provide a documented LAN start command that prints the computer's local network URL. A phone on the same Wi-Fi must be able to open that IP address and play a drill. Tailscale is optional. [Vite server host settings](https://vite.dev/config/server-options.html#server-host)
- Verify installation, offline use, and updates with the production build. A phone accessing another computer needs a trusted HTTPS address for service-worker testing. Desktop testing on the same computer can use localhost. [Browser secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts)

## Offline play and reliable updates

- Provide an installable PWA on supported mobile and desktop browsers. Show *Ready offline* only after the app, board assets, opponent, Jimmy's included runtime assets, and all lessons with their branches and study sheets are stored. In airplane mode the player can reopen the app, enable an unused opening, play either role, and save progress.
- Give every release a distinct visible version. Display the running version in Settings and the available version when an update is ready. Check on online launch, when the app returns to the foreground, and via **Check for updates**.
- Download the new release completely before activating it. Apply it automatically at the next safe launch or between drills. During a drill, let the player finish. A failed download leaves the working offline release available for a later retry.
- Keep the service-worker entry point and release metadata revalidatable, version the asset caches, and keep learning history separate from replaceable app files.

## Acceptance checks before release

1. On a fresh install, exactly six openings are enabled. Enable a seventh, practice it in both roles, disable it, then re-enable it and verify its history.
2. Run all four role and guidance combinations. Repeat an opening against different computer replies. In a counter drill, give the computer a threat that requires it to change its planned move.
3. Complete the same lesson by its main line and an accepted move order. Both earn independent credit. Reveal a hint on a third attempt and verify that it counts as assisted.
4. In mixed unguided counter practice, verify that the prompt and board labels do not reveal the answer. Check that the review identifies the distinguishing position when one occurred.
5. Start a drill on a phone over the computer's LAN IP. Separately, install the production build over trusted HTTPS, disconnect, reopen it, play a previously disabled lesson, and print-preview its study sheet.
6. Install version A and record progress. Publish version B at the same address, return to the installed app during a drill, finish, and verify it visibly switches to B with the same settings and progress. Reopen B offline. Repeat with an interrupted download and verify that A remains playable until B is ready.
7. In the three-branch Caro-Kann example, follow the shared moves in three consecutive rotation drills and encounter all three replies. Complete one independently, one with guidance, and leave one unfinished. Verify that the chart shows 1 of 3, identifies the two outstanding lines, and lets the player practice either one directly. Complete both independently and verify 3 of 3.
8. On phone and desktop, check a guided step with one taught move and another with two acceptable moves. Verify both origin–destination pairs, play either accepted move, then repeat unguided and confirm that asking for highlights marks the attempt assisted.
9. Open the enabled Fried Liver and Colle–Zukertort lessons, play each from both seats, and compare their printable branches with their progress rows. Verify that completing the introductory Italian Game moves alone earns no Fried Liver completion.
10. In counter practice against the Caro-Kann, play White's Advance Variation and reach the position after 1.e4 c6 2.d4 d5 3.e5 in two rotation drills. With 3...Bf5 and 3...c5 as the two lesson continuations, verify that the computer plays each once, that guidance follows the actual move, and that each result appears in the corresponding counter-practice row. Then select one of those lines explicitly and verify it can be repeated.
11. Play a guided move while Jimmy is speaking. The computer replies on its normal schedule and the player can move again immediately. Repeat offline and muted. The move explanation and highlights still match the position.
12. In unguided practice, reach a threat as White and a tactical opportunity as Black. Check Jimmy's silent concern and anticipation, the absence of a move suggestion, and independent scoring. Reach a known opening by transposition and verify he identifies it once. In mixed unguided counter practice, verify he waits until review to name it.
13. Start Quick Recognition offline with six starters enabled. Verify seven distinct targets, including one optional opening for this run only. Guess early in one round and wait at the defining position in another. Verify the board stays still at the end of the opening, each guess is counted once, and the answer remains visible with the timer stopped before the next round or final results.
14. Complete one 7/7 run and a faster 5/7 run. Reopen the app offline and verify both dated attempts appear with their total times, scores, guesses, and per-opening times. The totals match the seven round times, and only the 7/7 run qualifies as the personal best.
