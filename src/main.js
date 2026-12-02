import './style.css';
import { practiceLessons, practiceBySkill } from './repertoire.js';
import {
  byId,
  shuffled,
  other,
  seatName,
  numbered,
  lineData,
  variationAt,
} from './training.js';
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
  finishDrill,
  finishQuestion,
  revealHint,
  markStudyViewed,
  guidedChoices,
} from './play.js';
import {
  version,
  buildId,
  startPwa,
  safeUpdate,
  releaseState,
  checkUpdates,
  installHelp,
  installApp,
} from './pwa.js';
import { icon, esc, boardHtml, animateMove, button, choice, timeText, pieceNames, materialRows } from './ui.js';
import { connectCoach } from '../coach-voice/connect.mjs';
import coachProfile from './coach-profile.js';
import { openingPicker, progressPage, studyContent, selectStudyMove, runTable, masteryCounts, masteryStars } from './study.js';
import { openingIdentity } from './opening-emblems.js';
import { detectOpenings, establishedOpenings } from './opening-positions.js';
import { flowPage } from './flow.js';

const app = document.querySelector('#app'),
  modal = document.querySelector('#modal');
const pageNames = {
  menu: 'Menu',
  settings: 'Settings',
  flow: 'Opening flow',
  progress: 'Your progress',
};
let page = 'practice',
  mode = 'free',
  preset = null,
  branchId = '',
  flipped = false;
let menuParent = 'practice',
  menuChoice = null;
const picker = { role: preferences().libraryFilter === 'counter' ? 'counter' : 'opening', guided: preferences().guided };
let filter = '',
  flowSelection = '',
  progressTab = 'lines',
  progressLesson = 'italian',
  progressRole = 'opening';
const coach = connectCoach(coachProfile);
let activeVoice, queuedVoice, captionTimer;
let heldCaption = '';
let voiceEnabled = false,
  lastCommentAt = -Infinity,
  pendingAction = null;
const busy = () => Boolean((drill && !drill.done &&
  (drill.role !== 'free' || drill.game.moveNumber() > 1 ||
   (drill.player === 'w' && drill.game.turn() === 'b'))) || (quiz && !quiz.done));
