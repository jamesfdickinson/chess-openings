import './style.css';
import { practiceLessons } from './repertoire.js';
import { Chess } from 'chess.js';
import { byId, other, seatName, numbered, branches, lineData } from './training.js';
import { preferences, setPref, history } from './storage.js';
import {
  drill,
  quiz,
  handlePlay,
  leavePlay,
  startDrill,
  startFreePlay,
  startRecognition,
  guess,
  playSquare,
  canTakeBack,
  takeBack,
  finishQuestion,
  showMe,
  markStudyViewed,
  guidedChoices,
  hints,
} from './play.js';
import { version, buildId, startPwa, safeUpdate, releaseState, checkUpdates, installHelp, installApp, canInstall } from './pwa.js';
import { icon, esc, boardHtml, animateMove, button, choice, timeText, pieceNames, materialRows } from './ui.js';
import { connectCoach } from '../coach-voice/connect.mjs';
import coachProfile from './coach-profile.js';
import { suggestedMove } from './line-plans.js';
import { trapLines } from './traps.js';
import { openingsPage, openingPage, selectStudyMove, runTable, dots } from './study.js';
import { establishedOpenings, detectOpenings } from './opening-positions.js';
import { continueOpening, suggestions, trapStates, lineStates, openingDone, unitShort, unitTitle, introText } from './path.js';

const app = document.querySelector('#app'),
  modal = document.querySelector('#modal');
const pageNames = { menu: 'Menu', settings: 'Settings', openings: 'Openings' };
const opponentName = 'Milo';
let page = 'practice',
  flipped = false,
  menuParent = 'practice',
  menuChoice = null,
  openingId = 'italian',
  openingsFilter = 'all',
  skip = 0,
  intro = null,
  lesson = null, // { unit, branchId, guided, lockIn, doneBefore }
  spokenPlan = '';
const coach = connectCoach(coachProfile);
let activeVoice, queuedVoice, captionTimer;
let heldCaption = '';
let voiceEnabled = false,
  lastCommentAt = -Infinity;
const busy = () => Boolean((drill && !drill.done &&
  (drill.role !== 'free' || drill.game.moveNumber() > 1 ||
   (drill.player === 'w' && drill.game.turn() === 'b'))) || (quiz && !quiz.done));
const records = () => history('drill');
const allIds = practiceLessons.map((l) => l.id);
const knownIds = () => [...new Set(records().map((r) => r.lesson))];
const freePrefs = (extra = {}) => ({ ...preferences(), enabled: allIds, ...extra });
const atHome = () => drill?.role === 'free' && drill.suggestion && !canTakeBack() && !drill.done;
const inLesson = () => drill && drill.role !== 'free' && !drill.versusOpening;
const lineComplete = () => inLesson() && drill.result === 'complete' && !drill.playOn;
const gameEnded = () => drill && (drill.done || drill.gameOver);

// ---- Jimmy's voice and captions ----
function visibleCaption(boardText) {
  return drill?.message || activeVoice?.text || boardText || heldCaption;
}
function refreshCaption() {
  const copy = document.querySelector('.coach-copy');
  if (!copy || page !== 'practice' || preferences().hideCoach) return;
  if (copy.querySelector('.move-help') && !drill?.message) return;
  if (atHome() || lineComplete() || gameEnded() || intro) return;
  const text = drill?.question ? drill.message || drill.question.prompt : visibleCaption(copy.dataset.caption);
  const opening = drill?.openingCaptions?.get(text);
  const action = drill?.result !== 'complete' && opening && 'opening:' + opening.split(':')[0];
  const details = copy.querySelector('.coach-details');
  if (details && details.dataset.act !== action) details.remove();
  let line = copy.querySelector('.speech');
  if (!text) { line?.remove(); return; }
  if (!line) {
    line = document.createElement('p');
    line.className = 'speech';
    copy.prepend(line);
  }
  if (line.textContent !== text) {
    line.textContent = text;
    copy.scrollTop = 0;
  }
  if (action && action !== details?.dataset.act)
    line.insertAdjacentHTML('afterend', button(action, 'Read', 'coach-details secondary', 'book'));
}
function holdCaption(text) {
  heldCaption = text;
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => {
    heldCaption = '';
    refreshCaption();
  }, Math.max(2500, text.split(/\s+/).length * 320));
}
function stopVoice() {
  queuedVoice = undefined;
  activeVoice = undefined;
  clearTimeout(captionTimer);
  heldCaption = '';
  coach.stop();
}
function speak(text, recording, immediate = false) {
  const p = preferences();
  if (p.hideCoach || !text || page !== 'practice') return;
  if (!voiceEnabled || p.mute) { holdCaption(text); return; }
  if (activeVoice) {
    if (activeVoice.text === text) return activeVoice.done;
    if (!immediate) return;
    // Keep only the newest announcement that hasn't started. Board input stays live.
    if (queuedVoice?.priority === 'strategy' && immediate !== 'strategy') return;
    const next = { text, priority: immediate };
    queuedVoice = next;
    return activeVoice.done.then(() => {
      if (queuedVoice !== next) return;
      queuedVoice = undefined;
      if ((immediate === 'opening' || immediate === 'strategy') && drill?.offPly > 0) return;
      return speak(text, recording, immediate);
    });
  }
  if (!immediate && performance.now() - lastCommentAt < 15000) return;
  if (!immediate) lastCommentAt = performance.now();
  holdCaption(text);
  const cue = { text };
  activeVoice = cue;
  cue.done = coach.say(text, recording).finally(() => {
    if (activeVoice === cue) {
      activeVoice = undefined;
      refreshCaption();
    }
  });
  refreshCaption();
  return cue.done;
}

