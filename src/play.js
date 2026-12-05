import { Chess } from 'chess.js';
import { newFreeGame, freeBookMove, freeCoach } from './free-play.js';
import { continuationPlan, laterOpeningBenefit } from './opening-benefit.js';
import { trapLines, trapOnBoard } from './traps.js';
import {
  branches,
  pathsAt,
  openingAnnouncement,
  lessonCaption,
  completedBranch,
  lineData,
  rankBranches,
  roundDeck,
  recognized,
  moveReason,
  positionKey,
  other,
  setupGoal,
  shuffled,
} from './training.js';
import { strategyAt } from './strategy.js';
import { history, exposure, visitBranch, saveDrill, saveRun, nextGuidedReminder, nextRecognitionClue, uid } from './storage.js';
export let drill = null,
  quiz = null;
let timer,
  engine,
  clockTimer,
  serial = 0;
const playerTurns = [];
let signals = { change() {}, tick() {}, voice() {}, stopVoice() {} };
export function handlePlay(callbacks) {
  signals = callbacks;
}
function stopTimers() {
  clearTimeout(timer);
  clearInterval(clockTimer);
  engine?.terminate();
  engine = null;
  serial++;
}
export function leavePlay() {
  if (drill && drill.role !== 'free' && !drill.done) finishDrill('unfinished', false);
  stopTimers();
  playerTurns.length = 0;
  drill = null;
  quiz = null;
  signals.stopVoice();
}
function nextTask(fn, delay) {
  clearTimeout(timer);
  const id = serial;
  timer = setTimeout(() => {
    if (id === serial) fn();
  }, delay);
}
function greetPlayer() {
  const { lesson, role } = drill;
  if (role === 'opening') {
    drill.card = 'Let’s play the ' + lesson.name + '.';
  } else if (role === 'counter' && (!drill.guided || drill.opponentLines) && (!drill.mixed || drill.guided)) {
    drill.card = 'You’re facing the ' + lesson.name + '. Choose your reply.';
  } else if (role === 'counter' && !(drill.mixed && !drill.guided)) {
    const plan = lesson.counterPrompt || 'Try the ' + lesson.counter + '.';
    drill.card = 'Let’s counter the ' + lesson.name + '. ' + plan;
  } else {
    const lines = role === 'counter' || drill.player === 'b'
      ? ['Watch their setup. We’ll look for your counter.', 'Let’s see if you can spot their opening.']
      : ['Let’s play. Get your pieces working together.', 'Let’s get your opening in place.'];
    drill.card = lines[Math.floor(Math.random() * lines.length)];
  }
  drill.announce = true;
  signals.voice(drill.card, undefined, drill.guided && role !== 'free' ? 'opening' : true);
}
function practiceBranch(lesson, role, guided) {
  const group = branches(lesson, role);
  const prior = history('drill').filter(record => record.lesson === lesson.id && record.role === role);
  if (!guided) {
    const completed = prior.filter(record => record.result === 'complete');
    const independent = new Set(completed.filter(record => record.assisted === false && !record.lockIn).map(record => record.branch));
    for (const record of completed) {
      if ((record.assisted || record.lockIn) && !independent.has(record.branch)) {
        const learned = group.find(branch => branch.id === record.branch);
        if (learned) return learned;
      }
    }
  }
  return rankBranches(group, prior, exposure(lesson.id, role))[0];
}
export function startFreePlay(prefs, opponentLesson = null, mixed = false, player = undefined) {
  leavePlay();
  drill = newFreeGame(prefs, opponentLesson ? other(opponentLesson.color) : player, opponentLesson);
  if (opponentLesson) {
    const target = practiceBranch(opponentLesson, 'counter', false);
    if (target) drill.group = [target, ...drill.group.filter(branch => branch !== target)];
    drill.id = uid();
    drill.mixed = mixed;
    drill.assisted = false;
    drill.visits = new Set();
    recordDrill('unfinished');
  }
  if (!opponentLesson && prefs.greeting) {
    // Jimmy's suggestion replaces the usual greeting.
    drill.card = prefs.greeting;
    drill.announce = true;
    signals.voice(drill.card, undefined, true);
  } else if (!opponentLesson) greetPlayer();
  updateOpenBoard();
}
// Free games and completed drills both continue from the live board.
function updateOpenBoard(move) {
  const session = drill;
  const completed = session.result === 'complete' && !session.versusOpening;
  if (move) {
    engine?.terminate();
    engine = null;
    session.last = [move.from, move.to];
    session.selected = '';
    session.message = '';
    if (session.versusOpening && session.result !== 'complete' && move.color === session.player) {
      const branch = completedBranch(session.game, branches(session.lesson, 'counter'));
      if (branch) {
        session.branch = branch;
        trackSeen(branch);
        session.result = 'complete';
        recordDrill('complete');
      }
    }
    session.gameOver = session.game.isGameOver();
    if (session.gameOver && !completed) {
      const earned = session.versusOpening && (session.game.isDraw() || session.game.turn() !== session.player);
      finishDrill(earned ? 'complete' : 'ended');
      return;
    }
    if (session.benefitRemark && session.card === session.benefitRemark) {
      session.card = '';
      session.gesture = 'idle';
    }
    const tip = !completed && trapTip(session);
    if (tip) {
      session.card = tip;
      session.announce = true;
      session.gesture = 'concern';
      signals.voice(tip, undefined, true);
    }
    const cue = !completed && !tip && freeCoach(session, move);
    if (cue) signals.voice(...cue);
    if (!session.gameOver && !cue && !tip) {
      const benefit = laterOpeningBenefit(session, move, completed ? session.lesson : session.recognized);
      if (benefit) {
        session.card = benefit;
        session.announce = true;
        session.gesture = 'approve';
        signals.voice(benefit);
      }
    }
  }
  if (session.result === 'complete' && session.branch && !session.followUp && session.game.turn() === session.player) {
    const text = continuationPlan(session);
    if (text) session.followUp = { fen: session.game.fen(), text };
  }
  signals.change(move);
  // After a finished line Milo carries on after a pause, so the ✓ card has time to land.
  const justFinished = completed && !session.playOn;
  if (!session.question && !session.gameOver && session.game.turn() !== session.player) {
    nextTask(() => {
      const book = !completed && freeBookMove(session);
      if (book) updateOpenBoard(session.game.move(book));
      else engineMove(reply => updateOpenBoard(session.game.move(reply)));
    }, justFinished ? 1500 : 350);
  }
}
// In a free game, Jimmy warns about a known trap once, right when it's on the board.
function trapTip(session) {
  if (session.role !== 'free' && !session.versusOpening) return '';
  const trap = trapOnBoard(session.game, session.player);
  session.trapTips ??= new Set();
  if (!trap || session.trapTips.has(trap.id)) return '';
  session.trapTips.add(trap.id);
  return trap.tip;
}
export function startDrill(lesson, role, prefs, branchId = '', mixed = false) {
  leavePlay();
  const group = branches(lesson, role);
  const openCounter = role === 'counter' && !branchId && !group.length;
  const target =
    group.find((b) => b.id === branchId) || trapLines(lesson, role).find((b) => b.id === branchId) ||
    practiceBranch(lesson, role, prefs.guided);
  drill = {
    id: uid(),
    game: new Chess(),
    lesson,
    role,
    group,
    opponentLines: openCounter ? [...shuffled([...lesson.opening, ...group]), { moves: lesson.identify }] : null,
    branch: target,
    fixed: Boolean(branchId),
    player: role === 'counter' ? other(lesson.color) : lesson.color,
    guided: prefs.guided,
    assisted: prefs.guided,
    lockIn: Boolean(prefs.lockIn),
    misses: 0,
    showMe: false,
    playOn: false,
    strength: prefs.strength,
    selected: '',
    last: [],
    mixed,
    done: false,
    recognized: null,
    visits: new Set(),
    offPly: 0,
    message: '',
    card: '',
    spokeDuringLine: false,
    gesture: 'idle',
    cueKeys: new Set(),
    informed: new Set(),
  };
  greetPlayer();
  updatePractice();
}
function candidates() {
  const d = drill;
  if (!d.branch) return [];
  const source = d.fixed ? [d.branch] : [d.branch, ...d.group.filter((b) => b !== d.branch)];
  return pathsAt(d.game, source);
}
export function hints() {
  if (!drill || drill.done || drill.result === 'complete' || drill.game.turn() !== drill.player) return [];
  const options = candidates();
  // Prefer the assigned branch. Include authored alternate move orders for that branch.
  const chosen = options.filter((path) => path.branch === drill.branch);
  const paths = chosen.length ? chosen : options;
  if (!paths.length && drill.freeHint) return [drill.freeHint];
  return paths.filter((path, index) => paths.findIndex((p) => p.step.san === path.step.san) === index);
}

