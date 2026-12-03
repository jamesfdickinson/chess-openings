// Voice coverage: which parts of the app's captions would fall back to the device voice?
//
//   node coach-voice/coverage.mjs                 report only, changes nothing
//   node coach-voice/coverage.mjs --add-missing   append a catalog row for each uncovered part
//
// Options: --catalog <catalog.json>  --pack <pack.json>  --list (print every uncovered part)
//          --strict (exit 1 when anything is uncovered)
//
// Every caption comes from captions.mjs and runs through the runtime matcher in connect.mjs.
// Two numbers are reported:
//   catalog  matched against catalog.json text, so rows that are written but not voiced yet count
//            as covered ("to be built"). This is the number voice:check and --add-missing work on.
//   pack     matched against the clips that exist in pack.json, i.e. what the browser plays in
//            Jimmy's voice today. Only a voice build (build.mjs) moves this number.
import { createHash, randomUUID } from 'node:crypto';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPhraseIndex, normalize, phraseSegments, tokenize } from './connect.mjs';
import { captionEntries } from './captions.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const defaultCatalog = join(here, 'jimmy', 'catalog.json');
export const defaultPack = join(here, 'jimmy', 'pack', 'pack.json');

// Match each caption; collect the parts that have no clip.
export function analyze(entries, clips) {
  const index = createPhraseIndex(clips);
  const parts = [];
  let covered = 0;
  for (const { text, source } of entries) {
    const gaps = phraseSegments(text, index).filter(segment => !segment.entry);
    if (!gaps.length) covered++;
    for (const gap of gaps) parts.push({ text: gap.text, caption: text, source });
  }
  const unique = new Map();
  for (const part of parts) {
    const key = normalize(part.text);
    const seen = unique.get(key) || unique.set(key, { text: part.text, count: 0, caption: part.caption, source: part.source }).get(key);
    seen.count++;
  }
  return { captions: entries.length, covered, parts, unique: [...unique.values()].sort((a, b) => b.count - a.count) };
}

// Catalog rows are clips without audio here: one virtual clip per row (takes share the text).
export const catalogClips = catalog => catalog.phrases.map(({ id, text }) => ({ id, text }));

function slice(text, tokens, from, to) {
  const last = tokens[to - 1];
  return text.slice(tokens[from].start, last.end + last.tail.length).trim();
}
// Widen a gap to the enclosing clause, sentence or whole caption.
function widen(tokens, from, to, level) {
  if (level === 'caption') return [0, tokens.length];
  const stop = level === 'sentence' ? token => /[.!?]/.test(token.mark) : token => token.after;
  while (from > 0 && !stop(tokens[from - 1])) from--;
  while (to < tokens.length && !stop(tokens[to - 1])) to++;
  return [from, to];
}

// Pronunciation hints in the catalog's style: "f7" is spoken "eff seven".
const LETTERS = { a: 'ay', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'eff', g: 'gee', h: 'aitch' };
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
export function spokenHint(text) {
  return text.replace(/…(?=[a-hKQRBN])/g, '')
    .replace(/\b([a-h])([1-8])\b/g, (_, file, rank) => LETTERS[file] + ' ' + NUMBERS[rank])
    .replace(/\b([a-h])-(pawn|file)\b/g, (_, file, noun) => LETTERS[file] + ' ' + noun);
}

const digest = text => createHash('sha256').update(normalize(text)).digest('hex');
export function autoRow(text, pose, ids) {
  const slug = normalize(text).normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .split('-').slice(0, 4).join('-').slice(0, 32).replace(/-$/, '');
  const hash = digest(text);
  let id;
  for (let size = 6; !id || ids.has(id); size += 2) id = ['auto', slug, hash.slice(0, size)].filter(Boolean).join('-');
  const row = { id, group: 'Auto', pose, text };
  const spoken = spokenHint(text);
  if (spoken !== text) row.spoken = spoken;
  return row;
}

