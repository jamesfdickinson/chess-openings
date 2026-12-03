import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../src/repertoire.js';
import { branches, lineData } from '../src/training.js';
import { drill, handlePlay, startDrill, startFreePlay, playSquare, leavePlay, hints, guidedChoices,
  markStudyViewed, takeBack, showMe, playOn } from '../src/play.js';

test('all 99 named branches are reachable through normal player moves in both roles', (t) => {
  const memory = new Map();
  t.mock.method(globalThis, 'setTimeout', (fn) => {
    pending = fn;
    return 1;
  });
  t.mock.method(globalThis, 'clearTimeout', () => {
    pending = null;
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => memory.get(key) ?? null,
      setItem: (key, value) => memory.set(key, value),
    },
  });
  t.after(() => {
    leavePlay();
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  let pending = null,
    total = 0;
  const comments = [];
  handlePlay({ change() {}, stopVoice() {}, voice: (...args) => comments.push(args), tick() {} });
  for (const lesson of lessons)
    for (const role of ['opening', 'counter'])
      for (const branch of branches(lesson, role)) {
        comments.length = 0;
        startDrill(lesson, role, { guided: true, strength: 'Intermediate' }, branch.id);
        assert.ok(drill.card.includes(lesson.name));
        if (role === 'counter') assert.ok(drill.card.includes(lesson.counterPrompt || lesson.counter));
        if (role === 'opening') assert.deepEqual(comments, [['Let’s play the ' + lesson.name + '.', undefined, 'opening']]);
        const greeting = drill.card;
        const steps = lineData(branch.moves);
        const strategy = role === 'counter' ? lesson.counterPlan : lesson.strengthNote || lesson.strengths[0];
        const keyMove = role === 'counter' ? lesson.counterMove : lesson.strengthMove;
        for (const step of steps) {
          if (drill.result === 'complete') break;
          if (step.color === drill.player) {
            assert.ok(hints().some(h => h.step.san === step.san), lesson.name + ' ' + step.san);
            const before = comments.length;
            playSquare(step.from);
            const choices = guidedChoices();
            const guide = choices.find(choice => choice.step.san === step.san);
            assert.ok(guide?.reason, lesson.name + ' ' + step.san);
            assert.ok(choices.every(choice => choice.step.from === step.from));
            assert.equal(comments.length, before, 'selecting a highlighted piece is silent');
            if (step.san === keyMove && role === 'counter') {
              assert.deepEqual(comments.at(-1), [strategy, undefined, 'strategy']);
            }
            playSquare(step.to);
            if (step.san === keyMove && role === 'opening')
              assert.deepEqual(comments.at(-1), [strategy, undefined, 'strategy']);
          } else {
            assert.ok(pending);
            const fn = pending;
            pending = null;
            fn();
          }
          assert.equal(drill.game.history().at(-1), step.san);
        }
        assert.equal(drill.result, 'complete', lesson.name + ' ' + branch.name);
        assert.equal(drill.done, false);
        assert.equal(drill.gesture, 'approve');
        assert.equal(hints().length, 0);
        assert.equal(drill.branch.id, branch.id);
        assert.equal(comments.filter(c => c[2] === 'strategy').length, 1, lesson.name + ' ' + branch.name);
        assert.ok(comments[0][0].startsWith(greeting));
        if (role === 'opening') {
          const position = drill.game.fen();
          const question = drill.question;
          assert.ok(question.squares.length);
          assert.equal(pending, null, 'the opponent waits while the learner studies the position');
          playSquare(question.squares[0]);
          assert.equal(drill.question, null);
          assert.equal(drill.game.fen(), position, 'answering a question never moves a piece');
          assert.equal(drill.message, question.answer);
        }
        total++;
      }
  assert.equal(total, 99);
});

test('ordinary memory games replay a learned variation from either side', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = { getItem(key) { return this[key] ?? null; }, setItem(key, value) { this[key] = value; } };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  t.after(() => {
    leavePlay();
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const lesson = lessons.find(item => item.id === 'italian');
  const prefs = { guided: false, enabled: [lesson.id], strength: 'Intermediate' };
  for (const [role, id] of [['opening', 'hungarian'], ['counter', 'knight-attack']]) {
    const branch = branches(lesson, role).find(item => item.id === id);
    store.setItem('chess-openings:drill:lesson-' + role, JSON.stringify({
      lesson: lesson.id, role, branch: id, result: 'complete', assisted: true, date: Date.now()
    }));
    if (role === 'opening') startDrill(lesson, role, prefs);
    else startFreePlay(prefs, lesson);
    for (const step of lineData(branch.moves)) {
      if (step.color === drill.player) {
        assert.equal(guidedChoices().length, 0);
        playSquare(step.from);
        playSquare(step.to);
      } else t.mock.timers.tick(350);
      assert.equal(drill.game.history().at(-1), step.san);
    }
    assert.equal(drill.result, 'complete');
    assert.equal(drill.branch.id, id);
  }
});

test('Play counters can face an opening with no counter lesson and credit an unassisted win', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const records = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) },
  });
  t.after(() => {
    leavePlay();
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else delete globalThis.localStorage;
  });
  const lesson = { id: 'test', name: 'Test opening', color: 'w', identify: 'f3',
    opening: [{ moves: 'f3 e5 g4' }] };
  startFreePlay({ enabled: [], strength: 'Beginner' }, lesson);
  t.mock.timers.tick(350);
  assert.deepEqual(drill.game.history(), ['f3']);
  playSquare('e7');
  playSquare('e5');
  t.mock.timers.tick(350);
  assert.deepEqual(drill.game.history(), ['f3','e5','g4']);
  playSquare('d8');
  playSquare('h4');
  const record = JSON.parse(records.get('chess-openings:drill:' + drill.id));
  assert.equal(record.result, 'complete');
  assert.equal(record.assisted, false);
  assert.equal(record.branch, null);
  markStudyViewed();
  const saved = () => JSON.parse(records.get('chess-openings:drill:' + drill.id));
  assert.deepEqual(saved(), record, 'postgame study preserves the earned star');
  takeBack();
  assert.equal(saved().assisted, true, 'replaying the setup after studying it is assisted');
  playSquare('d8');
  playSquare('h4');
  assert.equal(saved().result, 'complete');
  assert.equal(saved().assisted, true);
});

