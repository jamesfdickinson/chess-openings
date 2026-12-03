# Chess Openings

A browser-local chess trainer built with plain JavaScript, Vite, and chess.js. The practice list pairs 18 openings with their counters and includes 85 named variations, a learning path with progress for each line, printable move-by-move study sheets, and Coach Jimmy from ChessAndrew.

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

Deploy the contents of `dist/` together to a static HTTPS host. The build works at the domain root or a subdirectory with a trailing slash. For a release, update the version in package.json and its lockfile, then rebuild. Settings shows the semantic version and a fingerprint that changes with app files or assets. Online, the app always opens the newest page from the network; offline, or if the network takes over 4 seconds, it opens the stored release. An update downloads only the files that changed into its own cache, reusing the rest, and switches at a break between drills. When the browser offers to install the app, an Install button appears in the header next to the mute button. Settings and practice history are stored separately, per browser and site address.

Configure the host to revalidate `index.html`, `sw.js`, and `release.json`. Hashed files under `assets/` may use long-lived immutable caching. Publish a complete build atomically where the host supports it. `OPENINGS_VERSION` can override the displayed version when building release candidates.

## Practice

The app opens on the board. Jimmy makes one suggestion, the next step from your progress, with one button that names it and shows its progress, such as **Start Italian ◐○○**. Make a move instead and a free game starts. **↻** shows the other opening in progress when there is one.

- **The path:** easy openings first, alternating White and Black (Italian, Fried Liver, Caro-Kann, …). Each opening's counter follows once the opening is done. One opening is in progress at first. A second joins after your first line from memory, and that's the limit. Jimmy doesn't suggest the same opening twice in a row. About 1 suggestion in 4 is a quick check on a finished opening you haven't played for 7 days, and after every 3 finished openings he suggests a quiz. The path logic is in [src/path.js](src/path.js).
- **Inside an opening:** Jimmy introduces it in one line with **Start** / **Read**. Learn each line with Jimmy, who highlights the move and explains it, then play it once more **From memory**, without hints. A guided line ends with a skippable question about the position.
- **Strict lessons:** a move off the line is taken back with "Not the line. Try again." Accepted move orders still count. After 2 misses, or if you tap **Show me**, Jimmy highlights the move and the run doesn't count as from memory. Milo stays on the line.
- **Line complete:** the board stays on screen. The card shows ✓ with the line name, the opening's dots, and Jimmy's short plan for what to do next (one per line, in [src/line-plans.js](src/line-plans.js)). One button: **From memory** after learning a line, or **Next** after a run from memory. Milo replies after a short pause, and your next move simply keeps the game going.
- **Traps (bonus):** some openings have trap lines in [src/traps.js](src/traps.js), where Milo plays a common mistake and you punish it, or you learn the safe reply. They're listed under the lines on the opening's page, Jimmy offers each one once right after you finish that opening, and in a free game he warns you when one is on the board. Traps never count toward finishing an opening.
- **Game end:** the board stays on screen. Jimmy's panel shows the result and the openings each side played, with **Next** / **New game**.
- **Progress:** each line is ○ new, ◐ learned with Jimmy, or ● done from memory in a later session (the Try-it run right after learning doesn't count). An opening turns gold ★ when it and its counter are both done from memory.

The menu is one flat list: **Continue**, **Openings**, **Quiz**, **Free game**, **Settings**.

- **Openings** lists every opening with its counter on the row underneath, each with its dots, and an All / White / Black filter. Tap a row to open that opening's page: when to use it, your lines and the counter's lines (each with a **Play** button), any bonus traps, the move tree, a move-by-move study sheet, and **Print**. Start any opening from its page and Jimmy keeps suggesting it until it's done.
- **Quiz** plays seven openings and holds each defining position until you guess. The four choices are look-alikes that share the first moves.
- **Free game** gives an equal chance of White or Black. Jimmy names the openings both sides play, including by transposition. Undo and Flip appear only in free games and once you keep playing after a line. Points appear after the first capture: a pawn counts 1, a knight or bishop 3, a rook 5, a queen 9.
- **Settings:** opponent skill, Show Jimmy, Coach voice, and About (version, updates, install, credits).

There are no confirmation dialogs. Progress saves as you go. The only dialog is pawn promotion.

The game and offline build select the same coach in [src/coach-profile.js](src/coach-profile.js). The profile points to the phrase pack, silent gestures, and fallback portraits and recordings. New clips in the pack are matched by caption or recording ID. [Coach pack guide](coach-voice/README.md)

## Verification

```sh
npm test
npm run test:browser
npm run voice:check
```

`voice:check` lists the captions Jimmy can say that have no recorded clip yet. `voice:build` adds them to the catalog and records them on the voice server. See the [coach pack guide](coach-voice/README.md).

The browser suite uses installed Google Chrome via playwright-core. Set `CHROME_CHANNEL=msedge` to use installed Microsoft Edge. It builds two temporary releases, serves them on an isolated loopback port, and walks the board-first start, a strict lesson with From memory, Show me and playing on, the menu, the Openings and opening pages, the quiz, the phone layout, the header Install button, and interrupted and successful updates. It uses a fresh browser profile and leaves the running preview alone.

The curriculum lives in `src/repertoire.js`. Each role has position-based branches with SAN moves, alternate routes, teaching notes, and a completion objective. Legal moves and endpoints are checked by the curriculum tests. Media attribution is in `public/media/credits.txt`.