// ---- Shell ----
function tool(action, label, symbol) {
  return '<button class="tool" data-act="' + action + '" aria-label="' + label + '" title="' + label + '">' + symbol + '</button>';
}
function syncHeader() {
  const p = preferences(),
    voice = document.querySelector('#voice-tool'),
    menu = document.querySelector('#menu-tool'),
    install = document.querySelector('#install-tool');
  install.hidden = !canInstall();
  if (!install.innerHTML) install.innerHTML = icon('install', 20);
  const voiceLabel = p.mute ? 'Unmute Jimmy' : 'Mute Jimmy';
  voice.title = voiceLabel;
  voice.setAttribute('aria-label', voiceLabel);
  voice.setAttribute('aria-pressed', String(p.mute));
  voice.innerHTML = icon(p.mute ? 'mute' : 'sound', 20);
  const brand = document.querySelector('.brand');
  document.querySelector('.app-version').textContent = 'v' + version;
  const onBoard = page === 'practice' || page === 'menu';
  brand.textContent = onBoard ? 'Chess Openings' : '‹ Board';
  brand.setAttribute('aria-label', onBoard ? 'Chess Openings' : 'Back to board');
  const back = page === 'menu';
  menu.title = back ? 'Close menu' : 'Open menu';
  menu.setAttribute('aria-label', menu.title);
  menu.dataset.act = back ? 'close-menu' : 'nav:menu';
  menu.innerHTML = back ? icon('x', 20) : '<span class="menu-icon"></span>';
}
function menuPage() {
  const item = (act, label, sym, note = '') => '<button class="menu-item" data-act="' + act + '">' + icon(sym, 21) +
    '<strong>' + label + '</strong>' + (note ? '<span class="menu-note">' + esc(note) + '</span>' : '') + '</button>';
  const unit = intro || (inLesson() ? drill : continueOpening(records()).unit);
  return '<div class="page-title menu-title"><h1>Menu</h1></div><nav class="menu-items" aria-label="Main menu"><div class="menu-group">' +
    item('continue', 'Continue', 'play', unitShort(unit)) +
    item('nav:openings', 'Openings', 'book') + item('quiz', 'Quiz', 'bolt') + item('new-game', 'Free game', 'board') +
    item('nav:settings', 'Settings', 'gear') + '</div></nav>';
}
function settingsPage() {
  const p = preferences();
  const toggle = (label, desc, key, on) =>
    '<div class="setting-row"><span><b>' + label + '</b><small>' + desc + '</small></span><label class="toggle"><input data-setting="' +
    key + '" type="checkbox" ' + (on ? 'checked' : '') + ' aria-label="' + label + '"><i></i></label></div>';
  const offline = releaseState.ready
    ? 'Ready offline.'
    : !window.isSecureContext
      ? 'Use a trusted HTTPS address to install on a phone.'
      : import.meta.env.DEV
        ? 'Development preview. Offline installation uses the production build.'
        : 'Preparing offline files…';
  return '<div class="page-title"><h1>Settings</h1></div><section class="panel"><label class="field">Opponent skill<select id="strength">' +
    ['Beginner', 'Intermediate', 'Advanced'].map((level) => choice(level, level, p.strength === level)).join('') + '</select></label>' +
    toggle('Show Jimmy', 'Portrait and reactions.', 'coach', !p.hideCoach) +
    toggle('Coach voice', 'Spoken cues.', 'voice', !p.mute) + '</section>' +
    '<section class="panel about" id="install"><h2>About</h2><div class="fact-row"><span>Version</span><b>v' + version + ' · ' + buildId +
    '</b></div>' + (releaseState.next ? '<p>Available v' + esc(releaseState.next) + '</p>' : '') + '<p id="offline-status">' + esc(offline) +
    '</p><div class="actions">' + button('updates', 'Check for updates', 'secondary', 'offline') +
    (installHelp() ? '' : button('install', 'Install', 'secondary', 'offline')) + '</div>' +
    (installHelp() ? '<p>' + esc(installHelp()) + '</p>' : '') + '<p role="status">' + esc(releaseState.note) + '</p>' +
    '<a href="./media/credits.txt" target="_blank" rel="noopener">Artwork and audio credits</a></section>';
}

