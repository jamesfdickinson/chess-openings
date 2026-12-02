import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { newFreeGame, freeBookMove, freeCoach } from '../src/free-play.js';
import { continuationPlan, laterOpeningBenefit } from '../src/opening-benefit.js';
import { lessons } from '../src/repertoire.js';
import jimmy from '../coach-voice/jimmy/catalog.json' with { type: 'json' };

function playLine(session, moves) {
  for (const san of moves.split(' ')) freeCoach(session, session.game.move(san));
}

test('the accepted Queen’s Gambit plan accounts for Black’s reply before suggesting castling', () => {
  const lesson = lessons.find(lesson => lesson.id === 'queens-gambit');
  const branch = lesson.opening.find(branch => branch.id === 'accepted');
  const game = new Chess();
  const session = { game, player: 'w', lesson, branch, role: 'opening' };
  for (const san of branch.moves.split(' ')) game.move(san);
  assert.equal(continuationPlan(session), '');
  for (const [reply, plan] of [['Bd6', /Castle kingside.*Nc3.*e4/], ['b5', /attacking your bishop/], ['Bb4\u002b', /in check/]]) {
    game.move(reply);
    assert.match(continuationPlan(session), plan);
    game.undo();
  }
});

test('a quiet middlegame turn can credit an opening benefit exactly once', () => {
  const session = newFreeGame({ enabled: ['italian'], strength: 'Intermediate' }, 'w');
  const remarks = [];
  for (const san of 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 O-O O-O c3 d6 Bb3 a6 a3 Ba7 Re1 h6 Nbd2 Re8 Nf1 Be6 Ng3 Qd7'.split(' ')) {
    const move = session.game.move(san);
    if (!freeCoach(session, move)) {
      const text = laterOpeningBenefit(session, move, session.recognized);
      if (text) remarks.push([session.game.moveNumber(), text]);
    }
  }
  assert.deepEqual(remarks, [[12, 'Your king on g1 still has its three-pawn shield from the opening.']]);
});

test('queenside space must date from the opening, still belong to the player, and respect quiet counter mode', () => {
  const opening = lessons.find(lesson => lesson.id === 'sicilian');
  function finish(pawnRank, moves, versusOpening = false) {
    const game = new Chess('4k3/8/' + (pawnRank === 6 ? '2p5/8' : '8/2p5') + '/8/8/8/4K3 w - - 0 8');
    const session = { game, player: 'b', versusOpening };
    const remarks = [];
    for (const san of moves.split(' ')) {
      const text = laterOpeningBenefit(session, game.move(san), opening);
      if (text) remarks.push(text);
    }
    return remarks;
  }
  const quiet = 'Kd2 Kd7 Ke3 Kc6 Kf4 Kd6 Kg5 Ke6 Kh6';
  assert.deepEqual(finish(5, quiet), ['Your opening still gives you queenside space. Your c-pawn covers b4 and d4.']);
  assert.deepEqual(finish(5, quiet, true), []);
  assert.deepEqual(finish(5, 'Kd2 Kd7 Ke3 Kc6 Kf4 c4 Kg5 Kd6 Kh6'), []);
  assert.deepEqual(finish(6, 'Kd2 Kd7 Ke3 Ke6 Kf4 Kd6 Kg5 c5 Kh6'), []);
});

test('Jimmy names the computer’s established London once and leaves the player to reply', () => {
  const session = newFreeGame({enabled:['london'], strength:'Intermediate'}, 'b');
  playLine(session, 'd4 g6 Bf4 Bg7');
  assert.equal(session.recognized, null);
  const cue = freeCoach(session, session.game.move('Nf3'));
  assert.deepEqual(cue, ['They’re playing the London System.', 'facing-london', 'opening']);
  for (const san of ['h6', 'e3', 'a6', 'Bd3'])
    assert.equal(freeCoach(session, session.game.move(san)), undefined);
  assert.equal(session.card, '');
});

test('a loose bishop on e6 prompts only a gesture and the gesture clears after capture', () => {
  const session = newFreeGame({enabled:['italian'], strength:'Intermediate'}, 'b');
  playLine(session, 'e4 e5 Nf3 f6 d4 d6 Bc4 Bd7 h4');
  assert.equal(freeCoach(session, session.game.move('Be6')), undefined);
  assert.equal(session.gesture, 'concern');
  assert.equal(session.card, '');
  assert.equal(freeCoach(session, session.game.move('Bxe6')), undefined);
  assert.equal(session.gesture, 'idle');
  assert.equal(session.card, '');
});