// Split a gap at sentence ends: a partial sentence at either end becomes its own piece, and the
// whole sentences between them stay together as one piece.
function sentences(tokens, from, to) {
  const ends = i => i === tokens.length - 1 || /[.!?]/.test(tokens[i].mark);
  const chunks = [];
  for (let start = from, i = from; i < to; i++) {
    if (i < to - 1 && !ends(i)) continue;
    const whole = (start === 0 || ends(start - 1)) && ends(i);
    const last = chunks.at(-1);
    if (whole && last?.whole) last[1] = i + 1;
    else chunks.push(Object.assign([start, i + 1], { whole }));
    start = i + 1;
  }
  return chunks;
}

// Append rows until every caption is covered. Each gap is split into sentences, and a piece that
// starts or ends inside a clause is widened to the whole clause, so rows are clause-aligned and the
// matcher will use them (it rejects one-word pieces inside a clause). If that still leaves a gap,
// the gap is widened to its sentence, then to the whole caption. Existing rows are never changed.
export function addMissing(catalog, entries) {
  const pose = catalog.artwork?.rest || 'calm';
  const ids = new Set(catalog.phrases.map(row => row.id));
  const added = [];
  for (let round = 0; round < 5; round++) {
    const index = createPhraseIndex(catalogClips(catalog));
    const before = added.length;
    for (const { text } of entries) {
      const tokens = tokenize(text);
      for (const level of ['clause', 'sentence', 'caption']) {
        const gaps = phraseSegments(text, index).filter(segment => !segment.entry);
        if (!gaps.length) break;
        const pieces = level === 'clause'
          ? gaps.flatMap(gap => sentences(tokens, gap.from, gap.to)).map(([from, to]) => widen(tokens, from, to, 'clause'))
          : gaps.map(gap => widen(tokens, gap.from, gap.to, level));
        for (const [from, to] of pieces) {
          const piece = slice(text, tokens, from, to);
          if (index.byText.has(normalize(piece))) continue;
          const row = autoRow(piece, pose, ids);
          ids.add(row.id);
          catalog.phrases.push(row);
          index.add(row);
          added.push(row);
        }
      }
    }
    if (added.length === before) break;
  }
  return added;
}

async function readJSON(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}
async function writeJSON(file, value) {
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    await writeFile(temp, JSON.stringify(value, null, 2) + '\n');
    await rename(temp, file);
  } finally { await rm(temp, { force: true }); }
}

function printReport(label, result, list) {
  const missing = result.unique.length;
  console.log(label + ': ' + result.covered + '/' + result.captions + ' captions fully covered, ' +
    result.parts.length + ' uncovered parts (' + missing + ' unique).');
  if (!list) return;
  for (const part of result.unique) console.log('  ' + (part.count > 1 ? part.count + '× ' : '') + JSON.stringify(part.text) + '  [' + part.source + ']');
}

export async function main(argv = process.argv.slice(2)) {
  const option = name => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const catalogFile = resolve(option('--catalog') || defaultCatalog);
  const packFile = resolve(option('--pack') || defaultPack);
  const entries = captionEntries();
  const catalog = await readJSON(catalogFile);

  let result = analyze(entries, catalogClips(catalog));
  printReport('Catalog', result, !argv.includes('--add-missing') && (argv.includes('--list') || result.unique.length <= 40));
  if (argv.includes('--add-missing') && result.parts.length) {
    const added = addMissing(catalog, entries);
    await writeJSON(catalogFile, catalog);
    console.log('Added ' + added.length + ' rows to ' + catalogFile + ' (group "Auto").');
    result = analyze(entries, catalogClips(catalog));
    printReport('Catalog', result, true);
  }

  let pack;
  try { pack = await readJSON(packFile); } catch { console.log('Pack: none at ' + packFile); }
  if (pack?.clips) {
    printReport('Pack (plays as Jimmy today)', analyze(entries, pack.clips.filter(clip => clip.audio)), false);
    const built = new Set(pack.clips.map(clip => clip.id + '\0' + clip.text));
    const unbuilt = catalog.phrases.flatMap(row => Array.from({ length: row.takes || 1 }, (_, i) => (i ? row.id + '~' + (i + 1) : row.id) + '\0' + row.text))
      .filter(key => !built.has(key));
    console.log(unbuilt.length + ' catalog clips (including takes) are not in the pack yet. Run the voice build to record them.');
  }
  if (argv.includes('--strict') && result.parts.length) process.exitCode = 1;
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error('voice coverage: ' + error.message); process.exitCode = 1; });
}