// ---- Board page ----
function orientation() {
  const normal = quiz ? 'w' : drill?.player || (intro ? (intro.role === 'counter' ? other(intro.lesson.color) : intro.lesson.color) : 'w');
  return flipped ? other(normal) : normal;
}
function coachPanel(text, actions, face = 'idle', extra = '', fixed = false) {
  const hidden = preferences().hideCoach;
  const caption = fixed || drill?.question ? text : hidden ? text : visibleCaption(text);
  return '<section class="coach-card ' + (hidden ? 'no-portrait' : '') + '">' +
    (!hidden ? '<div class="coach-stage"><div class="coach-portrait-slot" data-face="' + esc(face) + '"></div><span>' +
      esc(coachProfile.name) + '</span></div>' : '') +
    '<div class="coach-copy" data-caption="' + esc(text || '') + '">' + (caption ? '<p class="speech">' + esc(caption) + '</p>' : '') +
    extra + (actions ? '<div class="console-actions">' + actions + '</div>' : '') + '</div></section>';
}
function gameBoard(game) {
  const selected = drill?.selected || '';
  const continuation = lineComplete() && !drill.question ? suggestedMove(drill) : null;
  const recommendations = continuation && (!selected || selected === continuation.from) ? [continuation]
    : drill?.guided ? guidedChoices().slice(0, 1).map((h) => h.step)
    : drill?.showMe ? hints().slice(0, 1).map((h) => h.step) : [];
  const interactive = Boolean(drill && !drill.done && !drill.gameOver);
  const legal = selected && interactive ? game.moves({ square: selected, verbose: true }).map((m) => m.to) : [];
  return boardHtml(game, orientation(), { selected, hints: recommendations, legal, last: drill?.last || quiz?.last || [], interactive });
}
function nearGoal(units) {
  if (!units.length) return '';
  return '<p class="near-goal">' + units.map((u) => esc(unitShort(u)) + ' ' + dots(lineStates(records(), u.lesson, u.role))).join(' · ') + '</p>';
}
function boardMatches() {
  if (!drill) return [];
  if (drill.role !== 'free') return detectOpenings(drill.game);
  const setups = establishedOpenings(drill.game);
  return ['w', 'b'].map((color) => setups.find((m) => m.color === color) ||
    (drill.opponentSetup?.color === color ? drill.opponentSetup : null)).filter(Boolean);
}
function openingNames() {
  const matches = boardMatches();
  const label = (color) => {
    const match = matches.find((m) => m.color === color);
    if (!match) return '';
    const name = match.role === 'counter' ? match.lesson.counter : match.lesson.name;
    return (color === drill.player ? 'You' : opponentName) + ': <button class="head-link" data-act="opening:' + match.lesson.id + '">' +
      esc(name) + '</button>';
  };
  return [label(drill.player), label(other(drill.player))].filter(Boolean).join(' · ');
}
function materialLine(game, moves) {
  if (!moves.some((m) => m.captured)) return '';
  const material = materialRows(game, moves);
  return '<div class="material-by-color">' + ['w', 'b'].map((c) => '<div><span>' + seatName(c) + '</span>' + material[c] + '</div>').join('') + '</div>';
}
function lessonDots(d) {
  const steps = lineData(d.branch.moves).filter((s) => s.color === d.player);
  const played = d.game.history({ verbose: true }).filter((m) => m.color === d.player).length;
  return dots(steps.map((_, i) => (i < played ? 2 : 0)));
}
function boardHead(game, moves) {
  if (quiz) return '<div class="line-head"><strong>Quiz · Round ' + (quiz.index + 1) + ' of 7</strong></div>' + materialLine(game, moves);
  if (intro) return '<div class="line-head"><strong>' + esc(unitTitle(intro)) + '</strong>' + dots(lineStates(records(), intro.lesson, intro.role)) + '</div>';
  const d = drill;
  if (inLesson()) {
    const unit = { lesson: d.lesson, role: d.role };
    const group = branches(d.lesson, d.role);
    const where = d.result === 'complete' ? '✓' : d.branch?.trap ? 'Trap' :
      d.guided || d.fixed ? 'Line ' + (group.indexOf(d.branch) + 1) + ' of ' + group.length : 'From memory';
    const peek = !d.guided && d.studied && d.result !== 'complete' ? '<span class="tag">Peeked</span>' : '';
    return '<div class="line-head"><button class="head-link" data-act="opening:' + d.lesson.id + '"><strong>' + esc(unitTitle(unit)) +
      ' · ' + where + '</strong></button>' + peek + (d.branch && d.result !== 'complete' ? lessonDots(d) : '') + '</div>' + materialLine(game, moves);
  }
  const names = d && !atHome() ? openingNames() : '';
  return '<div class="line-head"><strong>You · ' + seatName(d?.player || 'w') + '</strong>' + (names ? '<span class="head-openings">' + names + '</span>' : '') +
    '</div>' + materialLine(game, moves);
}
function recentMoves(moves) {
  const offset = Math.max(0, (Math.ceil(moves.length / 2) - 2) * 2);
  return numbered(moves.slice(offset), offset) || 'Starting position';
}
function homePanel(d) {
  const s = d.suggestion;
  const list = suggestions(records(), history('run'));
  const other = list.length > 1 ? '<button class="other-pick" data-act="suggest-other" aria-label="Other suggestion" title="Other suggestion">↻</button>' : '';
  // One button that names what it starts, with that opening's progress: "Start Italian ◐○○".
  const label = s.mode === 'quiz' ? 'Start quiz' : s.mode === 'trap' ? 'Start trap'
    : 'Start ' + esc(unitShort(s.unit)) + ' ' + dots(lineStates(records(), s.unit.lesson, s.unit.role));
  return coachPanel(s.text, button('suggest-start', label, 'primary start-unit', 'play') + other, 'idle', '', true);
}
function introPanel(unit) {
  const l = unit.lesson;
  return coachPanel(introText(unit), button('intro-start', 'Start', 'primary', 'play') + button('opening:' + l.id, 'Read', 'secondary', 'book'), 'idle', '', true);
}
function planFor(d) {
  const done = 'Lesson complete!';
  if (d.branch?.trap) return done + ' ' + d.branch.why;
  if (d.game.turn() !== d.player) return done + ' You can move on or wait for a reply to keep playing.';
  const move = suggestedMove(d);
  if (!move) return done + ' You can move on or keep playing from here.';
  const action = move.san.startsWith('O-O-O') ? 'castle queenside by moving your king'
    : move.san.startsWith('O-O') ? 'castle kingside by moving your king'
    : 'move your ' + pieceNames[move.piece];
  const goal = move.purpose[0].toLowerCase() + move.purpose.slice(1);
  return done + ' If you keep playing, you could ' + action + ' from ' + move.from + ' to ' + move.to + '. That helps you ' + goal + '.';
}
function completePanel(d) {
  const unit = { lesson: d.lesson, role: d.role };
  const all = records();
  const celebrate = lesson && !lesson.doneBefore && openingDone(all, d.lesson);
  const extra = '<p class="line-done">' + icon('check', 18) + ' ' + esc(d.branch?.miniName || 'Line complete') + '</p>' +
    (d.branch?.trap ? '' : nearGoal([unit])) + (celebrate ? '<p class="gold-note">★ That’s the ' + esc(d.lesson.name) + ' done, both sides.</p>' : '');
  const first = d.guided ? button('try-it', 'From memory', 'primary', 'knight') : button('next', 'Next', 'primary', 'play');
  // After the end question, keep the "Yes!" and show the plan.
  const plan = planFor(d);
  const text = d.message && plan ? 'Yes! ' + plan : d.message || plan;
  return coachPanel(text, first, 'approve', extra, true);
}
function endPanel(d) {
  const game = d.game;
  const mate = game.isCheckmate();
  let text;
  if (mate) text = game.turn() === d.player ? 'Checkmate. Milo wins this one.' : 'Checkmate! You win.';
  else if (game.isDraw()) text = 'It’s a draw.';
  else if (d.result === 'diverted') text = 'Milo left the line, so this one doesn’t count.';
  else if (d.result === 'off-line') text = 'That left the line. Let’s try it again.';
  else text = 'Game over.';
  const names = openingNames();
  const extra = names ? '<p class="near-goal">' + names + '</p>' : '';
  const second = inLesson() && d.result !== 'complete' ? button('retry', 'Try again', 'secondary') : button('new-game', 'New game', 'secondary', 'board');
  return coachPanel(text, button('next', 'Next', 'primary', 'play') + second, mate && game.turn() !== d.player ? 'approve' : 'concern', extra, true);
}
function guidedPanel(d) {
  const options = guidedChoices().slice(0, 1);
  const reasons = options.map(({ step, reason }) => {
    const piece = pieceNames[d.game.get(step.from).type];
    const cue = step.san.startsWith('O-O') ? 'Castle ' + (step.san.startsWith('O-O-O') ? 'queenside' : 'kingside') :
      piece[0].toUpperCase() + piece.slice(1) + ' to ' + step.to;
    const variation = d.branch && group(d).length > 1 ? esc(d.branch.miniName) + ' · ' : '';
    return '<p><b>' + variation + esc(cue) + '.</b> ' + esc(reason) + '</p>';
  }).join('');
  const guide = !options.length ? '' : preferences().hideCoach
    ? '<details class="move-help"><summary>Why this move?</summary>' + reasons + '</details>'
    : '<div class="move-help">' + reasons + '</div>';
  return coachPanel(d.message || (d.announce && !preferences().hideCoach ? d.card : ''), '', d.gesture, guide, Boolean(guide));
}
const group = (d) => branches(d.lesson, d.role);
function memoryPanel(d) {
  const text = d.message || (d.announce && !preferences().hideCoach ? d.card : '') ||
    (d.showMe ? 'Here it is. Play the highlighted move.' : 'From memory now. Milo plays his side of the line.');
  const action = !d.showMe && d.game.turn() === d.player ? button('show-me', 'Show me', 'secondary', 'eye') : '';
  return coachPanel(text, action, d.gesture);
}
function boardPanel() {
  const d = drill;
  if (intro) return introPanel(intro);
  if (gameEnded()) return endPanel(d);
  if (atHome()) return homePanel(d);
  if (d.role === 'free' || d.versusOpening || d.playOn)
    return coachPanel(d.message || (!preferences().hideCoach ? d.card : ''), d.playOn ? button('next', 'Next', 'secondary', 'play') : '', d.gesture);
  if (d.question) return coachPanel(d.question.prompt, button('skip-question', 'Skip', 'secondary'), 'approve');
  if (lineComplete()) return completePanel(d);
  return d.guided ? guidedPanel(d) : memoryPanel(d);
}
function quizPanel() {
  const answers = '<div class="answers">' + quiz.deck[quiz.index].options
    .map((id) => button('guess:' + quiz.index + ':' + id, esc(byId.get(id).name), 'answer')).join('') + '</div>';
  return coachPanel(quiz.feedback || 'Which opening is this?', '', quiz.locked && quiz.results.at(-1)?.correct ? 'approve' : 'idle',
    quiz.locked ? '' : answers);
}
function finishedRun() {
  return '<section class="panel review"><div class="kicker">Quiz</div><h1>Your results</h1><div class="score-pair"><div><b>' + quiz.score +
    '/7</b><span>Right</span></div><div><b>' + timeText(quiz.total) + '</b><span>Time</span></div></div>' +
    '<div class="result-actions">' + button('next', 'Next', 'primary', 'play') + button('quiz', 'Again', 'secondary', 'clock') + '</div>' +
    '<details class="round-review"><summary>Rounds</summary>' + runTable(quiz) + '</details></section>';
}
function introGame() {
  const l = intro.lesson;
  const line = lineData(intro.role === 'counter' ? l.counterIdentify || l.identify : l.identify);
  const game = new Chess(line.at(-1).fen);
  game.lastMove = [line.at(-1).from, line.at(-1).to];
  return game;
}
function practicePage() {
  if (quiz?.done) return finishedRun();
  const game = intro ? introGame() : drill?.game || quiz.game;
  const moves = intro ? lineData(intro.role === 'counter' ? intro.lesson.counterIdentify || intro.lesson.identify : intro.lesson.identify) : game.history({ verbose: true });
  let status;
  if (quiz) {
    status = '<span>' + (quiz.locked ? 'Done' : 'Your guess') + '</span> <b id="timer">' +
      timeText(quiz.total + (quiz.locked ? 0 : performance.now() - quiz.started)) + '</b>';
  } else if (intro) status = '<span class="turn-label">' + esc(intro.lesson.name) + '</span>';
  else {
    const d = drill;
    status = '<span class="turn-label">' + (d.question ? 'Your answer' : d.gameOver ? (game.isCheckmate() ? 'Checkmate' : 'Draw') :
      d.done ? 'Done' : lineComplete() ? 'Line complete' : game.turn() === d.player ? 'Your move' : opponentName + '’s move') + '</span>';
  }
  const freeTools = drill && !intro && !quiz && (drill.role === 'free' || drill.playOn) && !atHome();
  const board = intro ? boardHtml(game, orientation(), { last: game.lastMove }) : gameBoard(game);
  return '<div class="game-screen ' + (quiz ? 'quiz-screen' : '') + '"><section class="play-area"><div class="player-row">' +
    boardHead(game, moves) + '</div><div class="board-space"><div id="live-board">' + board + '</div></div>' +
    '<div class="board-strip"><span class="status">' + status + '</span>' +
    '<button class="moves" data-act="history" aria-label="Full move history">' + esc(recentMoves(moves)) + '</button>' +
    (freeTools ? '<button data-act="move-back" title="Undo your last move"' + (canTakeBack() ? '' : ' disabled') + '>Undo</button>' +
      '<button data-act="flip" aria-label="Flip board" title="Flip board">' + icon('flip', 15) + '</button>' : '') +
    '</div></section>' + (quiz ? quizPanel() : boardPanel()) + '</div>';
}