// Use the same origin filter as the board's highlighted destinations.
export function guidedChoices() {
  if (!drill?.guided) return [];
  return hints().filter(({ step }) => !drill.selected || step.from === drill.selected)
    .map(({ step, line, branch, outside }) => ({
      step, outside,
      reason: outside ? 'This is a legal continuation outside the study line.'
        : moveReason(drill.lesson, branch, step, line),
    }));
}

function explainStrategy(d, move, options) {
  if (d.strategyTurn !== undefined) return;
  let cue;
  if (move?.color === d.player) cue = strategyAt(move.before, d.role, d.lesson, move.san);
  else if (d.guided && d.role === 'counter' && d.game.turn() === d.player &&
      options.some(path => path.step.san === d.lesson.counterMove)) {
    cue = strategyAt(d.game.fen(), 'counter', d.lesson, d.lesson.counterMove);
  }
  if (!cue) return;
  d.strategyTurn = d.game.moveNumber();
  d.card = lessonCaption(d, d.lesson, d.role, cue.text);
  d.announce = true;
  signals.voice(d.card, undefined, 'strategy');
}

function giveGuidedReminder() {
  const d = drill;
  const turn = d.game.moveNumber();
  if (turn % 3 !== 0 || d.strategyTurn === undefined || turn < d.strategyTurn + 2) return;
  const { lesson, role } = d;
  const reminders = lesson.reminders || [];
  const choices = role === 'counter'
    ? [d.branch.why, ...lesson.counterAdvice]
    : [lesson.strengths?.[0], ...reminders, lesson.idea];
  if (role === 'opening' && turn >= 6) choices.unshift(d.branch.why);
  const strategyText = role === 'counter' ? lesson.counterPlan : lesson.strengthNote || lesson.strengths[0];
  const text = nextGuidedReminder(lesson.id + ':' + role, choices.filter(choice => choice !== strategyText));
  if (!text) return;
  d.card = text;
  d.announce = true;
  signals.voice(text, undefined, 'opening');
}
function trackSeen(branch) {
  const d = drill;
  if (d.visits.has(branch.id)) return;
  d.visits.add(branch.id);
  visitBranch(d.lesson.id, d.role, branch.id);
}
function readGesture() {
  const d = drill;
  if (d.game.turn() !== d.player || d.guided) return 'idle';
  const game = d.game;
  const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  let cue = '';
  if (game.isCheck()) cue = 'concern:check';
  else {
    const hanging = game
      .board()
      .flat()
      .filter((p) => p?.color === d.player && p.type !== 'k')
      .find((p) => game.isAttacked(p.square, other(d.player)) && !game.isAttacked(p.square, d.player));
    if (hanging) cue = 'concern:' + hanging.square;
    else {
      const opportunity = game
        .moves({ verbose: true })
        .find(
          (m) =>
            m.san.includes('#') ||
            (m.captured &&
              (value[m.captured] > value[m.piece] || !game.isAttacked(m.to, other(d.player)))),
        );
      if (opportunity) cue = 'anticipation:' + opportunity.to;
    }
  }
  if (!cue || d.cueKeys.has(cue)) return 'idle';
  d.cueKeys.add(cue);
  return cue.split(':')[0];
}
function completionRemark(game, player) {
  if (game.isGameOver()) return 'You’ve got the line. That’s game!';
  const intros = ['You’ve got it. Play on!', 'That’s the line. Keep playing.', 'Nicely played. Carry on!'];
  const benefits = [];
  for (const square of ['d4', 'e4', 'd5', 'e5']) {
    const piece = game.get(square);
    if (piece?.color !== player) continue;
    if (piece.type === 'n') benefits.push('Your knight has a central post on ' + square + '.');
    if (piece.type === 'p') benefits.push('Your ' + square + ' pawn gives you space in the center.');
  }
  const target = player === 'w' ? 'f7' : 'f2';
  if (game.attackers(target, player).some(square => game.get(square).type === 'b')) {
    benefits.push('Your bishop has an eye on ' + target + '.');
  }
  const intro = intros[Math.floor(Math.random() * intros.length)];
  return benefits.length ? intro + ' ' + benefits[Math.floor(Math.random() * benefits.length)] : intro;
}
function positionQuestion(d, move) {
  const { game, player } = d;
  if (d.lesson.id === 'italian' && game.get('f7')?.type === 'p' &&
      game.get('f7').color !== player && game.get('c4')?.type === 'b' && game.attackers('f7', player).includes('c4')) {
    return { prompt: 'Tap the black pawn your bishop on c4 attacks.', squares: ['f7'],
      clue: 'Follow the diagonal from c4 toward the black king.',
      answer: 'Yes! Your bishop on c4 puts pressure on f7.' };
  }
  for (const square of ['e4', 'd4', 'e5', 'd5']) {
    const pawn = game.get(square);
    const defenders = pawn?.color === player && pawn.type === 'p' && game.attackers(square, player);
    if (defenders?.length) return { prompt: 'Tap a piece or pawn that protects your pawn on ' + square + '.',
      squares: defenders, clue: 'Look for a piece that could recapture on ' + square + '.',
      answer: 'Exactly. That defender could recapture on ' + square + '.' };
  }
  const line = lineData(d.branch.moves);
  return { prompt: 'Which square did your last move land on? Tap it on the board.',
    squares: [move.to], clue: 'Look for the piece that moved from ' + move.from + '.',
    answer: 'Yes, ' + move.to + '. ' + moveReason(d.lesson, d.branch, line.at(-1), line) };
}
export function finishQuestion(square) {
  const d = drill;
  if (!d?.question) return;
  if (square && !d.question.squares.includes(square)) {
    d.message = d.question.clue;
    signals.change();
    return;
  }
  d.message = square ? d.question.answer : '';
  d.card = d.message || d.branch.why;
  d.announce = true;
  d.question = null;
  signals.stopVoice();
  if (square) signals.voice(d.card, undefined, true);
  updateOpenBoard();
}
function updatePractice(move) {
  const d = drill;
  const key = positionKey(d.game);
  if (move) {
    engine?.terminate();
    engine = null;
    d.freeHint = null;
    d.last = [move.from, move.to];
    d.selected = '';
    d.message = '';
    const waitingForFirstPlayerMove = move.color !== d.player && d.game.moveNumber() === 1;
    if (!waitingForFirstPlayerMove) {
      d.announce = false;
    }
    const identification = recognized(d.game);
    if (identification) {
      d.recognized = identification;
      if (
        !waitingForFirstPlayerMove && !d.guided && !d.mixed && !d.informed.has(identification.id) &&
        (identification.id === d.lesson.id ? identification.color !== d.player : d.lesson.id === 'fried-liver')
      ) {
        d.card = openingAnnouncement(d, identification);
        d.informed.add(identification.id);
        d.announce = true;
      }
    }
    const done = completedBranch(d.game, d.fixed ? [d.branch] : d.group, d.branch);
    if (done || (!d.branch?.trap && setupGoal(d.game, d.lesson, d.role, d.branch, d.player, d.game.history()))) {
      d.branch = done || d.branch;
      trackSeen(d.branch);
      d.result = 'complete';
      recordDrill('complete');
      if (d.branch.trap) {
        // The trap's lesson is its last move. The line card says why.
        d.card = '';
        d.announce = false;
        d.gesture = 'approve';
        updateOpenBoard(move);
        return;
      }
      if (d.guided && d.role === 'opening') {
        d.question = positionQuestion(d, move);
        d.card = d.question.prompt;
        d.announce = true;
        d.gesture = 'approve';
        signals.stopVoice();
        signals.voice(d.card, undefined, true);
        signals.change(move);
        return;
      }
      d.card = d.role === 'opening' && !d.game.isGameOver() ? openingAnnouncement(d, d.lesson) : completionRemark(d.game, d.player);
      d.announce = true;
      d.gesture = 'approve';
      if (!d.spokeDuringLine) signals.voice(d.card, undefined, true);
      updateOpenBoard(move);
      return;
    }
    if (d.game.isGameOver()) {
      const success = d.opponentLines && (d.game.isDraw() || d.game.turn() !== d.player);
      if (success) d.branch = null;
      finishDrill(success ? 'complete' : 'ended');
      return;
    }
  }
  const options = candidates();
  if (options.length) {
    d.offPly = 0;
    d.departedBy = null;
    if (!options.some((p) => p.branch === d.branch)) d.branch = options[0].branch;
    if (new Set(pathsAt(d.game, d.group).map((p) => p.branch.id)).size === 1) trackSeen(d.branch);
  } else if (move && !d.opponentLines) {
    d.departedBy ??= move.color;
    d.offPly++;
    if (d.offPly >= 5) {
      finishDrill(d.departedBy === d.player ? 'off-line' : 'diverted');
      return;
    }
  }
  // When the learner leaves the taught line, Jimmy can still react to an actual board event.
  if (d.guided && !options.length && !d.spokeDuringLine && move && move.color !== d.player) {
    let remark;
    if (d.game.isCheck()) remark = ['Block, move, or take?', 'their-check-03'];
    else if (move.san.startsWith('O-O')) remark = ['King tucked away. Look at the rook.', 'their-castle-03'];
    else if (move.captured) remark = ['Hmm. Can you take back?', 'their-take-03'];
    if (remark) {
      d.spokeDuringLine = true;
      d.card = remark[0];
      d.announce = true;
      signals.voice(...remark);
    }
  }
  d.gesture = readGesture();
  explainStrategy(d, move, options);
  if (d.guided && options.length && d.game.turn() === d.player) giveGuidedReminder();
  recordDrill('unfinished');
  signals.change(move);
  if (d.game.turn() !== d.player) {
    nextTask(() => opponent(key), 350);
  } else if (d.guided && !options.length) {
    adviseOutsideLine();
  }
}
function engineMove(callback) {
  const d = drill,
    key = positionKey(d.game);
  engine?.terminate();
  const worker = new Worker(new URL('./engine.worker.js', import.meta.url), { type: 'module' });
  engine = worker;
  const apply = (data) => {
    if (engine !== worker || drill !== d || d.done || positionKey(d.game) !== key) return;
    worker.terminate();
    engine = null;
    const move = data?.move || d.game.moves()[0];
    if (move) callback(move);
  };
  worker.onmessage = (e) => apply(e.data);
  worker.onerror = () => apply(null);
  worker.postMessage({
    id: serial,
    fen: d.game.fen(),
    level: { Beginner: '500', Intermediate: '1000', Advanced: '1300' }[d.strength],
  });
}
function adviseOutsideLine() {
  const d = drill;
  engineMove((move) => {
    const position = new Chess(d.game.fen());
    const legal = position.move(move);
    d.freeHint = { step: legal, line: [legal], branch: d.branch, outside: true };
    signals.change();
  });
}
function opponent(key) {
  const d = drill;
  if (!d || d.done || positionKey(d.game) !== key) return;
  const options = candidates();
  const pick = options.find((p) => p.branch === d.branch) || options[0];
  const book = pick?.step.san || (d.opponentLines && freeBookMove(d, d.opponentLines));
  if (book) {
    updatePractice(d.game.move(book));
    return;
  }
  engineMove((move) => updatePractice(d.game.move(move)));
}
export function showMe() {
  const d = drill;
  if (!d || d.versusOpening || d.done || d.result === 'complete' || d.guided) return;
  d.showMe = true;
  d.assisted = true;
  d.message = '';
  recordDrill('unfinished');
  signals.change();
  if (d.game.turn() === d.player && !candidates().length) adviseOutsideLine();
}
export function playOn() {
  const d = drill;
  if (!d || d.result !== 'complete' || d.playOn) return;
  d.playOn = true;
  d.card = '';
  d.message = '';
  d.announce = false;
  updateOpenBoard();
}
export function markStudyViewed() {
  if (!drill || drill.role === 'free') return;
  drill.studied = true;
  if (drill.done || drill.result === 'complete' || drill.assisted) return;
  drill.assisted = true;
  recordDrill('unfinished');
}
function rememberPlayerTurn(d) {
  // The chess board owns its move history. Keep the lesson and coach state for this decision.
  const before = { ...d, selected: '', message: '' };
  for (const key of ['announcedOpenings', 'cueKeys', 'informed']) {
    if (d[key]) before[key] = new Set(d[key]);
  }
  if (d.openingBenefits) before.openingBenefits = structuredClone(d.openingBenefits);
  playerTurns.push(before);
}

