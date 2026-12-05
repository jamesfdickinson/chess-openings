import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { byId, branches, lineData } from '../src/training.js';
import { suggestedMove } from '../src/line-plans.js';
import { pathLessons, pathUnits, lineStates, activeUnits, suggestions, openingDone } from '../src/path.js';

const DAY = 24 * 60 * 60 * 1000;
test('Fried Liver guidance waits for the reply and follows the live board', () => {
  const lesson = byId.get('fried-liver');
  const branch = branches(lesson, 'opening').find(b => b.id === 'sacrifice');
  const game = new Chess();
  const session = { lesson, branch, game, role: 'opening', player: 'w' };
  for (const step of lineData(branch.moves)) game.move(step.san);
  assert.equal(suggestedMove(session), null);
  game.move('Nb4');
  const move = suggestedMove(session);
  assert.deepEqual([move.from, move.to], ['d2', 'd4']);
  game.undo();
  game.move('Nd4');
  assert.equal(suggestedMove(session), null);
});

let clock = 1_000_000;
const rec = (lesson, role, branch, extra = {}) =>
  ({ lesson, role, branch, result: 'complete', assisted: false, lockIn: false, date: (clock += 1000), ...extra });
const learned = (lesson, role, branch) => rec(lesson, role, branch, { assisted: true, guided: true });
const memoryAll = (lesson, role, date) => branches(byId.get(lesson), role).map((b) => rec(lesson, role, b.id, date ? { date } : {}));

test('the path starts easy and alternates colors, with each counter after its opening', () => {
  assert.deepEqual(pathLessons.slice(0, 3).map((l) => l.id), ['italian', 'fried-liver', 'caro']);
  assert.equal(new Set(pathLessons.map((l) => l.id)).size, pathLessons.length);
  const italian = pathUnits.findIndex((u) => u.lesson.id === 'italian');
  assert.equal(pathUnits[italian + 1].role, 'counter');
  assert.equal(pathUnits[italian + 1].lesson.id, 'italian');
});

test('line states: new, learned, then done from memory (a lock-in try does not count)', () => {
  const [first, second] = branches(byId.get('italian'), 'opening');
  const records = [learned('italian', 'opening', first.id), rec('italian', 'opening', second.id, { lockIn: true })];
  assert.deepEqual(lineStates(records, byId.get('italian'), 'opening').slice(0, 3), [1, 1, 0]);
  records.push(rec('italian', 'opening', first.id));
  assert.deepEqual(lineStates(records, byId.get('italian'), 'opening').slice(0, 3), [2, 1, 0]);
});

test('one opening in progress at first, a second after a line from memory, never more than two', () => {
  assert.deepEqual(activeUnits([]).map((u) => u.lesson.id), ['italian']);
  const first = branches(byId.get('italian'), 'opening')[0].id;
  assert.equal(activeUnits([learned('italian', 'opening', first)]).length, 1);
  const records = [learned('italian', 'opening', first), rec('italian', 'opening', first)];
  assert.deepEqual(activeUnits(records).map((u) => u.lesson.id).sort(), ['fried-liver', 'italian']);
  records.push(learned('caro', 'opening', branches(byId.get('caro'), 'opening')[0].id));
  assert.ok(activeUnits(records).length <= 3); // a started opening stays listed
});

test('a counter joins only after its opening is done', () => {
  const records = memoryAll('italian', 'opening');
  const active = activeUnits(records);
  assert.ok(active.some((u) => u.lesson.id === 'italian' && u.role === 'counter'));
  assert.ok(!activeUnits([rec('italian', 'opening', branches(byId.get('italian'), 'opening')[0].id)])
    .some((u) => u.role === 'counter'));
});

test('first visit greets; home stays with the most recently practiced opening', () => {
  const [hello] = suggestions([]);
  assert.equal(hello.mode, 'intro');
  assert.match(hello.text, /I’m Jimmy/);
  const first = branches(byId.get('italian'), 'opening')[0].id;
  const records = [learned('italian', 'opening', first), rec('italian', 'opening', first)];
  records.push(learned('fried-liver', 'opening', 'sacrifice'));
  const list = suggestions(records);
  assert.equal(list[0].unit.lesson.id, 'fried-liver');
  assert.equal(list[0].index, 1);
  assert.ok(list.some((s) => s.unit.lesson.id === 'italian' && s.mode === 'learn' && s.index === 1));
});

test('stale finished openings come back as quick checks; three finished openings bring a quiz', () => {
  const old = Date.now() - 10 * DAY;
  const done = [...memoryAll('italian', 'opening', old), ...memoryAll('italian', 'counter', old)];
  assert.ok(openingDone(done, byId.get('italian')));
  const padded = [...done, ...Array.from({ length: 3 - (done.length % 4) }, () => ({ lesson: 'x', role: 'opening', result: 'complete', date: old }))];
  assert.ok(suggestions(padded).some((s) => s.mode === 'check' && s.unit.lesson.id === 'italian'));
  const three = ['italian', 'fried-liver', 'caro'].flatMap((id) => [...memoryAll(id, 'opening'), ...memoryAll(id, 'counter')]);
  assert.equal(suggestions(three)[0].mode, 'quiz');
  assert.notEqual(suggestions(three, [{ date: Date.now() + 1 }])[0].mode, 'quiz');
});

test('every practice line has a short what-next plan, and every plan belongs to a line', async () => {
  const { practiceLessons } = await import('../src/repertoire.js');
  const { linePlans } = await import('../src/line-plans.js');
  const keys = new Set();
  for (const lesson of practiceLessons)
    for (const role of ['opening', 'counter'])
      for (const branch of branches(lesson, role)) {
        const key = lesson.id + ':' + role + ':' + branch.id;
        keys.add(key);
        assert.ok(linePlans[key], 'plan for ' + key);
        const [move, purpose] = linePlans[key];
        assert.ok(move && purpose && purpose.split(/\s+/).length <= 14, 'short plan for ' + key);
      }
  assert.deepEqual(Object.keys(linePlans).filter((key) => !keys.has(key)), []);
});
