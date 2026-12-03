import test from 'node:test';
import assert from 'node:assert/strict';
import { createPhraseIndex, createTakePicker, phraseSequence, tokenize } from '../coach-voice/connect.mjs';

const clips = [
  { id: 'intro-italian', text: 'Let’s play the Italian Game.' },
  { id: 'piece-lets-play-the', text: 'Let’s play the' },
  { id: 'name-italian', text: 'Italian Game.' },
  { id: 'name-london', text: 'London System.' },
  { id: 'choose', text: 'Choose your reply.' },
  { id: 'correct', text: 'Correct!' },
  { id: 'the', text: 'the' },
  { id: 'check', text: 'Block, move, or take?' },
];
const index = createPhraseIndex(clips);
const plan = (text, options) => phraseSequence(text, index, options).map(part => [part.clip?.id ?? null, part.text]);

test('a whole line plays as one clip', () => {
  assert.deepEqual(plan('Let’s play the Italian Game.'), [['intro-italian', 'Let’s play the Italian Game.']]);
});

test('a line can be made of two recorded pieces', () => {
  assert.deepEqual(plan('Let’s play the London System.'), [
    ['piece-lets-play-the', 'Let’s play the'], ['name-london', 'London System.'],
  ]);
});

test('a piece followed by a gap', () => {
  assert.deepEqual(plan('Let’s play the Scotch Game.'), [
    ['piece-lets-play-the', 'Let’s play the'], [null, 'Scotch Game.'],
  ]);
});

test('a gap followed by a piece', () => {
  assert.deepEqual(plan('You’re facing the London System.'), [
    [null, 'You’re facing the'], ['name-london', 'London System.'],
  ]);
});

test('unmatched words between pieces are one gap, and no match at all is one gap', () => {
  assert.deepEqual(plan('Correct! Totally new words here. Choose your reply.'), [
    ['correct', 'Correct!'], [null, 'Totally new words here.'], ['choose', 'Choose your reply.'],
  ]);
  assert.deepEqual(plan('Nothing here is recorded.'), [[null, 'Nothing here is recorded.']]);
  assert.deepEqual(plan(''), []);
});

test('curly and straight apostrophes, case, spacing and punctuation do not matter', () => {
  assert.deepEqual(plan("let's   PLAY the italian game"), [['intro-italian', "let's   PLAY the italian game"]]);
  assert.deepEqual(plan('Block move or take'), [['check', 'Block move or take']]);
});

test('a one-word clip only matches a whole sentence or clause', () => {
  // "the" is recorded but sits inside a clause, so it must not become its own clip.
  assert.deepEqual(plan('Look at the board.'), [[null, 'Look at the board.']]);
  // "Correct!" is bounded by the start of the text and its own punctuation.
  assert.deepEqual(plan('Correct! Choose your reply.'), [['correct', 'Correct!'], ['choose', 'Choose your reply.']]);
  // "Correct" inside a clause does not match.
  assert.deepEqual(plan('Correct answer, choose your reply.'), [[null, 'Correct answer,'], ['choose', 'choose your reply.']]);
  // A dash is a clause boundary too.
  assert.deepEqual(plan('Correct — choose your reply.'), [['correct', 'Correct'], ['choose', 'choose your reply.']]);
});

test('clips match only on word boundaries', () => {
  const words = createPhraseIndex([{ id: 'caro', text: 'Caro' }, { id: 'kann', text: 'Kann defense' }]);
  assert.deepEqual(phraseSequence('Caro-Kann defense.', words).map(part => part.clip?.id ?? null), [null]);
  assert.equal(tokenize('Caro-Kann and Colle–Zukertort')[0].word, 'caro-kann');
  assert.equal(tokenize('Caro-Kann and Colle–Zukertort')[2].word, 'colle-zukertort');
});

test('the longest match wins, and equal matches prefer the clip that ends on punctuation', () => {
  const pieces = createPhraseIndex([
    { id: 'short', text: 'Nicely played' },
    { id: 'punct', text: 'Nicely played.' },
    { id: 'long', text: 'Nicely played. Carry on!' },
  ]);
  assert.deepEqual(phraseSequence('Nicely played. Carry on!', pieces).map(part => part.clip.id), ['long']);
  assert.deepEqual(phraseSequence('Nicely played, friend.', pieces).map(part => part.clip?.id ?? null), ['punct', null]);
});

test('an id plays directly only when its text matches the whole caption', () => {
  assert.deepEqual(plan('Let’s play the Italian Game.', { id: 'intro-italian' }), [['intro-italian', 'Let’s play the Italian Game.']]);
  // The id is a hint: a different caption is matched by text instead.
  assert.deepEqual(plan('Let’s play the London System.', { id: 'intro-italian' }), [
    ['piece-lets-play-the', 'Let’s play the'], ['name-london', 'London System.'],
  ]);
  assert.deepEqual(plan('Choose your reply.', { id: 'missing-id' }), [['choose', 'Choose your reply.']]);
});

test('takes: random version, never the same one twice in a row', () => {
  const takes = createPhraseIndex([
    { id: 'good-eye', text: 'Good eye.' }, { id: 'good-eye~2', text: 'Good eye.' }, { id: 'good-eye~3', text: 'Good eye.' },
  ]);
  const pick = createTakePicker();
  let previous;
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const [part] = phraseSequence('Good eye.', takes, { pick, id: i % 2 ? 'good-eye' : undefined });
    assert.notEqual(part.clip.id, previous);
    previous = part.clip.id;
    seen.add(previous);
  }
  assert.deepEqual([...seen].sort(), ['good-eye', 'good-eye~2', 'good-eye~3']);
});

test('takes: two versions alternate, one version always plays', () => {
  const pick = createTakePicker(() => 0.99);
  const two = [{ id: 'a', text: 'Hi.' }, { id: 'a~2', text: 'Hi.' }];
  assert.deepEqual([pick(two), pick(two), pick(two)].map(clip => clip.id), ['a~2', 'a', 'a~2']);
  const one = [{ id: 'b', text: 'Yo.' }];
  assert.equal(pick(one).id, 'b');
  assert.equal(pick(one).id, 'b');
  // Each text remembers its own last take.
  const other = [{ id: 'c', text: 'Ok.' }, { id: 'c~2', text: 'Ok.' }];
  assert.equal(pick(other).id, 'c~2');
});

test('importing the coach runtime in Node is safe and the dev log stays off', () => {
  assert.equal(typeof globalThis.window, 'undefined');
  assert.equal(globalThis.__missingVoice, undefined);
});
