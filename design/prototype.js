// Clickable flow prototype for the simplification plan. Uses the real board, theme and lesson data.
// Nothing here is wired to saved progress; the numbers are a scripted example.
import '/src/style.css';
import { Chess } from 'chess.js';
import { boardHtml, icon, esc } from '/src/ui.js';
import { byId, branches, lineData, moveReason, numbered } from '/src/training.js';
import { practiceBySkill } from '/src/repertoire.js';
import { flowPage } from '/src/flow.js';
import { connectCoach } from '/coach-voice/connect.mjs';
import coachProfile from '/src/coach-profile.js';

const coach = connectCoach(coachProfile);
const app = document.querySelector('#app');
const screenEl = document.querySelector('#screen');
const italian = byId.get('italian');
const caro = byId.get('caro');
const italianLines = branches(italian, 'opening');

const dots = (values) => '<span class="dots">' + values.map((v) => (v === 2 ? '●' : v === 1 ? '◐' : '○')).join('') + '</span>';

// Path order: easy first, alternating White and Black, Fried Liver right after the Italian.
const whites = practiceBySkill.filter((l) => l.color === 'w' && l.id !== 'fried-liver' && l.id !== 'italian');
const blacks = practiceBySkill.filter((l) => l.color === 'b' && l.id !== 'caro');
const path = [italian, byId.get('fried-liver'), caro];
for (let i = 0; path.length < practiceBySkill.length; i++) {
  if (whites[i]) path.push(whites[i]);
  if (blacks[i]) path.push(blacks[i]);
}

// Example progress for the Openings page ("after a couple of weeks").
const example = {
  italian: { opening: [2, 2, 2], counter: [2, 2] },
  'fried-liver': { opening: [2, 1], counter: [0, 0] },
  caro: { opening: [2, 1, 0], counter: [0, 0] },
};

const state = {
  screen: 'start',
  firstVisit: true,
  line: 0,
  ply: 0,
  memory: false,
  showMe: false,
  misses: 0,
  selected: '',
  message: '',
  question: false,
  filter: 'all',
  game: new Chess(),
  orient: 'w',
};

const screens = [
  ['start', '1 Open'],
  ['intro', '2 Intro'],
  ['learn', '3 Learn'],
  ['memory', '4 Memory'],
  ['complete', '5 Done'],
  ['return', '6 Next visit'],
  ['|'],
  ['menu', 'Menu'],
  ['openings', 'Openings'],
  ['opening', 'One opening'],
  ['free-end', 'Free game'],
];

function coachPanel(text, actions = '', face = 'idle', extra = '') {
  return '<section class="coach-card"><div class="coach-stage"><div class="coach-portrait-slot" data-face="' + face +
    '"></div><span>' + esc(coachProfile.name) + '</span></div><div class="coach-copy">' +
    (text ? '<p class="speech">' + text + '</p>' : '') + extra +
    (actions ? '<div class="console-actions">' + actions + '</div>' : '') + '</div></section>';
}
const btn = (go, label, style = 'primary', sym = '') =>
  '<button type="button" class="' + style + '" data-go="' + go + '">' + (sym ? icon(sym) : '') + label + '</button>';

function boardScreen({ head, panel, status = 'Your move', interactive = false, hints = [] }) {
  const g = state.game;
  const legal = state.selected && interactive ? g.moves({ square: state.selected, verbose: true }).map((m) => m.to) : [];
  const last = g.history({ verbose: true }).at(-1);
  const moves = g.history({ verbose: true });
  const offset = Math.max(0, (Math.ceil(moves.length / 2) - 2) * 2);
  return '<div class="game-screen"><section class="play-area"><div class="player-row">' + head +
    '</div><div class="board-space"><div id="live-board">' +
    boardHtml(g, state.orient, { selected: state.selected, hints, legal, last: last ? [last.from, last.to] : [], interactive }) +
    '</div></div><div class="board-strip"><span class="status"><span class="turn-label">' + status + '</span></span>' +
    '<button class="moves" aria-label="Moves">' + esc(numbered(moves.slice(offset), offset) || 'Starting position') + '</button>' +
    '</div></section>' + panel + '</div>';
}