export function canTakeBack() {
  return quiz ? !quiz.done && !quiz.locked && quiz.ply > 0 : playerTurns.length > 0;
}

export function takeBack() {
  if (!canTakeBack()) return;
  if (quiz) {
    quiz.game.undo();
    quiz.ply--;
    const last = quiz.game.history({ verbose: true }).at(-1);
    quiz.last = last ? [last.from, last.to] : [];
    nextTask(demoMove, 700);
    signals.change();
    return;
  }
  stopTimers();
  signals.stopVoice();
  const before = playerTurns.pop();
  const { game, player } = before;
  do { game.undo(); } while (game.turn() !== player);
  // Settings and any hints already used apply to the whole attempt.
  const assisted = drill.assisted || Boolean(drill.studied && before.result !== 'complete');
  drill = { ...before, strength: drill.strength, guided: drill.guided,
    assisted, studied: drill.studied };
  if (drill.role !== 'free' && drill.result !== 'complete') recordDrill('unfinished');
  signals.change();
  if (drill.guided && !drill.freeHint && drill.result !== 'complete' && !candidates().length) adviseOutsideLine();
}

export function playSquare(square, promote) {
  const d = drill;
  if (d?.question) return finishQuestion(square);
  if (!d || d.done || d.gameOver || d.game.turn() !== d.player) return;
  const piece = d.game.get(square);
  if (piece?.color === d.player) {
    d.selected = d.selected === square ? '' : square;
    d.message = '';
    signals.change();
    return;
  }
  if (!d.selected) return;
  const moves = d.game.moves({ square: d.selected, verbose: true }).filter((m) => m.to === square);
  if (!moves.length) {
    d.message = 'Choose a legal destination for the selected piece.';
    signals.change();
    return;
  }
  if (moves.length > 1 && !promote) return moves;
  const m = moves.find((item) => !item.promotion || item.promotion === promote);
  if (m) {
    const open = d.role === 'free' || d.versusOpening || d.result === 'complete';
    // Your first move after a finished line keeps the game going.
    if (d.result === 'complete' && !d.versusOpening && d.role !== 'free' && !d.playOn) {
      d.playOn = true;
      d.card = '';
      d.message = '';
    }
    if (!open) {
      const options = candidates();
      if (options.length && !options.some((p) => p.step.san === m.san)) {
        d.selected = '';
        d.misses++;
        if (d.misses >= 2 && !d.guided && !d.showMe) {
          d.showMe = true;
          d.assisted = true;
          recordDrill('unfinished');
          d.message = 'Here it is. Play the highlighted move.';
        } else d.message = 'Not the line. Try again.';
        signals.voice(d.message, undefined, true);
        signals.change();
        return;
      }
      d.misses = 0;
      d.showMe = false;
    }
    rememberPlayerTurn(d);
    if (open) {
      if (d.result === 'complete' && !d.versusOpening) {
        d.announce = false;
        d.gesture = 'idle';
      }
      updateOpenBoard(d.game.move(m.san));
      return;
    }
    const path = candidates().find((p) => p.step.san === m.san);
    if (path) d.branch = path.branch;
    updatePractice(d.game.move(m.san));
  }
}
function recordDrill(result) {
  const d = drill;
  const observed = d.branch && d.visits.has(d.branch.id);
  saveDrill({
    id: d.id,
    date: Date.now(),
    lesson: d.lesson.id,
    role: d.role,
    branch: observed ? d.branch.id : null,
    resumeBranch: d.fixed ? d.branch?.id : '',
    assisted: d.assisted,
    guided: Boolean(d.guided),
    lockIn: Boolean(d.lockIn),
    result,
    plies: d.game.history().length,
  });
}
export function finishDrill(result = 'unfinished', notify = true) {
  const d = drill;
  if (!d || d.done) return;
  stopTimers();
  signals.stopVoice();
  d.done = true;
  d.selected = '';
  if (d.result !== 'complete') {
    d.result = result;
    if (d.role !== 'free') recordDrill(result);
  }
  if (notify) signals.change();
}
export function startRecognition(enabled) {
  leavePlay();
  quiz = {
    id: uid(),
    deck: roundDeck(enabled),
    results: [],
    total: 0,
    index: 0,
    done: false,
    feedback: '',
    locked: false,
  };
  startRound();
}
function startRound() {
  const q = quiz;
  q.game = new Chess();
  q.ply = 0;
  q.locked = false;
  q.feedback = '';
  q.last = [];
  q.started = performance.now();
  demoMove();
  clockTimer = setInterval(() => signals.tick(), 90);
}
function advanceDemo(q) {
  const move = q.game.move(q.deck[q.index].moves[q.ply++]);
  q.last = [move.from, move.to];
  return move;
}
function demoMove() {
  const q = quiz;
  if (!q || q.done || q.locked) return;
  const played = advanceDemo(q);
  const hasMore = q.ply < q.deck[q.index].moves.length;
  signals.change(played, q.ply > 1 && hasMore);
  if (hasMore) nextTask(demoMove, 700);
}
export function guess(id, roundIndex, lessonNames) {
  const q = quiz;
  if (!q || q.done || q.locked || q.index !== roundIndex || !q.deck[q.index].options.includes(id))
    return;
  q.locked = true;
  clearTimeout(timer);
  clearInterval(clockTimer);
  signals.stopVoice();
  const target = q.deck[q.index].id,
    ms = Math.round(performance.now() - q.started),
    correct = id === target;
  q.results.push({ target, guess: id, ms, correct });
  q.total += ms;
  const lesson = lessonNames.get(target);
  q.feedback = (correct ? 'Correct! ' : 'Not quite. ') + 'That’s the ' + lesson.name + '. ' + nextRecognitionClue(lesson);
  while (q.ply < q.deck[q.index].moves.length) advanceDemo(q);
  const finished = q.results.length === q.deck.length;
  if (finished) {
    q.date = Date.now();
    q.score = q.results.filter((r) => r.correct).length;
    saveRun({ id: q.id, date: q.date, score: q.score, total: q.total, results: q.results });
  }
  signals.change();
  const narration = signals.voice(q.feedback, undefined, true);
  const readingMs = Math.max(2500, Math.min(4200, q.feedback.split(/\s+/).length * 220));
  function advance() {
    if (quiz !== q || q.index !== roundIndex || q.done) return;
    clearTimeout(timer);
    signals.stopVoice();
    if (finished) {
      q.done = true;
      signals.change();
    } else {
      q.index++;
      startRound();
    }
  }
  nextTask(() => {
    if (!narration) return advance();
    narration.then(advance);
  }, readingMs);
}
