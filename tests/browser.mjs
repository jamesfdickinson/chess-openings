import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { lessons } from '../src/repertoire.js';
import { branches } from '../src/training.js';

const tmp = await mkdtemp(join(tmpdir(), 'chess-openings-test-'));
const roots = [join(tmp, 'a'), join(tmp, 'b')];
let live = 0,
  broken = false,
  requested = [],
  browser,
  server;
const contentTypes = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
};
const report = (message) => console.log('PASS ' + message);
const italian = lessons.find((l) => l.id === 'italian');
try {
  for (const [index, outDir] of roots.entries()) {
    process.env.OPENINGS_VERSION = '9.0.' + index;
    await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } });
  }
  server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    requested.push(pathname);
    // Break a file that changes between releases, so the worker can't reuse its stored copy.
    if (broken && pathname.includes('/assets/') && pathname.endsWith('.js')) {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end('<html>Incomplete deployment</html>');
      return;
    }
    try {
      const path = join(roots[live], pathname === '/' ? 'index.html' : pathname);
      const body = await readFile(path);
      res.writeHead(200, { 'Content-Type': contentTypes[extname(path)] || 'text/plain', 'Cache-Control': 'no-store' }).end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const url = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await context.addInitScript(() => {
    Math.random = () => 0.999999;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.latestAudio = this;
      return play.call(this);
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(8000);

  const act = (value) => page.locator('[data-act="' + value + '"]').first().click();
  const menu = async (value) => {
    await page.locator('#menu-tool').click();
    await act(value);
  };
  const speech = () => page.locator('.coach-copy .speech').textContent();
  const buttons = async () => (await page.locator('.coach-card .console-actions button').allTextContents()).map((t) => t.trim());
  const head = () => page.locator('.player-row').innerText();
  const tape = () => page.locator('.moves').innerText();
  const records = () => page.evaluate(() => Object.keys(localStorage)
    .filter((k) => k.startsWith('chess-openings:drill:')).map((k) => JSON.parse(localStorage.getItem(k))));
  const yourMove = () => page.waitForFunction(() => document.querySelector('.turn-label')?.textContent === 'Your move');
  const move = async (from, to) => {
    await page.locator('button[data-square="' + from + '"]').click();
    await page.locator('button[data-square="' + to + '"]').click();
  };
  // Play the highlighted move until the line ends.
  async function followHints(showMe = false) {
    for (let i = 0; i < 20; i++) {
      await page.waitForFunction(() => ['Your move', 'Your answer', 'Line complete'].includes(document.querySelector('.turn-label')?.textContent));
      const label = await page.locator('.turn-label').innerText();
      if (label !== 'Your move') return label;
      if (showMe && await page.locator('[data-act="show-me"]').count()) await act('show-me');
      const from = await page.locator('#live-board .hint-from').getAttribute('data-square');
      const to = await page.locator('#live-board .hint-to').getAttribute('data-square');
      const before = await tape();
      await move(from, to);
      await page.waitForFunction((b) => document.querySelector('.moves').textContent !== b, before);
    }
  }

  await page.goto(url);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  // First visit: the board, one suggestion, and no clutter.
  assert.match(await speech(), /^I’m Jimmy\. Want to learn the Italian\? Or just make a move and play\.$/);
  assert.deepEqual(await buttons(), ['Start Italian ○○○']);
  assert.equal(await page.locator('.squares .piece').count(), 32);
  assert.match(await head(), /^You · White/);
  assert.equal(await page.locator('[data-act="move-back"], [data-act="flip"]').count(), 0);
  assert.equal(await page.locator('dialog[open]').count(), 0);
  report('the app opens on the board with Jimmy’s first suggestion');

  // The intro, then Learn line 1 with a strict check.
  await act('suggest-start');
  assert.match(await speech(), /^Italian Game\. .+ 3 lines to learn\.$/);
  assert.deepEqual(await buttons(), ['Start', 'Read']);
  assert.match(await tape(), /3. Bc4$/);
  await act('intro-start');
  await yourMove();
  assert.match(await head(), /^Italian Game · Line 1 of 3/);
  await page.waitForFunction(() => window.latestAudio?.src.includes('/intro-italian-'));
  await move('a2', 'a3');
  await page.getByText('Not the line. Try again.', { exact: true }).waitFor();
  assert.equal(await tape(), 'Starting position');
  assert.equal(await followHints(), 'Your answer');
  // Answer Jimmy's question by tapping the pawn on the board.
  await page.locator('button[data-square="f7"]').click();
  await page.locator('.line-done').waitFor();
  assert.match(await speech(), /^Yes! .+/);
  assert.equal(await page.locator('.line-done').innerText(), branches(italian, 'opening')[0].miniName);
  assert.deepEqual(await buttons(), ['From memory']);
  assert.match(await page.locator('.coach-card .near-goal').innerText(), /^Italian ◐○○$/);
  assert.ok(await page.locator('#live-board').isVisible());
  report('Learn is strict, ends with the question, and the line card keeps the board');

  // Once more from memory; Show me makes the run not count.
  await act('try-it');
  await yourMove();
  assert.deepEqual(await buttons(), ['Show me']);
  assert.equal(await page.locator('.hint-from').count(), 0);
  await act('show-me');
  assert.equal(await page.locator('.hint-from').count(), 1);
  assert.equal(await followHints(true), 'Line complete');
  assert.deepEqual(await buttons(), ['Next']);
  const lockIn = (await records()).filter((r) => r.lockIn && r.result === 'complete');
  assert.equal(lockIn.length, 1);
  assert.equal(lockIn[0].assisted, true);
  // No Play on button: Milo carries on by himself, and your next move keeps playing.
  const finished = await tape();
  await page.waitForFunction((b) => document.querySelector('.moves').textContent !== b, finished, { timeout: 15000 });
  assert.equal(await page.locator('.line-done').count(), 1, 'the ✓ card stays until you move');
  await move('a2', 'a3');
  await page.locator('[data-act="move-back"]').waitFor();
  assert.deepEqual(await buttons(), ['Next']);
  report('From memory, Show me, and playing on after a line');

  // Next returns to Jimmy's suggestion with progress.
  await act('next');
  assert.equal(await speech(), 'Next up: Italian Game, line 2 of 3.');
  assert.deepEqual(await buttons(), ['Start Italian ◐○○']);

  // Flat menu; browser Back closes it.
  await page.locator('#menu-tool').click();
  assert.deepEqual(await page.locator('.menu-item strong').allTextContents(), ['Continue', 'Openings', 'Quiz', 'Free game', 'Settings']);
  await page.goBack();
  await page.locator('.coach-card').waitFor();
  assert.equal(await page.locator('.menu-items').count(), 0);

  // Openings list with counters under their openings, and the one-opening page.
  await menu('nav:openings');
  const rows = page.locator('.opening-row');
  assert.match(await rows.nth(0).innerText(), /^Italian Game\s*In progress/);
  assert.match(await rows.nth(1).innerText(), /^vs it: Two Knights Defense/);
  await act('openings-filter:b');
  assert.match(await rows.nth(0).innerText(), /^Caro-Kann Defense/);
  await act('openings-filter:all');
  await rows.nth(0).click();
  assert.equal(await page.locator('h1').textContent(), 'Italian Game');
  assert.equal(await page.locator('[data-act^="play-line:italian:opening:"]:not([data-act*=":trap-"])').count(), branches(italian, 'opening').length);
  assert.equal(await page.locator('[data-act^="play-line:italian:"][data-act*=":trap-"]').count(), 2, 'two bonus traps');
  assert.equal(await page.locator('.opening-tree .flow-branch').count() > 0, true);
  await page.locator('[data-act^="play-line:italian:opening:"]').nth(1).click();
  await yourMove();
  assert.match(await head(), /^Italian Game · Line 2 of 3/);
  await move('e2', 'e4');
  await yourMove();
  const position = await page.locator('.moves').textContent();
  await menu('continue');
  await yourMove();
  assert.equal(await page.locator('.moves').textContent(), position);
  await menu('new-game');
  await menu('continue');
  await yourMove();
  assert.match(await head(), /^Italian Game · Line 2 of 3/);
  report('flat menu, Openings list with counters, and the opening page');

  // Free game names openings and offers Undo and Flip.
  await menu('new-game');
  await yourMove();
  await move('e2', 'e4');
  await page.locator('[data-act="move-back"]').waitFor();
  assert.equal(await page.locator('[data-act="flip"]').count(), 1);

  // Quiz with look-alike choices.
  await menu('nav:settings');
  await page.locator('[data-setting="voice"]').uncheck();
  assert.equal(await page.locator('[data-enable]').count(), 0);
  await menu('quiz');
  await page.locator('.answers .answer').first().waitFor();
  assert.equal(await page.locator('.answers .answer').count(), 4);
  await page.locator('.answers .answer').first().click();
  await page.waitForFunction(() => /^(Correct|Not quite)/.test(document.querySelector('.coach-copy .speech')?.textContent));
  report('free game tools, settings, and quiz');

  // Phone width: everything fits.
  await page.setViewportSize({ width: 375, height: 812 });
  for (const go of [() => menu('continue'), () => menu('nav:openings'), () => act('opening:italian'), () => menu('nav:settings')]) {
    await go();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  // The header shows Install only when the browser offers it, and hides it once used.
  assert.equal(await page.locator('#install-tool').isVisible(), false);
  await page.evaluate(() => {
    const offer = new Event('beforeinstallprompt', { cancelable: true });
    offer.prompt = async () => {};
    offer.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(offer);
  });
  await page.locator('#install-tool').waitFor();
  await page.locator('#install-tool').click();
  await page.locator('#install-tool').waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 1280, height: 860 });
  report('phone layout has no sideways scroll, and Install shows only when offered');

  // A failed update keeps the old version, then a good one waits for a quiet moment.
  await menu('continue');
  await yourMove();
  await menu('nav:settings');
  live = 1;
  broken = true;
  requested = [];
  async function updateOutcome() {
    return page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return await new Promise(async (resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('worker install timed out')), 14000);
        reg.addEventListener('updatefound', () => {
          const w = reg.installing;
          w.addEventListener('statechange', () => {
            if (['redundant', 'installed', 'activated'].includes(w.state)) {
              clearTimeout(timeout);
              resolve(w.state);
            }
          });
        }, { once: true });
        try {
          await reg.update();
        } catch (e) {
          clearTimeout(timeout);
          reject(e);
        }
      });
    });
  }
  assert.equal(await updateOutcome(), 'redundant');
  assert.ok((await page.locator('#screen').innerText()).includes('v9.0.0'));
  broken = false;
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting) ||
    (await navigator.serviceWorker.getRegistration()).update().then(() => false), null, { timeout: 20000, polling: 1000 });
  assert.ok((await page.locator('#screen').innerText()).includes('v9.0.0'));
  // Unchanged files come from the stored release, not the network.
  assert.ok(!requested.some((path) => path.endsWith('/media/icon-512.png')));
  await menu('new-game');
  await page.waitForLoadState('load');
  await page.locator('.coach-card').waitFor({ timeout: 12000 });
  await context.setOffline(true);
  await page.reload();
  await menu('nav:settings');
  await page.waitForFunction(() => document.querySelector('#screen').innerText.includes('v9.0.1'), null, { timeout: 12000 });
  assert.ok((await records()).some((r) => r.lesson === 'italian' && r.result === 'complete'));
  assert.deepEqual(errors, []);
  report('updates wait for the lesson to end, keep progress, and reopen offline');
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((done) => server.close(done));
  await rm(tmp, { recursive: true, force: true });
}