// ---- Lesson mechanics: the real Italian line, strict about the moves ----
const lineSteps = () => lineData(italianLines[state.line].moves);
const playerMoves = () => lineSteps().filter((s) => s.color === 'w').length;
function resetLine(memory) {
  state.game = new Chess();
  state.ply = 0;
  state.memory = memory;
  state.showMe = false;
  state.misses = 0;
  state.selected = '';
  state.message = '';
  state.question = false;
  state.orient = 'w';
}
function lessonHead() {
  const done = lineSteps().slice(0, state.ply).filter((s) => s.color === 'w').length;
  const marks = Array.from({ length: playerMoves() }, (_, i) => (i < done ? 2 : 0));
  return '<div class="proto-head"><strong>Italian Game · Line ' + (state.line + 1) + ' of ' + italianLines.length +
    '</strong>' + dots(marks) + '</div>';
}
function lessonScreen() {
  const steps = lineSteps();
  const step = steps[state.ply];
  const finished = state.ply >= steps.length;
  const branch = italianLines[state.line];
  let text, actions = '', face = 'idle', hints = [];
  if (state.question) {
    text = 'Quick check: tap the black pawn your bishop on c4 attacks.';
    face = 'approve';
  } else if (finished && !state.memory) {
    text = 'That’s the ' + esc(branch.miniName) + ' line. Now play it once from memory.';
    actions = btn('memory', 'Try it', 'primary', 'knight');
    face = 'approve';
  } else if (state.message) {
    text = state.message;
    face = 'concern';
    if (!state.memory) hints = [step];
  } else if (!state.memory) {
    hints = [step];
    const piece = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' }[state.game.get(step.from).type];
    text = '<b>' + esc(branch.miniName) + ' · ' + piece + ' to ' + step.to + '.</b> ' + esc(moveReason(italian, branch, step, steps));
  } else {
    text = state.showMe ? 'Here it is. Play the highlighted move.' : 'From memory now. Milo plays his side of the line.';
    if (state.showMe) hints = [step];
  }
  if (state.memory && !finished && !state.showMe) actions = btn('show-me', 'Show me', 'secondary', 'eye');
  return boardScreen({
    head: lessonHead(),
    panel: coachPanel(text, actions, face),
    status: state.question ? 'Your answer' : 'Your move',
    interactive: !finished || state.question,
    hints,
  });
}
function opponentReply() {
  const steps = lineSteps();
  setTimeout(() => {
    if (state.ply < steps.length && steps[state.ply].color === 'b') {
      state.game.move(steps[state.ply].san);
      state.ply++;
    }
    if (state.ply >= steps.length) {
      if (!state.memory && state.line === 0) state.question = true;
      if (state.memory) state.screen = 'complete';
    }
    render();
  }, 450);
}
function boardClick(square) {
  if (state.question) {
    if (square === 'f7') {
      state.question = false;
      state.message = '';
    } else state.message = 'Look along the c4 bishop’s diagonal.';
    return render();
  }
  const steps = lineSteps();
  const step = steps[state.ply];
  if (!step || step.color !== 'w') return;
  const piece = state.game.get(square);
  if (piece?.color === 'w') {
    state.selected = state.selected === square ? '' : square;
    return render();
  }
  if (!state.selected) return;
  const legal = state.game.moves({ square: state.selected, verbose: true }).find((m) => m.to === square);
  if (!legal) return;
  if (state.selected === step.from && square === step.to) {
    state.game.move(step.san);
    state.ply++;
    state.selected = '';
    state.message = '';
    state.showMe = false;
    state.misses = 0;
    render();
    opponentReply();
    return;
  }
  // Strict: a move off the line is taken back at once.
  state.selected = '';
  state.misses++;
  if (state.misses >= 2) {
    state.showMe = true;
    state.message = '';
  } else state.message = 'Not the line. Try again.';
  render();
}