const enabledLessons = (p) => practiceLessons.filter((l) => p.enabled.includes(l.id));
const selection = (p) => byId.get(p.lesson) || enabledLessons(p)[0] || practiceLessons[0];
function visibleCaption(boardText) {
  return drill?.message || activeVoice?.text || boardText || heldCaption;
}
function refreshCaption() {
  const copy = document.querySelector('.coach-copy');
  if (!copy || page !== 'practice' || preferences().hideCoach) return;
  if (copy.querySelector('.move-help') && !drill?.message) return;
  const text = drill?.question ? drill.message || drill.question.prompt : visibleCaption(copy.dataset.caption);
  const opening = drill?.openingCaptions?.get(text);
  const action = drill?.result !== 'complete' && opening && 'details:' + opening;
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
    line.insertAdjacentHTML('afterend', button(action, 'Details', 'coach-details secondary', 'book'));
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
function tool(action, label, symbol) {
  return (
    '<button class="tool" data-act="' +
    action +
    '" aria-label="' +
    label +
    '" title="' +
    label +
    '">' +
    symbol +
    '</button>'
  );
}
function syncHeader() {
  const p = preferences(),
    voice = document.querySelector('#voice-tool'),
    menu = document.querySelector('#menu-tool');
  const voiceLabel = p.mute ? 'Unmute Jimmy' : 'Mute Jimmy';
  voice.title = voiceLabel;
  voice.setAttribute('aria-label', voiceLabel);
  voice.setAttribute('aria-pressed', String(p.mute));
  voice.innerHTML = icon(p.mute ? 'mute' : 'sound', 20);
  const brand = document.querySelector('.brand');
  const onBoard = page === 'practice' || page === 'menu' || (page === 'picker' && !drill && !quiz);
  brand.textContent = onBoard ? 'Chess Openings' : drill || quiz ? '‹ Board' : '‹ Lists';
  brand.setAttribute('aria-label', onBoard ? 'Chess Openings' : drill || quiz ? 'Back to board' : 'Back to lists');
  const back = page === 'menu';
  menu.title = back ? 'Close menu' : 'Open menu';
  menu.setAttribute('aria-label', menu.title);
  menu.dataset.act = back ? 'close-menu' : 'nav:menu';
  menu.innerHTML = back ? icon('x', 20) : '<span class="menu-icon"></span>';
}
function menuPage() {
  const item = (act, label, sym) =>
    '<button class="menu-item" data-act="' +
    act +
    '">' +
    icon(sym, 21) +
    '<strong>' +
    label +
    '</strong></button>';
  const listSection = (mode, label, extra = '') =>
    '<section class="menu-group" aria-labelledby="menu-' + mode + '"><h2 id="menu-' + mode + '">' + label + '</h2>' +
    item('library:' + mode + ':opening', 'Openings', 'book') +
    item('library:' + mode + ':counter', 'Counters', 'shield') + extra + '</section>';
  return (
    '<div class="page-title menu-title"><h1>Menu</h1>' +
    (drill && !drill.done
      ? button('end', drill.role === 'free' || drill.versusOpening ? 'End game' : 'End practice', 'secondary')
      : quiz && !quiz.done ? button('end', 'End run', 'secondary') : '') + '</div><nav class="menu-items" aria-label="Main menu">' +
    listSection('learn', 'Learn') + listSection('play', 'Play', item('session:free', 'Free play', 'board')) +
    '<section class="menu-group" aria-labelledby="menu-quick"><h2 id="menu-quick">Quick mode</h2>' +
    item('session:quick', 'Quick recognition', 'bolt') + '</section><div class="menu-group">' +
    item('flow', 'Opening flow', 'flow') + item('nav:progress', 'Progress', 'chart') +
    item('nav:settings', 'Settings', 'gear') +
    '</div></nav>'
  );
}
function opponentSkill(strength) {
  return '<label class="field">Opponent skill<select id="strength">' +
    ['Beginner', 'Intermediate', 'Advanced'].map(level => choice(level, level, strength === level)).join('') +
    '</select></label>';
}
function settingsPage() {
  const p = preferences();
  const enabledCount = enabledLessons(p).length;
  const poolOpen = !enabledCount || document.querySelector('#random-pool')?.open;
  const pool = '<details id="random-pool" class="panel"' + (poolOpen ? ' open' : '') +
    '><summary>Random practice · ' + enabledCount + ' enabled</summary><p>' +
    (enabledCount ? 'Choose openings for random practice.' : 'Enable an opening to start random practice.') +
    '</p>' + practiceBySkill.map(l => '<label class="setting-row"><span><b>' + esc(l.name) +
      '</b><small>' + esc(l.difficulty) + ' · ' + esc(l.counter) +
      '</small></span><input type="checkbox" data-enable="' + l.id + '" ' +
      (p.enabled.includes(l.id) ? 'checked' : '') + '></label>').join('') + '</details>';
  const toggle = (label, desc, key, on) =>
    '<div class="setting-row"><span><b>' +
    label +
    '</b><small>' +
    desc +
    '</small></span><label class="toggle"><input data-setting="' +
    key +
    '" type="checkbox" ' +
    (on ? 'checked' : '') +
    ' aria-label="' +
    label +
    '"><i></i></label></div>';
  const offline = releaseState.ready
    ? 'Ready offline. All ' + practiceLessons.length + ' lessons are on this device.'
    : !window.isSecureContext
      ? 'Use a trusted HTTPS address to install on a phone.'
      : import.meta.env.DEV
        ? 'Development preview. Offline installation uses the production build.'
        : 'Preparing offline files…';
  return (
    '<div class="page-title"><h1>Settings</h1></div><section class="panel">' +
    opponentSkill(p.strength) + '</section>' + pool + '<section class="panel"><h2>Coach Jimmy</h2>' +
    toggle('Show Jimmy', 'Portrait and reactions during play.', 'coach', !p.hideCoach) +
    toggle('Coach voice', 'Spoken cues and recorded reactions.', 'voice', !p.mute) +
    '</section><section class="panel"><h2>Version & offline play</h2><div class="fact-row"><span>Running version</span><b>v' +
    version +
    '</b></div><div class="fact-row"><span>Build</span><b>' +
    buildId +
    '</b></div>' +
    (releaseState.next ? '<p>Available v' + esc(releaseState.next) + '</p>' : '') +
    '<p id="offline-status">' +
    esc(offline) +
    '</p>' +
    button('updates', 'Check for updates', 'secondary', 'offline') +
    '<p role="status">' +
    esc(releaseState.note) +
    '</p></section><section class="panel" id="install"><h2>Install on this device</h2>' +
    (installHelp()
      ? '<p>' + esc(installHelp()) + '</p>'
      : button('install', 'Install Chess Openings', 'primary', 'offline')) +
    '<a href="./media/credits.txt" target="_blank" rel="noopener">Artwork and audio credits</a></section>'
  );
}
function orientation() {
  const p = preferences(),
    l = drill?.lesson || selection(p);
  const normal =
    quiz || mode === 'quick' || (!drill && p.lesson === 'mixed')
      ? 'w'
      : drill?.player || (mode === 'counter' ? other(l.color) : l.color);
  return flipped ? other(normal) : normal;
}
function coachPanel(text, actions, face = 'idle', extra = '', showGuide = false) {
  const hidden = preferences().hideCoach;
  const caption = showGuide ? drill?.message :
    drill?.question ? drill.message || text : hidden ? text : visibleCaption(text);
  return (
    '<section class="coach-card ' +
    (hidden ? 'no-portrait' : '') +
    '">' +
    (!hidden
      ? '<div class="coach-stage"><div class="coach-portrait-slot" data-face="' +
        esc(face) +
        '"></div><span>' +
        esc(coachProfile.name) +
        '</span></div>'
      : '') +
    '<div class="coach-copy" data-caption="' + esc(text || '') + '">' +
    (caption ? '<p class="speech">' + esc(caption) + '</p>' : '') +
    extra +
    (actions ? '<div class="console-actions">' + actions + '</div>' : '') +
    '</div></section>'
  );
}
function gameBoard(game) {
  const selected = drill?.selected || '',
    recommendations = drill?.guided ? guidedChoices().slice(0, 1).map(h => h.step) : [];
  const legal =
    selected && drill && !drill.done
      ? game.moves({ square: selected, verbose: true }).map((m) => m.to)
      : [];
  const recent = drill?.last || quiz?.last || [];
  return boardHtml(game, orientation(), {
    selected,
    hints: recommendations,
    legal,
    last: recent,
    interactive: Boolean(drill && !drill.done && !drill.gameOver),
  });
}
function lessonButton(lesson, role, guided, branch, label, symbol) {
  const action = ['continue', lesson.id, role, guided ? 'guided' : 'memory', branch || ''].join(':');
  return button(action, esc(label), 'primary', symbol);
}
function freePlaySuggestions(d, prefs) {
  if (prefs.hideCoach || d.role !== 'free' || canTakeBack()) return '';
  const openings = practiceLessons.filter(lesson => lesson.color === d.player);
  const enabled = openings.filter(lesson => prefs.enabled.includes(lesson.id));
  return (enabled.length ? enabled : openings).slice(0, 2).map(lesson =>
    lessonButton(lesson, 'opening', true, '', 'Learn ' + lesson.name, 'book')).join('');
}
function practiceNext(d) {
  if (d.role === 'free') {
    const matches = boardMatches();
    const seen = matches.find(match => match.color === d.player) || matches[0];
    const lesson = seen?.lesson || d.recognized;
    if (!lesson) return button('library:learn:opening', 'Choose an opening', 'primary', 'book');
    const role = seen?.role || 'opening';
    return lessonButton(lesson, role, true, '', 'Practice ' + (role === 'counter' ? lesson.counter : lesson.name), 'board');
  }
  if (d.result !== 'complete')
    return lessonButton(d.lesson, d.role, true, d.branch?.id, 'Practice with Jimmy', 'book');
  if (d.assisted)
    return lessonButton(d.lesson, d.role, false, d.branch?.id, 'Try without help', 'knight');
  return button('library:play:' + d.role, 'Back to list', 'primary', 'list');
}
function resultActions(primary, secondary = '') {
  return '<div class="result-actions">' + primary + secondary + '</div>';
}
function practiceIntro(d) {
  if (d.role === 'free' || canTakeBack() || preferences().hideCoach) return '';
  const text = d.guided
    ? 'Watch Milo’s replies. When you try this line from memory, he’ll play his side again.'
    : 'Milo plays his side of the line. Choose your moves from memory.';
  return '<p class="practice-intro">' + text + '</p>';
}
function planMarkup(d, review = false) {
  if (!d.followUp || (!review && d.followUp.fen !== d.game.fen())) return '';
  const text = '<p>' + esc(d.followUp.text) + '</p>';
  if (!review && preferences().hideCoach)
    return '<details class="continuation-plan"><summary>What next?</summary>' + text + '</details>';
  return '<div class="continuation-plan"><b>' + (review ? 'Plan after the opening' : 'What next?') + '</b>' + text + '</div>';
}
function livePanel() {
  const d = drill;
  if (d.question) return coachPanel(d.question.prompt, button('skip-question', 'Skip question', 'secondary'), 'approve');
  if (d.result === 'complete') {
    const note = d.announce && !preferences().hideCoach ? d.card : '';
    const stars = !d.assisted && d.role !== 'free' ? masteryStars(masteryCounts(history('drill'), d.role).get(d.lesson.id)) : '';
    return coachPanel(d.message || note, practiceNext(d) + tool('summary', 'Summary', icon('list', 16)), d.gesture, stars + planMarkup(d));
  }
  const options = guidedChoices().slice(0, 1);
  const reasons = options.map(({ step, reason }) => {
    const piece = pieceNames[d.game.get(step.from).type];
    const cue = step.san.startsWith('O-O') ? 'Castle ' + (step.san.startsWith('O-O-O') ? 'queenside' : 'kingside') :
      piece[0].toUpperCase() + piece.slice(1) + ' to ' + step.to;
    return '<p><b>' + esc(cue) + '.</b> ' + esc(reason) + '</p>';
  }).join('');
  let guide = '';
  if (options.length) {
    const variation = variationAt(d.game, d.lesson, d.role);
    const name = variation ? '<span class="lesson-variation">' + esc(variation.name) + '</span>' : '';
    guide = preferences().hideCoach
      ? '<details class="move-help"><summary>Why this move?</summary>' + name + reasons + '</details>'
      : '<div class="move-help">' + name + reasons + '</div>';
  }
  return coachPanel(
    d.message || (d.announce && !preferences().hideCoach ? d.card : ''),
    d.guided ? '' : button('hint', 'Hint', 'secondary', 'spark'),
    d.gesture,
    guide + practiceIntro(d),
    Boolean(guide),
  );
}
function finishedDrill() {
  const d = drill;
  const material = materialRows(d.game, d.game.history({ verbose: true }));
  const back = d.done && canTakeBack() ? button('move-back', 'Undo', 'secondary') : '';
  const fact = (label, value) => '<div class="fact-row"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
  const goalName = d.role === 'free' ? '' : d.role === 'counter' ? d.lesson.counter : d.lesson.name;
  const goal = goalName ? fact('Goal', goalName) : '';
  const result = d.role === 'free' ? '' : fact('Result', d.result !== 'complete' ? 'Partial attempt' :
    d.assisted ? 'Assisted completion' : 'Independent completion');
  const positions = boardMatches().map(({ lesson, role }) => role === 'counter' ? lesson.counter : lesson.name);
  const observed = positions.length ? fact('On the board', positions.join(' · ')) :
    d.recognized ? fact('Earlier on the board', d.recognized.name) : '<p class="muted">No opening identified.</p>';
  if (d.role === 'free' || d.versusOpening) {
    const outcome = d.game.isCheckmate() ? (d.game.turn() === d.player ? 'Computer wins' : 'You win') :
      d.game.isDraw() ? 'Draw' : 'Game ended';
    return '<section class="panel review"><h1>' + outcome + '</h1>' +
      goal + observed + result + materialByColor(material) + planMarkup(d, true) + resultActions(practiceNext(d), back) + '</section>';
  }
  const summary = {
    complete: d.branch ? goalName : d.game.isDraw() ? 'Draw' : 'You win',
    unfinished: 'Practice ended',
    'off-line': 'Outside the lesson',
    diverted: 'Opponent diverted',
    ended: d.opponentLines && d.game.isCheckmate() ? 'Checkmate' : 'Game ended',
  }[d.result];
  return (
    '<section class="panel review"><div class="kicker">Session review</div><h1>' +
    esc(summary) +
    '</h1>' + (summary === goalName ? '' : goal) + observed + result + materialByColor(material) +
    planMarkup(d, true) + resultActions(practiceNext(d), back) +
    (d.branch && (!d.opponentLines || d.result === 'complete')
      ? '<p><b>' + esc(d.branch.miniName) + '</b><span class="variation-reference">' + esc(d.branch.name) +
        '</span></p><p>' + esc(d.branch.why) + '</p>' : '') +
    (d.recognized
      ? fact(d.recognized.name + ' book moves', numbered(lineData(d.recognized.identify))) : '') +
    '</section>'
  );
}
function finishedRun() {
  const missed = quiz.results.find(round => !round.correct);
  const lesson = missed && byId.get(missed.target);
  const next = lesson ? lessonButton(lesson, 'opening', true, '', 'Practice ' + lesson.name, 'book') :
    button('start', 'Race the clock again', 'primary', 'clock');
  return (
    '<section class="panel review"><div class="kicker">Run complete</div><h1>Your results</h1><div class="score-pair"><div><b>' +
    quiz.score +
    '/7</b><span>Recognized</span></div><div><b>' +
    timeText(quiz.total) +
    '</b><span>Finish time</span></div></div>' +
    resultActions(next) +
    '<details class="round-review"><summary>Round details</summary>' + runTable(quiz) + '</details></section>'
  );
}
function hiddenGoal() {
  return drill?.mixed && !drill.guided && drill.result !== 'complete';
}
function lessonGoal() {
  if (quiz || drill?.role === 'free' || hiddenGoal()) return null;
  if (drill) return drill.lesson;
  const p = preferences();
  return mode === 'quick' || mode === 'free' || p.lesson === 'mixed' ? null : selection(p);
}
function boardRole(lesson) {
  if (drill?.versusOpening && lesson !== drill.lesson) return 'opening';
  return (drill?.role || mode) === 'counter' ? 'counter' : 'opening';
}
function boardMatches() {
  if (!drill || quiz) return [];
  if (drill.role !== 'free') return detectOpenings(drill.game);
  const setups = establishedOpenings(drill.game);
  return ['w', 'b'].map(color => setups.find(match => match.color === color) ||
    (drill.opponentSetup?.color === color ? drill.opponentSetup : null)).filter(Boolean);
}
function detailLink(action, label, content, className = 'opening-link') {
  const description = esc(label + ' details');
  return '<button class="' + className + '" data-act="' + action + '" aria-haspopup="dialog" aria-label="' +
    description + '" title="' + description + '">' + content + icon('chevron', 13) + '</button>';
}
const opponentName = 'Milo';
function materialByColor(material) {
  return '<div class="material-by-color">' + ['w', 'b'].map(color =>
    '<div><span>' + seatName(color) + '</span>' + material[color] + '</div>').join('') + '</div>';
}
function boardHeading(fallback, material) {
  if (!drill) return '<strong>' + esc(fallback) + '</strong>' + materialByColor(material);
  const goal = lessonGoal();
  const mystery = hiddenGoal();
  const free = drill.role === 'free';
  const matches = mystery || free ? [] : boardMatches();
  const sides = ['w', 'b'].map(color => {
    const you = color === drill.player;
    const opponent = drill.opponentSetup;
    const match = free && !you ? opponent : matches.find(entry => entry.color === color);
    const target = you && goal;
    const reached = target && (match?.lesson === goal && match.role === drill.role ||
      drill.role === 'counter' && match?.lesson.id === goal.counterOpeningId && match?.role === 'opening');
    const lesson = target || match?.lesson;
    const role = target ? drill.role : match?.role;
    const name = lesson ? openingIdentity(lesson, role).name : mystery && you ? fallback : 'Free play';
    const label = target && !reached && drill.result !== 'complete' ? 'Learning ' : '';
    const identity = '<span class="side-name"><i aria-hidden="true" class="disc ' + color + '"></i>' +
      (you ? 'You · ' + seatName(color) : opponentName + ' · ' + esc(drill.strength)) + '</span>';
    if (free && you && opponent) {
      const facingOpening = opponent.role === 'opening';
      const reply = facingOpening ? 'counter' : 'opening';
      const advice = facingOpening ? 'Counter ideas' : 'Your opening plan';
      return '<div class="board-side" data-color="' + color + '">' + identity +
        detailLink('details:' + opponent.lesson.id + ':' + reply, advice, esc(advice)) + material[color] + '</div>';
    }
    const style = '<strong>' + esc(label + name) + '</strong>';
    const action = lesson ? 'details:' + lesson.id + ':' + role : mystery && you ? 'details' : '';
    const description = seatName(color) + ' · ' + (you ? 'You' : opponentName + ' · ' + drill.strength) + ' · ' + label + name;
    return '<div class="board-side" data-color="' + color + '">' + identity +
      (action ? detailLink(action, description, style) : style) + material[color] + '</div>';
  });
  return '<div class="board-heading">' + sides.join('') + '</div>';
}
function recentMoves(moves) {
  const offset = Math.max(0, (Math.ceil(moves.length / 2) - 2) * 2);
  return numbered(moves.slice(offset), offset) || 'Starting position';
}
function practicePage() {
  const p = preferences();
  if (drill?.done) return finishedDrill();
  if (quiz?.done) return finishedRun();
  const game = drill?.game || quiz.game;
  let title, status, consolePanel;
  if (quiz) {
    title = quiz.locked ? 'Round complete' : quiz.ply === quiz.deck[quiz.index].moves.length ? 'Your guess' : 'Recognition';
    status =
      '<span>Round ' +
      (quiz.index + 1) +
      '/7</span> <b id="timer">' +
      timeText(quiz.total + (quiz.locked ? 0 : performance.now() - quiz.started)) +
      '</b>';
    const answers =
      '<div class="answers">' +
      quiz.deck[quiz.index].options
        .map((id) => button('guess:' + quiz.index + ':' + id, esc(byId.get(id).name), 'answer'))
        .join('') +
      '</div>';
    consolePanel = coachPanel(
      quiz.feedback || 'Which opening is this?',
      '',
      quiz.locked && quiz.results.at(-1)?.correct ? 'approve' : 'idle',
      quiz.locked ? '' : answers,
    );
  } else if (drill) {
    title = drill.role === 'free' ? 'Free play' : 'Mystery opening';
    status =
      '<span class="turn-label">' +
      (drill.question ? 'Your answer' : drill.gameOver ? (game.isCheckmate() ? 'Checkmate' : 'Draw') :
        game.turn() === drill.player ? 'Your move' : opponentName + '’s move') +
      '</span>';
    consolePanel = (drill.role === 'free' || drill.versusOpening) && drill.result !== 'complete'
      ? coachPanel(drill.message || (!p.hideCoach ? drill.card : ''), freePlaySuggestions(drill, p), drill.gesture, practiceIntro(drill))
      : livePanel();
  }
  const moves = game.history({ verbose: true }),
    seat = seatName(orientation());
  return (
    '<div class="game-screen ' + (quiz ? 'quiz-screen' : '') +
    '"><section class="play-area"><div class="player-row">' + boardHeading(title, materialRows(game, moves)) +
    '</div><div class="board-space"><div id="live-board">' +
    gameBoard(game) +
    '</div></div><div class="board-strip"><span class="status">' + status + '</span>' +
    '<button class="moves" data-act="history" aria-label="Full move history">' + esc(recentMoves(moves)) + '</button>' +
    (!drill ? '' : '<button data-act="move-back" title="Undo your last move"' +
      (canTakeBack() ? '' : ' disabled') + '>Undo</button>') +
    '<button data-act="flip" aria-label="Flip board" title="Flip board (' + seat + ' at bottom)">' +
    icon('flip', 15) + '</button></div></section>' +
    consolePanel +
    '</div>'
  );
}
function showDialog(title, html, type = 'generic') {
  modal.className = type;
  modal.setAttribute('aria-label', title);
  modal.innerHTML =
    '<div class="modal-head"><span>' +
    esc(title) +
    '</span>' +
    tool('close', 'Close', icon('x')) +
    '</div><div class="modal-body">' +
    html +
    '</div>';
  if (!modal.open) modal.showModal();
}
function closeDialog() {
  if (modal.open) modal.close();
  modal.replaceChildren();
}
function confirmLeave(fn) {
  if (!busy() || drill?.role === 'free' || drill?.versusOpening || drill?.result === 'complete') {
    fn();
    return;
  }
  pendingAction = fn;
  showDialog(
    'End current session?',
    '<h2>End this ' + (quiz ? 'run' : 'drill') + '?</h2><p>' +
      (quiz
        ? 'Only completed seven-round runs appear in history.'
        : 'Your practice so far will count as an unfinished attempt.') +
      '</p><div class="actions">' +
      button('close', 'Keep playing', 'secondary') +
      button('confirm', 'End session', 'primary') +
      '</div>',
  );
}
function go(next) {
  closeDialog();
  stopVoice();
  page = next === 'practice' && !drill && !quiz ? 'picker' : next;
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
    const choice = menuChoice;
    menuChoice = null;
    page = menuParent;
    render();
    if (choice && choice !== 'close-menu') act(choice);
    else document.querySelector('#menu-tool').focus({ preventScroll: true });
  }
});
function controlsForPage() {
  if (page === 'menu') return menuPage();
  if (page === 'picker') return openingPicker(picker, filter);
  if (page === 'settings') return settingsPage();
  if (page === 'flow') return flowPage(boardMatches(), flowSelection, drill?.game, lessonGoal());
  return progressPage(progressTab, progressLesson, progressRole);
}
function render(move, boardOnly = false) {
  if (boardOnly && quiz && !quiz.done) {
    if (page !== 'practice') return;
    const el = document.querySelector('#live-board');
    if (el) {
      el.innerHTML = gameBoard(quiz.game);
      const moves = quiz.game.history({ verbose: true });
      const material = document.querySelector('.player-row .material-by-color');
      if (material) material.outerHTML = materialByColor(materialRows(quiz.game, moves));
      const tape = document.querySelector('.moves');
      if (tape) {
        tape.textContent = recentMoves(moves);
        tape.scrollLeft = tape.scrollWidth;
      }
      animateMove(move, orientation());
    }
    return;
  }
  const gameLayout = page === 'practice' && (drill || quiz) && !drill?.done && !quiz?.done;
  app.className = gameLayout ? 'board-layout' : 'page-layout';
  syncHeader();
  const screen = document.querySelector('#screen');
  const focusedAction = document.activeElement?.dataset.act;
  const previousCopy = screen.querySelector('.coach-copy');
  const readingOffset = previousCopy?.scrollTop;
  const previousCaption = readingOffset ? previousCopy.querySelector('.speech')?.textContent : '';
  screen.className = gameLayout ? 'game-main' : 'full-page';
  screen.innerHTML = page === 'practice' ? practicePage() : controlsForPage();
  if (gameLayout) refreshCaption();
  if (focusedAction === 'move-back') screen.querySelector('[data-act="move-back"]:enabled')?.focus({ preventScroll: true });
  if (readingOffset && previousCaption && screen.querySelector('.speech')?.textContent === previousCaption)
    screen.querySelector('.coach-copy').scrollTop = readingOffset;
  const portraitSlot = screen.querySelector('.coach-portrait-slot');
  coach.mount(portraitSlot, portraitSlot?.dataset.face);
  if (move && page === 'practice') animateMove(move, orientation());
  if (!busy()) setTimeout(safeUpdate, 500);
  const tape = document.querySelector('.moves');
  if (tape) tape.scrollLeft = tape.scrollWidth;
  const title = page === 'picker' ? screen.querySelector('h1').textContent : pageNames[page];
  document.title = 'Chess Openings · ' + (title || 'Practice board');
}
function start() {
  const p = preferences();
  const selected = preset?.lesson ?? p.lesson;
  const mixed = selected === 'mixed';
  if ((mode === 'counter' || mode === 'opening') && mixed && !enabledLessons(p).length) {
    go('settings');
    return;
  }
  closeDialog();
  page = 'practice';
  flipped = false;
  scrollTo(0, 0);
  if (mode === 'free') {
    startFreePlay(p);
    return;
  }
  if (mode === 'quick') {
    startRecognition(p.enabled);
    return;
  }
  const l = mixed ? shuffled(enabledLessons(p))[0] : byId.get(selected) || selection(p);
  const mystery = mixed && mode === 'counter';
  if (mode === 'counter' && preset?.guided === false && !branchId) {
    startFreePlay(p, l, mixed);
    return;
  }
  startDrill(l, mode, { ...p, guided: preset?.guided ?? p.guided }, branchId, mystery);
}
let lastGuessAt = -Infinity,
  lastPoint = [];