// ---- Dialogs and navigation ----
function showDialog(title, html, type = 'generic') {
  modal.className = type;
  modal.setAttribute('aria-label', title);
  modal.innerHTML = '<div class="modal-head"><span>' + esc(title) + '</span>' + tool('close', 'Close', icon('x')) +
    '</div><div class="modal-body">' + html + '</div>';
  if (!modal.open) modal.showModal();
}
function closeDialog() {
  if (modal.open) modal.close();
  modal.replaceChildren();
}
function go(next) {
  closeDialog();
  stopVoice();
  page = next;
  if (page === 'practice' && !drill && !quiz && !intro) return home();
  render();
  scrollTo(0, 0);
}
function showMenu() {
  menuParent = page;
  go('menu');
}
window.addEventListener('popstate', ({ state }) => {
  if (state?.chessOpeningsMenu) {
    if (page !== 'menu') showMenu();
  } else if (page === 'menu') {
    const chosen = menuChoice;
    menuChoice = null;
    page = menuParent;
    render();
    if (chosen && chosen !== 'close-menu') act(chosen);
    else document.querySelector('#menu-tool').focus({ preventScroll: true });
  }
});
function controlsForPage() {
  if (page === 'menu') return menuPage();
  if (page === 'settings') return settingsPage();
  if (page === 'openings') return openingsPage(records(), openingsFilter);
  return openingPage(byId.get(openingId), records());
}
function render(move, boardOnly = false) {
  if (boardOnly && quiz && !quiz.done) {
    if (page !== 'practice') return;
    const el = document.querySelector('#live-board');
    if (el) {
      el.innerHTML = gameBoard(quiz.game);
      const tape = document.querySelector('.moves');
      if (tape) {
        tape.textContent = recentMoves(quiz.game.history({ verbose: true }));
        tape.scrollLeft = tape.scrollWidth;
      }
      animateMove(move, orientation());
    }
    return;
  }
  const gameLayout = page === 'practice' && !quiz?.done;
  app.className = gameLayout ? 'board-layout' : 'page-layout';
  syncHeader();
  const screen = document.querySelector('#screen');
  const focusedAction = document.activeElement?.dataset.act;
  screen.className = gameLayout ? 'game-main' : 'full-page';
  screen.innerHTML = page === 'practice' ? practicePage() : controlsForPage();
  if (gameLayout) refreshCaption();
  if (focusedAction === 'move-back') screen.querySelector('[data-act="move-back"]:enabled')?.focus({ preventScroll: true });
  const portraitSlot = screen.querySelector('.coach-portrait-slot');
  coach.mount(portraitSlot, portraitSlot?.dataset.face);
  if (move && page === 'practice') animateMove(move, orientation());
  if (page === 'practice' && lineComplete() && !drill.question && drill.game.turn() === drill.player && spokenPlan !== drill.id) {
    spokenPlan = drill.id;
    speak(planFor(drill), undefined, true);
  }
  if (!busy()) setTimeout(safeUpdate, 500);
  const tape = document.querySelector('.moves');
  if (tape) tape.scrollLeft = tape.scrollWidth;
  const title = page === 'opening' ? byId.get(openingId)?.name : pageNames[page];
  document.title = 'Chess Openings · ' + (title || 'Board');
}

