# Chess Openings

A browser-local chess trainer built with plain JavaScript, Vite, and chess.js. The practice list pairs 18 openings with their counters and includes 85 named variations, printable move-by-move study sheets, and Coach Jimmy from ChessAndrew.

## Shared theme

The header and page shell are plain HTML in `index.html`. Copy `public/theme/` into another static app and link `<link rel="stylesheet" href="./theme/andrew.css">`. The folder includes the Andrew pixel font, colors, buttons, menus, panel styles, and responsive board-and-coach layout. Opening-specific screens use `src/style.css`.

Chess Openings uses plum panels, lavender board squares and gold highlights. The shared theme’s color variables are defined at the top of `public/theme/andrew.css`.

## Run locally

Use a current Node.js LTS release supported by Vite 7. From this folder, run:

```sh
npm ci
npm run dev
```

Vite prints the desktop and network addresses. The default development port is 5180. To test on a phone, use the PC's LAN address on the same Wi-Fi. The production preview below uses port 4180. Windows Firewall must permit inbound traffic for the chosen port on your private network.

## Production and PWA testing

```sh
npm run build
npm run preview
```

Open `http://localhost:4180/` on the computer. Once Settings shows **Ready offline**, disconnect and reload. Installation and service workers on another device require a trusted HTTPS address. The plain HTTP LAN address supports ordinary gameplay. Tailscale is optional.

Deploy the contents of `dist/` together to a static HTTPS host. The build works at the domain root or a subdirectory with a trailing slash. For a release, update the version in package.json and its lockfile, then rebuild. Settings shows the semantic version and a fingerprint that changes with app files or assets. An update downloads into its own cache and switches at a break between drills. Settings and practice history are stored separately, per browser and site address.

Configure the host to revalidate `index.html`, `sw.js`, and `release.json`. Hashed files under `assets/` may use long-lived immutable caching. Publish a complete build atomically where the host supports it. `OPENINGS_VERSION` can override the displayed version when building release candidates.

## Practice

The app opens in **Free play** against Milo. Before your first move, Jimmy offers up to two openings for your color. Tap **Learn** beside an opening’s name to start a guided lesson, or make a move to keep playing.

In the menu, **Learn** contains opening and counter lessons with Jimmy’s move-by-move explanations. **Play** contains free play and practice from memory. Each practice list starts with up to two suggestions, giving priority to lessons you’ve already started and can still earn stars on. **Quick mode** contains the **Quick recognition** challenge.

In free play, the top row names Milo’s recognized setup. Tap its name to study what Milo is playing, or **Counter ideas** to look at a possible response. If Milo is playing a named counter, **Your opening plan** opens your side of the study sheet. You can keep playing the position directly. In a lesson, your chosen target carries the **Learning** label until you reach it. Beside the turn indicator, tap the two most recent move numbers for the complete history. **Undo** takes back your move and the computer’s reply.

Each side shows the pieces it has captured and its material balance. A pawn counts for 1 point, a knight or bishop for 3, a rook for 5 and a queen for 9. A positive score means that side is ahead, and 0 means material is even.

- Each new free game gives you an equal chance of playing White or Black. White moves first. The computer prefers an enabled opening for its side and draws from the library if none are enabled for that color. Jimmy names a known opening as soon as either side establishes it, including by transposition. He can name a more specific opening as it develops, nod for a book move, or silently look worried about a tactical threat. Free play continues beyond the opening and keeps its results separate from lesson progress.

- Each suggested card shows its difficulty and a small board with a completed example from your side. **Browse all** groups the cards under **Easy**, **Intermediate**, and **Advanced** headings. Tap a card to start or **Details** for its study sheet and mastery stars. **Random** draws from the pool in Settings.
- Choose **Queen’s Gambit Declined** to practice Black’s defense after **1. d4 d5 2. c4 e6**. Its opening lesson covers White’s bishop pin and central exchange. The Queen’s Gambit counter lesson also teaches the defense.
- As a guided game develops, Jimmy names the variation beside the explanation for your next move. The study sheet pairs each variation with a memory cue, such as **Mirror bishops** for the London line with **…Bf5**.
- Each unassisted completion fills one of five stars, tracked separately for opening and counter play. Viewing setup steps during an independent attempt marks it assisted. When practicing a counter from memory, the computer plays the opening and you choose your own replies. Jimmy explains a taught counter after you play it. An unassisted counter line completion, win, or draw earns one star per game.
- Guided lessons rotate through the lines. In memory practice Milo prefers a recently learned variation that you still have to finish independently. He plays its replies while the position allows, and you choose your own moves. To select a particular line yourself, open **Details** and choose **Learn this variation** or **Play this variation**.
- Open **Progress** directly from the menu for practice records and recognition history. The **Board** button in the header returns to the current game.
- Open **Opening flow** from the main menu or a study sheet to explore an opening’s counters. Each branch shows the position and move at its fork. The page opens on the current game’s detected setups and highlights both sides when they match. Viewing the flow during an independent setup attempt counts as a peek.
- Practice either side, choose guided or independent play, and rotate common branches or choose a specific line. Select a piece, then its destination. Chess.js handles move legality. The local opponent worker plays positions outside the curriculum at the selected strength.
- Progress records the branch and assistance as soon as the line is complete. Accepted move orders and position-based lesson goals share credit. A guided opening ends with a skippable question about the position. Choose **Try without help** to repeat an assisted line or **Back to list** after an independent finish to see your stars.
- Free play offers practice with an opening from the game. Recognition results offer a missed opening or another timed run after a perfect score.
- Quick Recognition plays seven distinct openings, holding each defining position until you guess. Jimmy names the opening and points out one move or feature to remember. The board pauses while you read or listen, with the score clock stopped. If fewer than seven are enabled, the remaining openings are drawn for that run only. Progress includes dated runs, answers, per-round times, and the fastest perfect run.
- In guided counter practice, Jimmy points out the opponent’s setup and explains why the reply works when it is time to choose it. In opening lessons, he explains the strength when you play the move that creates it. Longer guided lines include follow-up reminders. Selecting a piece quietly narrows the highlights and written explanations to its moves.

The game and offline build select the same coach in [src/coach-profile.js](src/coach-profile.js). The profile points to the phrase pack, silent gestures, and fallback portraits and recordings. New clips in the pack are matched by caption or recording ID. [Coach pack guide](coach-voice/README.md)

## Verification

```sh
npm test
npm run test:browser
```

The browser suite uses installed Google Chrome via playwright-core. Set `CHROME_CHANNEL=msedge` to use installed Microsoft Edge. It builds two temporary releases, serves them on an isolated loopback port, and checks branch rotation, alternate move orders, hints, printing, mobile/offline recognition, persisted results, and interrupted and successful updates. It uses a fresh browser profile and leaves the running preview alone.

The curriculum lives in `src/repertoire.js`. Each role has position-based branches with SAN moves, alternate routes, teaching notes, and a completion objective. Legal moves and endpoints are checked by the curriculum tests. Media attribution is in `public/media/credits.txt`.