function act(value, event) {
  const [cmd, arg, b, c, branch] = value.split(':');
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
  if (cmd === 'study-move') {
    selectStudyMove(event.target.closest('button'), Number(arg));
    return;
  }
  if (cmd === 'flow-jump') {
    if (!document.getElementById('flow-' + arg + '-' + b)) {
      flowSelection = boardMatches().some(m => m.lesson.id === arg) ? '' : arg;
      render();
    }
    const node = document.getElementById('flow-' + arg + '-' + b);
    node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: 'start' });
    return;
  }
  if (cmd === 'history') {
    const moves = (drill || quiz).game.history();
    showDialog('Move history', '<p class="notation">' + esc(numbered(moves) || 'Starting position') + '</p>');
    return;
  }
  if (cmd === 'skip-question') { finishQuestion(); return; }
  if (cmd === 'move-back') {
    takeBack();
    return;
  }
  if (cmd === 'browse-lessons') {
    picker.browsing = !picker.browsing;
    filter = '';
    render();
    document.querySelector('[data-act="browse-lessons"]').focus();
    return;
  }
  if (cmd === 'library') {
    picker.browsing = false;
    picker.guided = arg === 'learn';
    picker.role = b;
    setPref('libraryFilter', picker.role);
    setPref('guided', picker.guided);
    filter = '';
    go('picker');
    return;
  }
  if (cmd === 'continue') {
    mode = b;
    picker.guided = c === 'guided';
    picker.role = b;
    setPref('libraryFilter', picker.role);
    setPref('guided', picker.guided);
    preset = { role: mode, guided: picker.guided, lesson: arg };
    branchId = branch || '';
    start();
    return;
  }
  if (cmd === 'pick' || cmd === 'session') {
    if (arg === 'free' && drill?.role === 'free' && !drill.done) {
      go('practice');
      return;
    }
    if (cmd === 'pick' && arg === 'random' && !enabledLessons(preferences()).length) {
      go('settings');
      return;
    }
    confirmLeave(() => {
      preset = cmd === 'pick' ? { guided: picker.guided, role: picker.role,
        lesson: arg === 'random' ? 'mixed' : arg } : null;
      mode = preset?.role ?? arg;
      branchId = cmd === 'pick' ? b || '' : '';
      lastGuessAt = -Infinity;
      start();
    });
    return;
  }
  if (cmd === 'guess') {
    const now = performance.now(),
      x = event.clientX,
      y = event.clientY;
    if (
      event.detail > 1 ||
      (now - lastGuessAt < 300 && Math.hypot(x - lastPoint[0], y - lastPoint[1]) < 10)
    )
      return;
    lastGuessAt = now;
    lastPoint = [x, y];
    guess(b, Number(arg), byId);
    return;
  }
  if (cmd === 'nav') {
    go(arg);
    return;
  }
  if (cmd === 'install') {
    installApp().then(() => {
      if (page === 'settings') render();
    });
    return;
  }
  if (cmd === 'updates') {
    if (!releaseState.ready && (import.meta.env.DEV || !window.isSecureContext))
      releaseState.note = 'Update checks are available in the production build over HTTPS or localhost.';
    checkUpdates(true);
    render();
    return;
  }
  if (cmd === 'close') {
    closeDialog();
    return;
  }
  if (cmd === 'confirm') {
    closeDialog();
    const action = pendingAction;
    pendingAction = null;
    action?.();
    return;
  }
  if (cmd === 'print') {
    window.print();
    return;
  }
  if (cmd === 'details' || cmd === 'study' || cmd === 'flow') {
    if (drill && drill.role !== 'free' && !drill.done &&
        drill.result !== 'complete' && !drill.assisted) {
      pendingAction = () => {
        markStudyViewed();
        act(value, event);
      };
      showDialog('View setup steps?', '<p>Viewing the ' + (cmd === 'flow' ? 'flow' : 'steps') + ' makes this attempt assisted. ' +
        'Only a setup completed from memory earns a star.</p><div class="actions">' +
        button('nav:practice', 'Keep playing', 'secondary') +
        button('confirm', cmd === 'flow' ? 'View flow' : 'View steps', 'primary', cmd === 'flow' ? 'flow' : 'book') + '</div>');
      return;
    }
    markStudyViewed();
    if (cmd === 'flow') {
      flowSelection = arg || '';
      go('flow');
      return;
    }
    const lesson = byId.get(arg) || lessonGoal() || drill?.lesson;
    if (!lesson) return;
    const role = cmd === 'details' ? b || boardRole(lesson) : b;
    const branch = cmd === 'details' && drill ? (drill.fixed && drill.lesson === lesson && drill.role === role
      ? drill.branch.id : variationAt(drill.game, lesson, role)?.id) : undefined;
    showDialog('Opening study sheet', studyContent(lesson, role, branch, page === 'picker' ? picker : undefined), 'study');
    return;
  }
  if (cmd === 'summary' && drill?.result === 'complete') {
    showDialog('Summary', finishedDrill());
    return;
  }
  if (cmd === 'start') {
    lastGuessAt = -Infinity;
    start();
    return;
  }
  if (cmd === 'end') {
    if (quiz)
      confirmLeave(() => {
        leavePlay();
        go('practice');
      });
    else {
      finishDrill('unfinished', false);
      go('practice');
    }
    return;
  }
  if (cmd === 'hint') {
    revealHint();
    return;
  }
  if (cmd === 'flip') {
    flipped = !flipped;
    render();
    return;
  }
  if (cmd === 'mute') {
    const muted = !preferences().mute;
    const caption = activeVoice?.text || heldCaption;
    setPref('mute', muted);
    stopVoice();
    if (muted && caption) holdCaption(caption);
    render();
    return;
  }
  if (cmd === 'progress') {
    progressTab = arg;
    render();
    return;
  }
  if (cmd === 'drill-line') {
    confirmLeave(() => {
      preset = { lesson: arg, role: b, guided: picker.guided };
      mode = b;
      branchId = c;
      start();
    });
    return;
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
  if (action) {
    act(action.dataset.act, e);
    return;
  }
  if (e.target === modal) {
    closeDialog();
    return;
  }
  const square = e.target.closest('button[data-square]');
  if (square) {
    if (firstInteraction && drill?.card && drill.game.moveNumber() === 1) {
      if (drill.openingCue?.[0] === drill.card) speak(...drill.openingCue);
      else speak(drill.card, null, true);
    }
    const to = square.dataset.square,
      moves = playSquare(to);
    if (moves)
      showDialog(
        'Pawn promotion',
        '<h2>Promote your pawn</h2><div class="actions">' +
          moves
            .map((m) =>
              button(
                'promotion:' + to + ':' + m.promotion,
                { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[m.promotion],
              ),
            )
            .join('') +
          '</div>',
      );
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'library-search') return;
  if (el.id === 'strength') {
    setPref('strength', el.value);
    if (drill && !drill.done) drill.strength = el.value;
    return;
  }
  if (el.id === 'flow-lesson') flowSelection = el.value;
  if (el.id === 'progress-role') progressRole = el.value;
  if (el.id === 'progress-lesson') progressLesson = el.value;
  if (el.dataset.enable) {
    const p = preferences(),
      enabled = p.enabled.filter((id) => id !== el.dataset.enable);
    if (el.checked) enabled.push(el.dataset.enable);
    setPref('enabled', enabled);
  }
  if (el.dataset.setting) {
    setPref(el.dataset.setting === 'voice' ? 'mute' : 'hideCoach', !el.checked);
    stopVoice();
  }
  render();
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'library-search') return;
  filter = e.target.value;
  const pos = e.target.selectionStart;
  render();
  const input = document.querySelector('#library-search');
  input.focus();
  input.setSelectionRange(pos, pos);
});
handlePlay({
  change: (move, onlyBoard) => {
    if (page === 'practice' || (page === 'flow' && drill && move)) render(move, onlyBoard);
  },
  tick: () => {
    const el = document.querySelector('#timer');
    if (el && quiz) el.textContent = timeText(quiz.total + performance.now() - quiz.started);
  },
  voice: speak,
  stopVoice,
});
window.addEventListener('storage', () => {
  if (!busy()) render();
});
start();
if (window.history.state?.chessOpeningsMenu) showMenu();
startPwa(busy, () => {
  if (page === 'settings') render();
});