// ---- Starting things ----
function home() {
  closeDialog();
  intro = null;
  lesson = null;
  page = 'practice';
  flipped = false;
  const list = suggestions(records(), history('run'));
  const s = list[skip % list.length];
  const color = s.mode === 'quiz' ? undefined : s.unit.role === 'counter' ? other(s.unit.lesson.color) : s.unit.lesson.color;
  startFreePlay(freePrefs({ greeting: s.text }), null, false, color);
  drill.suggestion = s;
  render();
  scrollTo(0, 0);
}
function newGame() {
  closeDialog();
  intro = null;
  lesson = null;
  page = 'practice';
  flipped = false;
  startFreePlay(freePrefs());
  render();
  scrollTo(0, 0);
}
function startLesson(unit, branchId = '', guided = true, lockIn = false) {
  closeDialog();
  intro = null;
  page = 'practice';
  flipped = false;
  lesson = { unit, branchId, guided, lockIn, doneBefore: openingDone(records(), unit.lesson) };
  startDrill(unit.lesson, unit.role, { ...preferences(), guided, lockIn }, branchId);
  render();
  scrollTo(0, 0);
}
function startQuiz() {
  closeDialog();
  intro = null;
  page = 'practice';
  startRecognition(knownIds());
  render();
}
function begin(s) {
  if (s.mode === 'quiz') return startQuiz();
  if (s.mode === 'intro') {
    leavePlay();
    intro = s.unit;
    page = 'practice';
    flipped = false;
    render();
    return speak(introText(s.unit), undefined, true);
  }
  if (s.mode === 'learn') return startLesson(s.unit, branches(s.unit.lesson, s.unit.role)[s.index].id, true);
  if (s.mode === 'trap') return startLesson(s.unit, trapLines(s.unit.lesson, s.unit.role)[s.index].id, true);
  startLesson(s.unit, '', false);
}

