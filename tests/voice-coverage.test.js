import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { allCaptions, captionEntries } from '../coach-voice/captions.mjs';
import { addMissing, analyze, catalogClips, defaultCatalog } from '../coach-voice/coverage.mjs';

const catalog = JSON.parse(await readFile(defaultCatalog, 'utf8'));

test('the caption list covers the app’s templates', () => {
  const captions = allCaptions();
  assert.ok(captions.length > 300);
  assert.equal(new Set(captions).size, captions.length);
  for (const text of ['Let’s play the Italian Game.', 'Block, move, or take?', 'Not the line. Try again.',
    'Next up: Italian Game, line 1 of 3.', 'Quick check: London System from memory.']) {
    assert.ok(captions.includes(text), text);
  }
});

// Warns rather than fails: a missing recording still plays in the device voice.
test('voice coverage of every caption (warns below 100%)', (t) => {
  const result = analyze(captionEntries(), catalogClips(catalog));
  const percent = (100 * result.covered / result.captions).toFixed(1);
  t.diagnostic('catalog covers ' + result.covered + '/' + result.captions + ' captions (' + percent + '%)');
  if (result.parts.length) {
    const message = result.unique.length + ' caption parts have no catalog row and use the device voice. ' +
      'Run `node coach-voice/coverage.mjs --list`, or the voice build to add and record them.';
    t.diagnostic(message);
    console.warn('[voice coverage] ' + message);
  }
  assert.ok(result.captions > 0);
});

test('--add-missing reaches full coverage without changing existing rows', () => {
  const copy = structuredClone(catalog);
  const added = addMissing(copy, captionEntries());
  assert.deepEqual(copy.phrases.slice(0, catalog.phrases.length), catalog.phrases);
  assert.equal(copy.phrases.length, catalog.phrases.length + added.length);
  assert.equal(analyze(captionEntries(), catalogClips(copy)).parts.length, 0);
  const ids = new Set();
  for (const row of copy.phrases) {
    assert.match(row.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.ok(!ids.has(row.id), row.id);
    ids.add(row.id);
  }
  for (const row of added) assert.equal(row.group, 'Auto');
  // Stable: the same input produces the same ids, and a second pass adds nothing.
  const again = structuredClone(catalog);
  assert.deepEqual(addMissing(again, captionEntries()).map(row => row.id), added.map(row => row.id));
  assert.equal(addMissing(copy, captionEntries()).length, 0);
});
