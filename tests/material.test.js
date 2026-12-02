import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { materialRows } from '../src/ui.js';

const rows = game => materialRows(game, game.history({ verbose: true }));

test('en passant counts the captured pawn and Undo restores both scores', () => {
  const game = new Chess();
  for (const san of ['e4', 'a6', 'e5', 'd5']) game.move(san);
  const before = rows(game);
  game.move('exd6');
  assert.match(rows(game).w, /White captured 1 pawn\. Material \+1/);
  assert.match(rows(game).b, /Black captured no pieces\. Material −1/);
  game.undo();
  assert.deepEqual(rows(game), before);
});

test('a promotion changes the balance and the captured list records the promoted piece', () => {
  const game = new Chess('6kr/6P1/8/8/8/8/8/K7 w - - 0 1');
  game.move('gxh8=N');
  assert.match(rows(game).w, /White captured 1 rook\. Material \+3/);
  game.move('Kxh8');
  assert.match(rows(game).b, /Black captured 1 knight\. Material 0/);
  assert.match(rows(game).w, /White captured 1 rook\. Material 0/);
});