// ---- Screens ----
function startScreen() {
  state.game = new Chess();
  state.orient = 'w';
  const text = state.firstVisit
    ? 'I’m Jimmy. Want to learn the Italian? Or just make a move and play.'
    : 'Next up: Italian Game, line 1.';
  return boardScreen({
    head: '<div class="proto-head"><strong>You · White</strong></div>',
    panel: coachPanel(text, btn('intro', 'Start', 'primary', 'book'), 'idle',
      '<p class="proto-progress">Italian ' + dots([0, 0, 0]) + ' · your first opening</p>'),
    status: 'Your move',
  });
}
function introScreen() {
  state.game = new Chess();
  state.orient = 'w';
  for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']) state.game.move(san);
  return boardScreen({
    head: '<div class="proto-head"><strong>Italian Game</strong>' + dots([0, 0, 0]) + '</div>',
    panel: coachPanel('The Italian: aim your bishop at f7 and castle early. ' + italianLines.length + ' lines to learn.',
      btn('learn', 'Start', 'primary', 'play') + btn('opening', 'Read', 'secondary', 'book')),
    status: 'Italian Game',
  });
}
function completeScreen() {
  const branch = italianLines[state.line];
  state.game = new Chess();
  for (const step of lineSteps()) state.game.move(step.san);
  state.ply = lineSteps().length;
  state.selected = '';
  const extra = '<p class="proto-done">' + icon('check', 18) + ' ' + esc(branch.miniName) + '</p>' +
    '<p class="proto-progress">Italian ' + dots([1, 0, 0]) + ' · Caro-Kann is next</p>';
  return boardScreen({
    head: lessonHead(),
    panel: coachPanel('', btn('return', 'Next', 'primary', 'play') + btn('free-end', 'Play on', 'secondary', 'board'), 'approve', extra),
    status: 'Done',
  });
}
let returnPick = 0;
function returnScreen() {
  state.game = new Chess();
  const picks = [
    { name: 'Caro-Kann Defense', line: 'line 1 of 3', color: 'b', act: 'Start' },
    { name: 'Italian Game', line: 'line 2 of 3', color: 'w', act: 'Start' },
  ];
  const pick = picks[returnPick % 2];
  state.orient = pick.color;
  return boardScreen({
    head: '<div class="proto-head"><strong>You · ' + (pick.color === 'w' ? 'White' : 'Black') + '</strong></div>',
    panel: coachPanel('Next up: ' + pick.name + ', ' + pick.line + '.', btn('return-go', pick.act, 'primary', 'play') +
      '<button class="proto-link" data-go="something-else">↻ Other</button>', 'idle',
      '<p class="proto-progress">Italian ' + dots([1, 0, 0]) + ' · Caro-Kann ' + dots([0, 0, 0]) + '</p>'),
    status: pick.color === 'w' ? 'Your move' : 'Milo’s move',
  });
}
function menuScreen() {
  const item = (go, label, sym, note = '') => '<button class="menu-item" data-go="' + go + '">' + icon(sym, 21) + '<strong>' + label +
    '</strong>' + (note ? '<span class="note" style="margin-left:auto">' + note + '</span>' : '') + '</button>';
  return '<div class="page-title menu-title"><h1>Menu</h1></div><nav class="menu-items" aria-label="Main menu"><div class="menu-group">' +
    item('return', 'Continue', 'play', 'Caro-Kann · line 1') + item('openings', 'Openings', 'book', '9 / 85 lines') +
    item('menu', 'Quiz', 'bolt') + item('free-end', 'Free game', 'board') + item('menu', 'Settings', 'gear') +
    '</div></nav><p class="note">One flat list. No sections, no submenus.</p>';
}
function openingsScreen() {
  const rows = path.filter((l) => state.filter === 'all' || (state.filter === 'w') === (l.color === 'w')).map((l) => {
    const p = example[l.id] || { opening: branches(l, 'opening').map(() => 0), counter: branches(l, 'counter').map(() => 0) };
    const gold = [...p.opening, ...p.counter].every((v) => v === 2);
    const active = l.id === 'fried-liver' || l.id === 'caro';
    const side = l.color === 'w' ? 'White' : 'Black';
    return '<div class="orow' + (gold ? ' gold' : '') + '" data-go="opening"><span>' + esc(l.name) + (gold ? ' ★' : '') +
      (active ? '<span class="tag">In progress</span>' : '') + '<small>' + side + '</small></span>' + dots(p.opening) +
      '<button class="secondary lines-btn" data-go="opening">Lines</button></div>' +
      '<div class="orow sub' + (gold ? ' gold' : '') + '" data-go="opening"><span>↳ vs it: ' + esc(l.counter) + '<small>' +
      (l.color === 'w' ? 'Black' : 'White') + '</small></span>' + dots(p.counter) + '<span></span></div>';
  }).join('');
  const chip = (f, label) => '<button class="' + (state.filter === f ? 'on' : '') + '" data-go="filter:' + f + '">' + label + '</button>';
  return '<div class="page-title"><h1>Openings</h1></div><p class="proto-progress">9 of 85 lines from memory · 1 opening complete ★</p>' +
    '<div class="chips">' + chip('all', 'All') + chip('w', 'White') + chip('b', 'Black') + '</div><section class="panel">' + rows +
    '</section><p class="note">Example progress after a couple of weeks. Tap a row or Lines to open its page.</p>';
}
function openingScreen() {
  const lineRows = (role, marks) => branches(italian, role).map((b, i) =>
    '<div class="lrow"><span><b>' + esc(b.miniName) + '</b><small>' + esc(b.name) + ' · ' + esc(numbered(lineData(b.moves))) + '</small></span>' +
    dots([marks[i]]) + btn(marks[i] ? 'memory' : 'learn', 'Play', 'secondary') + '</div>').join('');
  return '<div class="page-title"><h1>Italian Game</h1></div><section class="panel"><h2>When to use it</h2><p class="proto-progress">' +
    esc(italian.idea) + ' ' + esc(italian.strengths.join(' ')) + '</p>' +
    '<h2 style="margin-top:14px">Your lines · White ' + dots([1, 0, 0]) + '</h2>' + lineRows('opening', [1, 0, 0]) +
    '<h2 style="margin-top:14px">vs it: ' + esc(italian.counter) + ' · Black ' + dots([0, 0]) + '</h2>' +
    '<p class="proto-progress">' + esc(italian.counterPlan) + '</p>' + lineRows('counter', [0, 0]) +
    '<div class="actions" style="margin-top:12px">' + btn('opening', 'Print', 'secondary', 'print') + '</div></section>' +
    '<section class="proto-tree"><h2 style="margin:16px 0 8px">Move tree</h2>' + flowPage([], 'italian', null, null) + '</section>';
}
// A game that ends keeps its board on screen. The result sits in Jimmy's panel.
function freeEndScreen() {
  state.game = new Chess();
  state.orient = 'w';
  state.selected = '';
  for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nd4', 'Nxe5', 'Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#']) {
    try { state.game.move(san); } catch { break; }
  }
  const extra = '<p class="proto-progress">You: <button class="proto-link" data-go="opening">Italian</button> · Milo: <button class="proto-link" data-go="opening">…Nd4 trap</button></p>';
  return boardScreen({
    head: '<div class="proto-head"><strong>Free game · Milo wins</strong></div>',
    panel: coachPanel('Checkmate. Taking on e5 let his queen in.',
      btn('return', 'Next', 'primary', 'play') + btn('start', 'New game', 'secondary', 'board'), 'concern', extra),
    status: 'Checkmate',
  });
}

