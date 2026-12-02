import { Chess } from 'chess.js';
import { practiceLessons } from './repertoire.js';
import { byId, lessonCaption, lineData, other, openingAnnouncement, pathsAt, positionKey, shuffled } from './training.js';
import { establishedOpenings } from './opening-positions.js';
import { strategyAt } from './strategy.js';

export function newFreeGame(prefs, player = Math.random() < 0.5 ? 'w' : 'b', opponentLesson = null) {
  const repertoire = practiceLessons.filter(lesson => lesson.color === other(player));
  const enabled = repertoire.filter(lesson => prefs.enabled.includes(lesson.id));
  const lesson = opponentLesson || shuffled(enabled.length ? enabled : repertoire)[0];
  const group = shuffled([...lesson.opening, ...(lesson.counterLines || [])]);
  if (opponentLesson) group.push({ moves: lesson.identify });
  // Black can follow another book line when White's first move rules out the planned defense.
  if (player === 'w' && !opponentLesson) {
    const alternatives = practiceLessons.filter(l => l !== lesson && prefs.enabled.includes(l.id));
    group.push(...shuffled(alternatives.flatMap(l => [...l.opening, ...l.counterLines])));
  }
  return {
    role: opponentLesson ? 'counter' : 'free', versusOpening: Boolean(opponentLesson),
    game: new Chess(), player, strength: prefs.strength,
    lesson, group,
    selected: '', last: [], message: '', card: '', gesture: 'idle', done: false,
    recognized: null, announcedOpenings: new Set(), openingNotePlies: 0, praised: false,
  };
}

// Look for concrete gains even when the player chooses their own defense.
function promisingReply(game, move) {
  if (move.isKingsideCastle() || move.isQueensideCastle()) return true;
  const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
  const safe = !game.isAttacked(move.to, game.turn());
  if (move.captured && (safe || value[move.captured] > value[move.piece])) return true;
  const before = new Chess(move.before);
  if (move.piece !== 'p' && safe && before.isAttacked(move.from, game.turn()) &&
      !before.isAttacked(move.from, move.color)) return true;
  // A supported pawn break that directly challenges the opponent's center.
  return move.piece === 'p' && game.isAttacked(move.to, move.color) &&
    ['d4','e4','d5','e5'].some(square => {
      const pawn = game.get(square);
      return pawn?.color === game.turn() && pawn.type === 'p' && game.attackers(square, move.color).includes(move.to);
    });
}


// Check threats for the side to move.
function hasThreat(game) {
  const legal = game.moves({ verbose: true });
  if (legal.some(move => move.san.endsWith('#'))) return true;
  const trap = lineData(byId.get('fried-liver').identify).at(-1);
  if (positionKey(game) === trap.before) return true;
  const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
  for (const move of legal.filter(m => m.captured && value[m.captured] >= 3)) {
    game.move(move.san);
    const recapture = game.moves({ verbose: true }).some(m => m.to === move.to && m.captured);
    game.undo();
    if (value[move.captured] - (recapture ? value[move.piece] : 0) >= 3) {
      return true;
    }
  }
  return false;
}

export function freeBookMove(session, group = session.group) {
  const { game, lesson } = session;
  if (game.moveNumber() > 12) return null;
  const book = pathsAt(game, group)[0];
  if (book) return book.step.san;
  // System openings can keep developing against different Black move orders.
  const plan = { london: ['d4','Bf4','Nf3','e3','Bd3','O-O'], colle: ['d4','Nf3','e3','Bd3','b3','Bb2','O-O'] }[lesson.id];
  if (!plan || game.isCheck()) return null;
  const played = new Set(game.history().filter((_, i) => i % 2 === 0));
  const legal = game.moves();
  const san = plan.find(candidate => !played.has(candidate) && legal.includes(candidate));
  if (!san) return null;
  game.move(san);
  // Use the normal opponent search if carrying on with the setup drops material.
  const unsafe = hasThreat(game);
  game.undo();
  return unsafe ? null : san;
}

