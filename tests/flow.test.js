import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { lessons } from '../src/repertoire.js';
import { lineData } from '../src/training.js';
import { detectOpenings } from '../src/opening-positions.js';
import { branchForks } from '../src/flow.js';

const boardAt = moves => new Chess(lineData(moves).at(-1).fen);
const ids = game => detectOpenings(game).map(m => m.lesson.id + ':' + m.role);

test('each flow node is recognized from its position without a move history', () => {
  assert.deepEqual(ids(new Chess()), []);
  for (const lesson of lessons) {
    for (const [role, moves] of [['opening', lesson.identify], ['counter', lesson.counterIdentify]]) {
      const id = role === 'counter' && lesson.counterOpeningId
        ? lesson.counterOpeningId + ':opening' : lesson.id + ':' + role;
      assert.ok(ids(boardAt(moves)).includes(id), id);
    }
  }
});

test('recognition pairs both sides across families, transpositions and independent setups', () => {
  assert.deepEqual(ids(boardAt('Nf3 Nf6 e4 Nc6 Bc4 e5')), ['italian:opening', 'italian:counter']);
  assert.deepEqual(ids(boardAt('d4 d5 c4 c6')), ['queens-gambit:opening', 'slav:opening']);
  assert.deepEqual(ids(boardAt('d4 e6 c4 d5')), ['queens-gambit:opening', 'queens-gambit-declined:opening']);
  assert.deepEqual(ids(boardAt('d4 f5 Bf4 Nf6 e3')), ['london:opening', 'dutch:opening']);
  assert.deepEqual(ids(boardAt('e4 c5 Nf3')), ['sicilian:opening']);
  assert.deepEqual(ids(boardAt('e4 c5 c3')), ['sicilian:counter', 'sicilian:opening']);
  assert.deepEqual(ids(boardAt('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5')), ['italian:opening', 'fried-liver:counter']);
});

test('all 99 branch diagrams show the move at the fork', () => {
  let count = 0;
  for (const lesson of lessons) {
    for (const role of ['opening', 'counter']) {
      const forks = branchForks(lesson, role);
      for (const { branch, step, ply } of forks) {
        const moves = branch.moves.split(' ');
        assert.equal(step.san, moves[ply - 1]);
        assert.equal(step.fen, boardAt(moves.slice(0, ply).join(' ')).fen());
        assert.ok(forks.every(other => other.branch === branch ||
          other.branch.moves.split(' ').slice(0, ply).join(' ') !== moves.slice(0, ply).join(' ')));
        count++;
      }
    }
  }
  assert.equal(count, 99);
});
