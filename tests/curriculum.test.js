import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { lessons } from '../src/repertoire.js';
import { masteryCounts } from '../src/study.js';
import { defaults, preferences, setPref } from '../src/storage.js';
import {
  branches,
  lineOptions,
  positionKey,
  lineData,
  other,
  roundDeck,
  rankBranches,
  completedBranch,
  pathsAt,
  moveReason,
  setupGoal,
  variationAt,
} from '../src/training.js';

test('each list counts up to five unassisted finishes per lesson, including older journey records', () => {
  const finish = {lesson: 'italian', role: 'opening', result: 'complete', assisted: false};
  const attempts = [finish, {...finish, journey: {step: 2}}, {...finish, assisted: true},
    {...finish, result: 'unfinished'}, {...finish, role: 'counter'}, {...finish, lesson: 'london'}];
  assert.deepEqual([...masteryCounts(attempts, 'opening')], [['italian', 2], ['london', 1]]);
  assert.deepEqual([...masteryCounts(attempts, 'counter')], [['italian', 1]]);
  assert.equal(masteryCounts([...attempts, ...attempts, ...attempts], 'opening').get('italian'), 5);
});

test('every study line is legal, annotated and ends on its learner’s move', () => {
  assert.equal(lessons.length, 21);
  assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
  for (const lesson of lessons) {
    assert.ok(lineData(lesson.identify).length);
    assert.ok(lesson.recognitionClues.every((clue) => clue.trim().length > 0));
    assert.ok(new Set(lesson.recognitionClues).size >= 2, lesson.name);
    for (const role of ['opening', 'counter']) {
      const group = branches(lesson, role);
      assert.ok(group.length >= 2);
      assert.equal(new Set(group.map(branch => branch.miniName)).size, group.length);
      for (const branch of group) {
        assert.ok(branch.miniName?.trim() && branch.miniName !== branch.name);
        const routes = lineOptions(branch);
        for (const route of routes) {
          const game = new Chess();
          for (const step of route) {
            assert.equal(positionKey(game), step.before);
            assert.ok(pathsAt(game, [branch]).some((p) => p.step.san === step.san));
            assert.ok(moveReason(lesson, branch, step, route), lesson.name + ' ' + step.san);
            game.move(step.san, { strict: true });
          }
          assert.equal(route.at(-1).color, role === 'opening' ? lesson.color : other(lesson.color));
          assert.equal(route.at(-1).after, routes[0].at(-1).after);
          assert.equal(completedBranch(game, group, branch), branch);
          assert.equal(variationAt(game, lesson, role), branch);
        }
      }
    }
  }
});

test('a shared setup gets a variation name only after the branches diverge', () => {
  const game = new Chess();
  const london = lessons.find(lesson => lesson.id === 'london');
  for (const move of 'd4 d5 Bf4 Nf6 e3'.split(' ')) game.move(move);
  assert.equal(variationAt(game, london, 'opening'), null);
  game.move('Bf5');
  assert.equal(variationAt(game, london, 'opening').miniName, 'Mirror bishops');
});
test('the six-opening starter pool reaches existing default users and respects later selections', (t) => {
  let stored;
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: () => stored, setItem: (_, value) => { stored = value; },
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const four = ['italian', 'london', 'caro', 'sicilian'];
  const six = [...four, 'colle', 'fried-liver'];
  assert.deepEqual(preferences().enabled, six);
  stored = JSON.stringify({ enabled: four, mute: true });
  assert.deepEqual(preferences().enabled, six);
  assert.equal(preferences().mute, true);
  setPref('enabled', four);
  assert.deepEqual(preferences().enabled, four);
  for (const enabled of [[], ['london']]) {
    stored = JSON.stringify({ enabled });
    assert.deepEqual(preferences().enabled, enabled);
  }
});
test('Quick Recognition draws seven distinct targets from default and custom pools', () => {
  for (const enabled of [[], lessons.slice(0, 4).map((l) => l.id), defaults.enabled, lessons.map((l) => l.id)]) {
    for (let i = 0; i < 8; i++) {
      const deck = roundDeck(enabled);
      assert.equal(new Set(deck.map((r) => r.id)).size, 7);
      if (enabled.length <= 7) assert.ok(enabled.every((id) => deck.some((r) => r.id === id)));
      for (const r of deck) {
        assert.equal(new Set(r.options).size, 4);
        assert.ok(r.options.includes(r.id));
        assert.ok(r.moves.length);
        if (r.id === 'queens-gambit-declined') assert.ok(!r.options.includes('queens-gambit'));
      }
    }
  }
});
test('rotation covers all Caro-Kann responses and counts repeated completions once', () => {
  const caro = lessons.find((l) => l.id === 'caro'),
    seen = {},
    chosen = [];
  for (let i = 0; i < 3; i++) {
    const b = rankBranches(caro.opening, [], seen)[0];
    chosen.push(b.id);
    seen[b.id] = 1;
  }
  assert.equal(new Set(chosen).size, 3);
  const initial = new Chess();
  assert.equal(completedBranch(initial, caro.opening, caro.opening[0]), null);
  assert.equal(setupGoal(initial, lessons[1], 'opening', lessons[1].opening[0], 'w', []), false);
});