let lastGuessAt = -Infinity,
  lastPoint = [];
function act(value, event) {
  const [cmd, arg, b, c, d] = value.split(':');
  if (value === 'nav:menu') {
    if (page !== 'menu') {
      window.history.pushState({ ...window.history.state, chessOpeningsMenu: true }, '');
      showMenu();
    }
    return;
  }
  // Consume the temporary menu entry before following a choice or closing with X.
  if (page === 'menu' && cmd !== 'mute' && !modal.open) {
    if (!menuChoice) {
      menuChoice = value;
      window.history.back();
    }
    return;
  }
  if (cmd === 'study-move') return selectStudyMove(event.target.closest('button'), Number(arg));
  if (cmd === 'history') {
    const moves = (drill || quiz)?.game.history() || [];
    return showDialog('Move history', '<p class="notation">' + esc(numbered(moves) || 'Starting position') + '</p>');
  }
  if (cmd === 'skip-question') return finishQuestion();
  if (cmd === 'move-back') return takeBack();
  if (cmd === 'suggest-start') return begin(drill.suggestion);
  if (cmd === 'suggest-other') { skip++; return home(); }
  if (cmd === 'intro-start') return startLesson(intro, branches(intro.lesson, intro.role)[0].id, true);
  if (cmd === 'try-it') return startLesson({ lesson: drill.lesson, role: drill.role }, drill.branch.id, false, true);
  if (cmd === 'retry') return startLesson({ lesson: drill.lesson, role: drill.role }, lesson?.branchId || '', lesson?.guided ?? drill.guided, lesson?.lockIn);
  if (cmd === 'show-me') return showMe();
  if (cmd === 'next') { skip = 0; return home(); }
  if (cmd === 'continue') {
    if (intro || (inLesson() && !drill.done && !lineComplete())) return go('practice');
    const next = continueOpening(records());
    if (next.mode !== 'resume') return begin(next);
    const record = next.record;
    return startLesson(next.unit, record.resumeBranch ?? record.branch ?? '', record.guided, record.lockIn);
  }
  if (cmd === 'new-game') return newGame();
  if (cmd === 'quiz') return startQuiz();
  if (cmd === 'play-line') return startLesson({ lesson: byId.get(arg), role: b }, c, d === 'guided');
  if (cmd === 'openings-filter') { openingsFilter = arg; return render(); }
  if (cmd === 'opening' || cmd === 'flow-jump') {
    // Looking at the lines during a run from memory means it won't count.
    if (drill && inLesson() && !drill.guided && !drill.done && drill.result !== 'complete') markStudyViewed();
    openingId = arg;
    return go('opening');
  }
  if (cmd === 'guess') {
    const now = performance.now(), x = event.clientX, y = event.clientY;
    if (event.detail > 1 || (now - lastGuessAt < 300 && Math.hypot(x - lastPoint[0], y - lastPoint[1]) < 10)) return;
    lastGuessAt = now;
    lastPoint = [x, y];
    return guess(b, Number(arg), byId);
  }
  if (cmd === 'nav') return go(arg);
  if (cmd === 'install') return installApp().then(() => { syncHeader(); if (page === 'settings') render(); });
  if (cmd === 'updates') {
    if (!releaseState.ready && (import.meta.env.DEV || !window.isSecureContext))
      releaseState.note = 'Update checks are available in the production build over HTTPS or localhost.';
    checkUpdates(true);
    return render();
  }
  if (cmd === 'close') return closeDialog();
  if (cmd === 'print') {
    document.querySelectorAll('details.study-sheet').forEach((el) => { el.open = true; });
    return window.print();
  }
  if (cmd === 'flip') { flipped = !flipped; return render(); }
  if (cmd === 'mute') {
    const muted = !preferences().mute;
    const caption = activeVoice?.text || heldCaption;
    setPref('mute', muted);
    stopVoice();
    if (muted && caption) holdCaption(caption);
    return render();
  }
  if (cmd === 'promotion') {
    closeDialog();
    playSquare(arg, b);
  }
}
document.addEventListener('click', (e) => {
  const firstInteraction = !voiceEnabled;
  voiceEnabled = true;
  const action = e.target.closest('[data-act]');
  if (action) return act(action.dataset.act, e);
  if (e.target === modal) return closeDialog();
  const square = e.target.closest('button[data-square]');
  if (square) {
    if (firstInteraction && drill?.card && drill.game.moveNumber() === 1) {
      if (drill.openingCue?.[0] === drill.card) speak(...drill.openingCue);
      else speak(drill.card, null, true);
    }
    const to = square.dataset.square,
      moves = playSquare(to);
    if (moves)
      showDialog('Pawn promotion', '<h2>Promote your pawn</h2><div class="actions">' + moves.map((m) =>
        button('promotion:' + to + ':' + m.promotion, { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[m.promotion])).join('') + '</div>');
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'strength') {
    setPref('strength', el.value);
    if (drill && !drill.done) drill.strength = el.value;
    return;
  }
  if (el.dataset.setting) {
    setPref(el.dataset.setting === 'voice' ? 'mute' : 'hideCoach', !el.checked);
    stopVoice();
  }
  render();
});
handlePlay({
  change: (move, onlyBoard) => {
    if (page === 'practice') render(move, onlyBoard);
  },
  tick: () => {
    const el = document.querySelector('#timer');
    if (el && quiz) el.textContent = timeText(quiz.total + performance.now() - quiz.started);
  },
  voice: speak,
  stopVoice,
});
// The install prompt can become available, or go away, at any time.
window.addEventListener('beforeinstallprompt', () => syncHeader());
window.addEventListener('appinstalled', () => syncHeader());
window.addEventListener('storage', () => {
  if (!busy()) render();
});
home();
if (window.history.state?.chessOpeningsMenu) showMenu();
startPwa(busy, () => {
  if (page === 'settings') render();
});