const views = {
  start: startScreen, intro: introScreen, learn: lessonScreen, memory: lessonScreen, complete: completeScreen,
  return: returnScreen, menu: menuScreen, openings: openingsScreen, opening: openingScreen, 'free-end': freeEndScreen,
};
const boardScreens = new Set(['start', 'intro', 'learn', 'memory', 'complete', 'return', 'free-end']);

function render() {
  const onBoard = boardScreens.has(state.screen);
  app.className = onBoard ? 'board-layout' : 'page-layout';
  screenEl.className = onBoard ? 'game-main' : 'full-page';
  screenEl.innerHTML = views[state.screen]();
  const slot = screenEl.querySelector('.coach-portrait-slot');
  coach.mount(slot, slot?.dataset.face);
  document.querySelector('#voice-tool').innerHTML = icon('sound', 20);
  const brand = document.querySelector('.brand');
  brand.textContent = onBoard || state.screen === 'menu' ? 'Chess Openings' : '‹ Board';
  document.querySelector('#proto-bar').innerHTML = '<b>Prototype</b>' + screens.map(([id, label]) => id === '|'
    ? '<span class="sep">·</span>'
    : '<button data-go="' + id + '" aria-current="' + (id === state.screen) + '">' + label + '</button>').join('');
  const tape = document.querySelector('.moves');
  if (tape) tape.scrollLeft = tape.scrollWidth;
}

function go(target) {
  if (target.startsWith('filter:')) { state.filter = target.slice(7); return render(); }
  if (target === 'show-me') { state.showMe = true; state.message = ''; return render(); }
  if (target === 'something-else') { returnPick++; return render(); }
  if (target === 'return-go') target = returnPick % 2 ? 'learn' : 'intro';
  if (target === 'learn') resetLine(false);
  if (target === 'memory') resetLine(true);
  if (target === 'return') state.firstVisit = false;
  state.screen = target;
  render();
  scrollTo(0, 0);
}

document.addEventListener('click', (e) => {
  const sq = e.target.closest('[data-square]');
  if (sq && (state.screen === 'learn' || state.screen === 'memory')) return boardClick(sq.dataset.square);
  const el = e.target.closest('[data-go]');
  if (el) go(el.dataset.go);
});
render();