test('Jimmy recognizes the Italian and gestures for a Fried Liver threat or a sound counter', () => {
  for (const [reply, face] of [['Nxd5', 'concern'], ['Na5', 'approve']]) {
    const session = newFreeGame({enabled:['fried-liver'], strength:'Beginner'}, 'b');
    playLine(session, 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5');
    // The Italian is identifiable here; White has not sacrificed on f7 yet.
    assert.equal(session.recognized.id, 'italian');
    freeCoach(session, session.game.move(reply));
    assert.equal(session.gesture, face);
    if (face === 'concern') {
      assert.equal(session.card, '');
      assert.equal(freeBookMove(session), 'Nxf7');
    }
  }
});

test('a system opening adapts to different replies and is recognized on the board', () => {
  const session = newFreeGame({enabled:['london'], strength:'Intermediate'}, 'b');
  playLine(session, 'd4 g6');
  assert.equal(freeBookMove(session), 'Bf4');
  playLine(session, 'Bf4 Bg7');
  assert.equal(session.recognized, null);
  playLine(session, 'Nf3');
  assert.equal(session.recognized.id, 'london');
});

test('Jimmy recognizes the player’s own Black defense when it diverts from the planned Italian', () => {
  const session = newFreeGame({enabled:['italian'], strength:'Advanced'}, 'b');
  playLine(session, 'e4 c5');
  assert.equal(session.recognized.id, 'sicilian');
  assert.ok(session.recognized.strengths.some(tip => session.card === 'You played the Sicilian Defense. ' + tip));
  playLine(session, 'Nf3 d6 d4 cxd4');
  assert.equal(freeBookMove(session), null);
  assert.equal(session.done, false);
});

test('as White, the player hears the defense on Black’s defining move', () => {
  const session = newFreeGame({enabled:['caro'], strength:'Intermediate'}, 'w');
  assert.equal(session.game.turn(), session.player);
  playLine(session, 'e4');
  assert.equal(freeBookMove(session), 'c6');
  assert.equal(session.recognized, null);
  const cue = freeCoach(session, session.game.move('c6'));
  assert.deepEqual(cue, [session.card, 'facing-caro', 'opening']);
  assert.equal(session.recognized.id, 'caro');
  playLine(session, 'd4 d5 e5 Bf5 Nf3');
  assert.equal(session.gesture, 'approve');
});

test('a missed counter never queues a correction after the decision', () => {
  const session = newFreeGame({enabled:['caro'], strength:'Intermediate'}, 'w');
  playLine(session, 'e4 c6 d4 d5 Nc3 dxe4');
  assert.equal(session.card, '');
  assert.equal(session.game.history().at(-1), 'dxe4');
});

test('independent counter practice explains the position only after the learner chooses the reply', () => {
  for (const lesson of lessons) {
    const player = lesson.color === 'w' ? 'b' : 'w';
    for (const branch of lesson.counterLines) {
      const session = newFreeGame({enabled: [], strength: 'Beginner'}, player, lesson);
      session.mixed = true;
      let explained = false;
      for (const san of branch.moves.split(' ')) {
        const move = session.game.move(san);
        const cue = freeCoach(session, move);
        if (!explained && move.color === player && san === lesson.counterMove) {
          assert.deepEqual(cue, [lesson.counterPlan, undefined, 'strategy'], lesson.name);
          explained = true;
        } else {
          assert.notEqual(cue?.[2], 'strategy', lesson.name);
        }
      }
      assert.equal(explained, true, branch.name);
      assert.ok(!session.assisted, 'explaining a move already made preserves independent credit');
    }
  }
});

test('Free Play announces each repertoire opening once from either seat, including named refinements', () => {
  for (const lesson of lessons) {
    for (const player of ['w', 'b']) {
      const session = newFreeGame({ enabled: [], strength: 'Beginner' }, player);
      const announcements = lesson.identify.split(' ').map(san => freeCoach(session, session.game.move(san)))
        .filter(cue => cue?.[2] === 'opening');
      const ids = announcements.map(cue => cue[1]);
      assert.equal(new Set(ids).size, ids.length);
      const prefix = lesson.color === player ? 'playing-' : 'facing-';
      assert.equal(ids.at(-1), prefix + lesson.id);
      assert.ok(announcements.at(-1)[0].includes(lesson.name));
      if (lesson.color !== player) {
        const recorded = jimmy.phrases.find(phrase => phrase.id === prefix + lesson.id);
        assert.equal(announcements.at(-1)[0], recorded.text);
      } else {
        const recorded = jimmy.phrases.find(phrase => phrase.id === prefix + lesson.id);
        assert.match(recorded.text, /^You played /);
        assert.ok([...lesson.strengths, lesson.strengthNote].some(tip => announcements.at(-1)[0] === recorded.text + ' ' + tip));
        for (const tip of lesson.strengths) assert.ok(jimmy.phrases.some(phrase => phrase.text === tip), tip);
      }
      if (lesson.id === 'slav') assert.deepEqual(ids, [
        (player === 'w' ? 'playing-' : 'facing-') + 'queens-gambit', prefix + 'slav']);
    }
  }
});

test('recognizing the Colle setup gives White a plan for the position', (t) => {
  const random = t.mock.method(Math, 'random');
  for (const [draw, plan] of [[0, 'push e4'], [0.99, 'knight on e5']]) {
    random.mock.mockImplementation(() => draw);
    const session = newFreeGame({ enabled: ['colle'], strength: 'Beginner' }, 'w');
    playLine(session, 'd4 d5 e3 g6 Bd3 g5 Nf3 Bg4 b3 Nf6 Nbd2 Nbd7');
    const cue = freeCoach(session, session.game.move('Bb2'));
    assert.equal(cue[1], 'playing-colle');
    assert.ok(cue[0].startsWith('You played the Colle–Zukertort System. '));
    assert.ok(cue[0].includes(plan));
  }
});

test('a late c4 in the Colle leaves the opponent label and the coach in agreement', () => {
  const session = newFreeGame({ enabled: ['colle'], strength: 'Intermediate' }, 'b');
  playLine(session, 'd4 d5 Nf3 c6 e3 e6 Bd3 Nd7 b3 f6 Bb2 Be7 O-O Nh6 c4');
  assert.equal(session.game.fen(), 'r1bqk2r/pp1nb1pp/2p1pp1n/3p4/2PP4/1P1BPN2/PB3PPP/RN1Q1RK1 b kq - 0 8');
  assert.equal(session.recognized.id, 'colle');
  assert.equal(session.opponentSetup.lesson, session.recognized);
  assert.equal(session.opponentSetup.role, 'opening');
  assert.equal(session.opponentSetup.color, 'w');
  playLine(session, 'dxc4 Bxc4');
  assert.equal(session.opponentSetup.lesson.id, 'colle');
});

test('a transposition into an established Italian continuation is announced once', () => {
  const session = newFreeGame({ enabled: ['london'], strength: 'Beginner' }, 'w');
  playLine(session, 'Nf3 Nc6 e4 Nf6 Bc4');
  assert.equal(session.recognized, null);
  const cue = freeCoach(session, session.game.move('e5'));
  assert.equal(cue[1], 'playing-italian');
  for (const san of ['Ng1', 'Ng8', 'Nf3', 'Nf6'])
    assert.notEqual(freeCoach(session, session.game.move(san))?.[2], 'opening');
});

test('a played counter earns its explanation and other replies stay free of hindsight tips', () => {
  const session = newFreeGame({enabled:['italian'], strength:'Intermediate'}, 'b');
  playLine(session, 'e4 e5 Nf3 Nc6 Bc4 Nf6');
  assert.equal(session.gesture, 'approve');
  assert.equal(session.card, session.recognized.counterPlan);
  playLine(session, 'd3 h6');
  assert.equal(session.card, '');
  playLine(session, 'O-O a6');
  assert.equal(session.card, '');
  assert.equal(session.done, false);
});

test('named counter practice announces the computer opening and shows traps through Jimmy’s face', () => {
  const lesson = lessons.find(l => l.id === 'italian');
  const start = () => newFreeGame({enabled: [], strength: 'Beginner'}, 'b', lesson);
  const session = start();
  playLine(session, 'e4 e5 Nf3 Nc6 Bc4');
  assert.equal(session.recognized.id, 'italian');
  assert.equal(session.card, 'They’re playing the Italian Game.');
  playLine(session, 'Bc5 d3 Nf6 O-O');
  const praise = freeCoach(session, session.game.move('O-O'));
  assert.match(praise[0], /^(Nicely played\.|Good eye\.|I like that one\.)$/);
  assert.equal(session.gesture, 'anticipation');
  const trap = start();
  playLine(trap, 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5');
  assert.equal(freeCoach(trap, trap.game.move('Nxd5')), undefined);
  assert.equal(trap.gesture, 'concern');
  assert.equal(trap.card, '');
});