function counterGameReaction(session, move) {
  const { game, player, recognized: opening } = session;
  if (move.color !== player) {
    if (game.isCheck()) {
      session.card = '';
      session.gesture = 'concern';
    }
    return;
  }
  session.card = '';
  session.gesture = 'idle';
  if (hasThreat(game)) {
    session.gesture = 'concern';
    return;
  }
  const bookReply = opening?.counterLines?.length &&
    pathsAt(new Chess(move.before), opening.counterLines).some(path => path.step.san === move.san);
  if (bookReply || promisingReply(game, move)) {
    session.gesture = 'anticipation';
    if (!session.praised) {
      session.praised = true;
      const compliments = ['Nicely played.', 'Good eye.', 'I like that one.'];
      session.card = compliments[Math.floor(Math.random() * compliments.length)];
      return [session.card];
    }
  }
}

function announceOpening(session, opening, move) {
  session.announcedOpenings.add(opening.id);
  const yours = opening.color === session.player;
  const strength = yours && move.color === session.player && strategyAt(move.before, 'opening', opening, move.san);
  session.card = openingAnnouncement(session, opening, strength?.text);
  session.openingNotePlies = 4;
  session.gesture = 'idle';
  session.openingCue = [session.card, (yours ? 'playing-' : 'facing-') + opening.id, 'opening'];
  return session.openingCue;
}

export function freeCoach(session, move) {
  const { game } = session;
  if (session.openingNotePlies > 0 && --session.openingNotePlies === 0) session.card = '';
  const setups = establishedOpenings(game);
  const seen = setups.find(match => match.role === 'opening')?.lesson;
  if (session.role === 'free') {
    const opponent = setups.find(match => match.color !== session.player);
    if (opponent) session.opponentSetup = opponent;
  }
  if (move.color === session.player) {
    const cue = strategyAt(move.before, 'counter', session.versusOpening ? session.lesson : null, move.san) ||
      (!session.versusOpening && session.recognized?.color === move.color &&
        strategyAt(move.before, 'opening', session.recognized, move.san));
    if (cue && !session.explainedStrategies?.has(cue.text)) {
      session.explainedStrategies = new Set(session.explainedStrategies).add(cue.text);
      if (!session.versusOpening && seen && seen.id === cue.lesson.counterOpeningId &&
          !session.announcedOpenings.has(seen.id)) {
        session.recognized = seen;
        return announceOpening(session, seen, move);
      }
      if (!session.openingCue?.[0].endsWith(cue.text)) {
        session.card = lessonCaption(session, cue.lesson, cue.role, cue.text);
        session.openingNotePlies = 2;
        session.gesture = 'approve';
        return [session.card, undefined, 'strategy'];
      }
    }
  }
  if (session.versusOpening) {
    if (seen && seen.color !== session.player) {
      if (!session.mixed) {
        session.recognized = seen;
        if (!session.announcedOpenings.has(seen.id)) return announceOpening(session, seen, move);
      } else session.observed = seen;
    }
    if (session.mixed && move.color !== session.player && game.moveNumber() >= (move.color === 'b' ? 4 : 3))
      session.recognized = session.observed || null;
    return counterGameReaction(session, move);
  }
  if (seen && !session.announcedOpenings.has(seen.id)) {
    session.recognized = seen;
    return announceOpening(session, seen, move);
  }
  session.gesture = 'idle';
  if (!session.openingNotePlies && move.color === session.player) session.card = '';
  if (game.moveNumber() > 13 || game.moveNumber() < 3) return;
  if (move.color !== session.player) {
    if (game.isCheck()) session.gesture = 'concern';
    return;
  }
  if (hasThreat(game)) {
    session.gesture = 'concern';
    return;
  }
  if (!session.recognized) return;
  const lines = session.recognized.color === session.player ? session.recognized.opening : session.recognized.counterLines;
  if (pathsAt(new Chess(move.before), lines).some(path => path.step.san === move.san)) session.gesture = 'approve';
}