test('strict lessons take back an off-line move, show the move after two misses, and Play on continues', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = { getItem(key) { return this[key] ?? null; }, setItem(key, value) { this[key] = value; } };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  t.after(() => {
    leavePlay();
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const said = [];
  handlePlay({ change() {}, stopVoice() {}, voice: (text) => said.push(text), tick() {} });
  const lesson = lessons.find(item => item.id === 'italian');
  const branch = branches(lesson, 'opening').find(item => item.id === 'piano');
  startDrill(lesson, 'opening', { guided: false, lockIn: true, strength: 'Intermediate' }, branch.id);
  assert.equal(drill.lockIn, true);
  playSquare('a2'); playSquare('a3');
  assert.equal(drill.game.history().length, 0, 'the off-line move is taken back');
  assert.equal(drill.message, 'Not the line. Try again.');
  assert.equal(drill.assisted, false);
  playSquare('a2'); playSquare('a3');
  assert.equal(drill.showMe, true);
  assert.equal(drill.assisted, true, 'two misses mean the run is not from memory');
  assert.equal(hints()[0].step.san, 'e4');
  for (const step of lineData(branch.moves)) {
    if (step.color === drill.player) { playSquare(step.from); playSquare(step.to); }
    else t.mock.timers.tick(350);
    assert.equal(drill.game.history().at(-1), step.san);
  }
  assert.equal(drill.result, 'complete');
  const record = Object.keys(store).filter(k => k.includes(':drill:')).map(k => JSON.parse(store[k])).find(r => r.id === drill.id);
  assert.equal(record.lockIn, true);
  assert.equal(record.assisted, true);
  const plies = drill.game.history().length;
  t.mock.timers.tick(1000);
  assert.equal(drill.game.history().length, plies, 'Milo pauses on a finished line');
  assert.equal(drill.playOn, false, 'the line card stays until you move');

  startDrill(lesson, 'opening', { guided: false, strength: 'Intermediate' }, branch.id);
  showMe();
  assert.equal(drill.showMe, true);
  assert.equal(drill.assisted, true);
  assert.equal(hints()[0].step.san, 'e4');
});

test('a trap line: Milo plays the mistake, you punish it, and it never counts toward the opening', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = { getItem(key) { return this[key] ?? null; }, setItem(key, value) { this[key] = value; } };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: store });
  t.after(() => {
    leavePlay();
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  const { trapLines } = await import('../src/traps.js');
  const { lineStates, trapStates } = await import('../src/path.js');
  handlePlay({ change() {}, stopVoice() {}, voice() {}, tick() {} });
  const lesson = lessons.find(item => item.id === 'queens-gambit-declined');
  const trap = trapLines(lesson, 'opening')[0];
  startDrill(lesson, 'opening', { guided: true, strength: 'Intermediate' }, trap.id);
  assert.equal(drill.branch, trap);
  for (const step of lineData(trap.moves)) {
    if (step.color === drill.player) {
      assert.equal(guidedChoices()[0].step.san, step.san);
      playSquare(step.from); playSquare(step.to);
    } else t.mock.timers.tick(350);
    assert.equal(drill.game.history().at(-1), step.san);
  }
  assert.equal(drill.result, 'complete');
  assert.ok(!drill.question, 'no end question for a trap');
  const records = Object.keys(store).filter(k => k.includes(':drill:')).map(k => JSON.parse(store[k]));
  assert.deepEqual(trapStates(records, lesson, 'opening'), [1]);
  assert.ok(lineStates(records, lesson, 'opening').every(state => state === 0));
});

test('Jimmy spots each trap position for the side that should answer it', async () => {
  const { Chess } = await import('chess.js');
  const { traps, trapOnBoard } = await import('../src/traps.js');
  for (const [key, list] of Object.entries(traps))
    for (const trap of list) {
      const game = new Chess();
      for (const san of trap.moves.split(' ').slice(0, trap.at)) game.move(san);
      const player = game.turn();
      assert.equal(trapOnBoard(game, player), trap, key);
      assert.equal(trapOnBoard(game, player === 'w' ? 'b' : 'w'), null, key);
    }
});
