// Build a static Fish Speech pack. Node 22+ and FFmpeg are the only build dependencies.
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { access, link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { mouthTrack } from './mouth-track.mjs';

const [catalogFile, destination] = process.argv.slice(2);
if (catalogFile === '--help') {
  console.log('FISH_SPEECH_BASE_URL=<server> node build.mjs <catalog.json> <output-directory>');
  process.exit(0);
}
if (!catalogFile || !destination) throw Error('Usage: node build.mjs <catalog.json> <output-directory>');
const catalog = JSON.parse(await readFile(catalogFile, 'utf8'));
const { name, voiceId, artwork, phrases } = catalog;
const output = resolve(destination);
const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 20);
const ids = new Set();
if (!voiceId || !name || !phrases?.length) throw Error('Expected a name, registered voiceId and phrases.');
const validRow = row => Number.isInteger(row) && row >= 0 && row < artwork.rows;
if (!Number.isInteger(artwork.rows) || artwork.rows < 1 || !Object.hasOwn(artwork.poses, artwork.rest) ||
    !Object.values(artwork.poses).every(validRow)) throw Error('Invalid artwork rows or resting pose.');
for (const gesture of Object.values(artwork.gestures || {})) {
  if (!validRow(gesture.row) || !(gesture.step > 0) || !gesture.frames?.length ||
      !gesture.frames.every(column => [0, 1, 2].includes(column))) throw Error('Invalid gesture.');
}
for (const { id, text, spoken = text, pose, seed = 42 } of phrases) {
  if (typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id) || !text?.trim() ||
      !spoken?.trim() || !Number.isInteger(seed) || !Object.hasOwn(artwork.poses, pose)) throw Error('Invalid phrase: ' + id);
  ids.add(id);
}
const sheet = await readFile(resolve(dirname(catalogFile), artwork.sheet));
const sheetName = digest(sheet) + '-' + basename(artwork.sheet);
await mkdir(join(output, 'audio'), { recursive: true });
await writeFile(join(output, sheetName), sheet);
const ffmpeg = (args, input) => execFileSync(process.env.FFMPEG || 'ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-nostdin', ...args
], { input, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
const decode = file => ffmpeg(['-i', file, '-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1']);

async function generate(text, seed) {
  const base = process.env.FISH_SPEECH_BASE_URL;
  if (!base) throw Error('Set FISH_SPEECH_BASE_URL to your Fish Speech server.');
  const response = await fetch(base.replace(/\/$/, '') + '/v1/tts', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(600000),
    headers: { Accept: 'audio/wav', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, reference_id: voiceId, seed, format: 'wav', streaming: false })
  });
  if (!response.ok) throw Error('Fish Speech ' + response.status + ' ' + (await response.text()).slice(0, 300));
  return Buffer.from(await response.arrayBuffer());
}
const clips = [];
for (const { id, text, spoken = text, seed = 42, pose, group } of phrases) {
  const key = digest(JSON.stringify(['fish-mp3-v1', voiceId, spoken, seed]));
  const audio = 'audio/' + id + '-' + key + '.mp3';
  const file = join(output, audio);
  try {
    await access(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const temp = file + '.' + randomUUID() + '.mp3';
    console.log('Generating', id);
    try {
      const wav = await generate(spoken, seed);
      ffmpeg(['-i', 'pipe:0', '-map', '0:a:0', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '64k', temp], wav);
      mouthTrack(decode(temp));
      try { await link(temp, file); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    } finally { await rm(temp, { force: true }); }
  }
  clips.push({ id, text, group, pose, audio, ...mouthTrack(decode(file)) });
}
const pack = { version: 1, name, voiceId, timing: 'audio-amplitude', artwork: { ...artwork, sheet: sheetName }, clips };
async function publish(name, content) {
  const temp = join(output, name + '.' + randomUUID() + '.tmp');
  try {
    await writeFile(temp, content);
    await rename(temp, join(output, name));
  } finally { await rm(temp, { force: true }); }
}
// Inline the module and catalog so the preview also opens directly from disk.
const template = await readFile(new URL('./preview-template.html', import.meta.url), 'utf8');
const player = await readFile(new URL('./player.mjs', import.meta.url), 'utf8');
const preview = template.replace('/* INLINE_PACK */', () => JSON.stringify(pack).replaceAll('<', '\\u003c'))
  .replace('/* INLINE_PLAYER */', () => player);
await publish('preview.html', preview);
await publish('pack.json', JSON.stringify(pack) + '\n');
console.log('Built', clips.length, 'clips in', output);
