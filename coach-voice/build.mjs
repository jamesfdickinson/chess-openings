// Build a static Fish Speech pack. Node 22+ and FFmpeg are the only build dependencies.
// Speech is generated here, ahead of time, never by the app at runtime.
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { access, link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { mouthTrack } from './mouth-track.mjs';

// Print a clear reason and stop. Nothing in the output directory has been written at this point.
function fail(message) {
  console.error('Voice build stopped: ' + message);
  process.exit(1);
}

const [catalogFile, destination] = process.argv.slice(2);
if (catalogFile === '--help') {
  console.log('FISH_SPEECH_BASE_URL=<server> node build.mjs <catalog.json> <output-directory>');
  process.exit(0);
}
if (!catalogFile || !destination) fail('Usage: node build.mjs <catalog.json> <output-directory>');
const catalog = JSON.parse(await readFile(catalogFile, 'utf8'));
const { name, voiceId, artwork, phrases } = catalog;
const output = resolve(destination);
const digest = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 20);
const ids = new Set();
if (!voiceId || !name || !phrases?.length) fail('Expected a name, registered voiceId and phrases.');
const validRow = row => Number.isInteger(row) && row >= 0 && row < artwork.rows;
if (!Number.isInteger(artwork.rows) || artwork.rows < 1 || !Object.hasOwn(artwork.poses, artwork.rest) ||
    !Object.values(artwork.poses).every(validRow)) fail('Invalid artwork rows or resting pose.');
for (const gesture of Object.values(artwork.gestures || {})) {
  if (!validRow(gesture.row) || !(gesture.step > 0) || !gesture.frames?.length ||
      !gesture.frames.every(column => [0, 1, 2].includes(column))) fail('Invalid gesture.');
}
for (const { id, text, spoken = text, pose, seed = 42, takes = 1 } of phrases) {
  if (typeof id !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id) || !text?.trim() ||
      !spoken?.trim() || !Number.isInteger(seed) || !Number.isInteger(takes) || takes < 1 || takes > 9 ||
      !Object.hasOwn(artwork.poses, pose)) fail('Invalid phrase: ' + id);
  ids.add(id);
}

// One clip per take. Take 1 keeps the phrase's ID and seed (and so its cached MP3); take n is
// `<id>~n` with seed + n - 1. All takes share the caption text, so the runtime treats them as
// versions of one line.
const jobs = phrases.flatMap(({ id, text, spoken = text, seed = 42, takes = 1, pose, group }) =>
  Array.from({ length: takes }, (_, i) => {
    const clipId = i ? id + '~' + (i + 1) : id;
    const key = digest(JSON.stringify(['fish-mp3-v1', voiceId, spoken, seed + i]));
    const audio = 'audio/' + (i ? id + '-take' + (i + 1) : id) + '-' + key + '.mp3';
    return { id: clipId, text, spoken, seed: seed + i, pose, group, audio, file: join(output, audio) };
  }));

const exists = file => access(file).then(() => true, error => {
  if (error.code === 'ENOENT') return false;
  throw error;
});
const missing = new Set();
for (const job of jobs) if (!await exists(job.file)) missing.add(job.file);

// Check the tools and the speech server before writing anything, so a failed run leaves the
// existing pack exactly as it was.
const ffmpegBinary = process.env.FFMPEG || 'ffmpeg';
try {
  execFileSync(ffmpegBinary, ['-hide_banner', '-version'], { stdio: 'ignore', windowsHide: true });
} catch {
  fail('FFmpeg was not found. Put ffmpeg on your PATH or set FFMPEG. The existing pack was not changed.');
}
// npm run voice:build loads FISH_SPEECH_BASE_URL from .env in the repo root.
const base = process.env.FISH_SPEECH_BASE_URL?.replace(/\/$/, '');
if (missing.size) {
  console.log(missing.size + ' of ' + jobs.length + ' clips need voicing.');
  if (!base) fail('Set FISH_SPEECH_BASE_URL in .env (see .env.example) to the Fish Speech server to voice them. The existing pack was not changed.');
  try {
    await fetch(base + '/v1/health', { redirect: 'error', signal: AbortSignal.timeout(10000) });
  } catch (error) {
    fail('Fish Speech at ' + base + ' is unreachable (' + (error.cause?.code || error.cause?.errors?.[0]?.code || error.cause?.message || error.message) + '). The existing pack was not changed.');
  }
} else console.log('All ' + jobs.length + ' clips are already voiced. Rebuilding the manifest only.');

const sheet = await readFile(resolve(dirname(catalogFile), artwork.sheet));
const sheetName = digest(sheet) + '-' + basename(artwork.sheet);
await mkdir(join(output, 'audio'), { recursive: true });
await writeFile(join(output, sheetName), sheet);
const ffmpeg = (args, input) => execFileSync(ffmpegBinary, [
  '-hide_banner', '-loglevel', 'error', '-nostdin', ...args
], { input, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
const decode = file => ffmpeg(['-i', file, '-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1']);

async function generate(text, seed) {
  const response = await fetch(base + '/v1/tts', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(600000),
    headers: { Accept: 'audio/wav', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, reference_id: voiceId, seed, format: 'wav', streaming: false })
  });
  if (!response.ok) throw Error('Fish Speech ' + response.status + ' ' + (await response.text()).slice(0, 300));
  return Buffer.from(await response.arrayBuffer());
}
// Finished MP3s are cached by content hash. If generation fails partway, the clips made so far
// stay cached for the next run and pack.json is not rewritten.
const clips = [];
for (const { id, text, spoken, seed, pose, group, audio, file } of jobs) {
  if (missing.has(file) && !await exists(file)) {
    const temp = file + '.' + randomUUID() + '.mp3';
    console.log('Generating', id);
    try {
      const wav = await generate(spoken, seed);
      ffmpeg(['-i', 'pipe:0', '-map', '0:a:0', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '64k', temp], wav);
      mouthTrack(decode(temp));
      try { await link(temp, file); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    } catch (error) {
      await rm(temp, { force: true });
      fail('Generating ' + id + ' failed: ' + error.message + '. pack.json was not changed; finished clips are cached.');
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
