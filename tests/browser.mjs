import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { build } from 'vite';
import { lessons, practiceLessons } from '../src/repertoire.js';
import { numbered } from '../src/training.js';
import { Chess } from 'chess.js';

const tmp = await mkdtemp(join(tmpdir(), 'chess-openings-test-'));
const roots = [join(tmp, 'a'), join(tmp, 'b')];
let live = 0,
  broken = false,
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
try {
  for (const [index, outDir] of roots.entries()) {
    process.env.OPENINGS_VERSION = '9.0.' + index;
    await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } });
  }
  server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (broken && pathname.endsWith('/media/icon-512.png')) {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end('<html>Incomplete deployment</html>');
      return;
    }
    try {
      const path = join(roots[live], pathname === '/' ? 'index.html' : pathname);
      const body = await readFile(path);
      res
        .writeHead(200, {
          'Content-Type': contentTypes[extname(path)] || 'text/plain',
          'Cache-Control': 'no-store',
        })
        .end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const url = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  // Deterministic Fisher-Yates permutations keep the curriculum intact and allow a known answer key.
  await context.addInitScript(() => {
    Math.random = () => 0.999999;
    window.finishedClips = [];
    const observed = new WeakSet();
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.latestAudio = this;
      if (!observed.has(this)) {
        observed.add(this);
        this.addEventListener('ended', () => window.finishedClips.push(this.currentSrc), true);
      }
      return play.call(this);
    };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.setDefaultTimeout(6500);
  async function setPractice(tab, role, guided) {
    const name = guided ? 'Learn' : 'Play';
    if (!await tab.locator('.menu-items').count()) await tab.locator('#menu-tool').click();
    await tab.getByRole('region', {name, exact:true}).getByRole('button',
      {name: role === 'opening' ? 'Openings' : 'Counters', exact:true}).click();
    await tab.getByRole('heading', {name: name + ' ' + role + 's', exact:true}).waitFor();
    assert.equal(await tab.locator('.picker-row').count(), 2);
    assert.equal(await tab.locator('.picker-row .picker-preview').count(), 2);
    assert.equal(await tab.locator('.picker-row .level').count(), 2);
    assert.equal(await tab.locator('.opening-picker .mastery-stars, #library-search').count(), 0);
    await tab.getByRole('button', {name:'Browse all ' + role + 's'}).click();
    assert.deepEqual(await tab.locator('.skill-group h2').allTextContents(), ['Easy', 'Intermediate', 'Advanced']);
  }
  const click = async (act) => {
    const item = page.locator('[data-act="' + act + '"]').first();
    if (!(await item.count())) {
      if (act.startsWith('session:') || act.startsWith('nav:') || act === 'flow' || act === 'end')
        await page.locator('#menu-tool').click();
    }
    await item.click();
  };
  const showVariations = async (tab, id) => {
    const card = tab.locator('.picker-family').filter({has: tab.locator('[data-act="pick:' + id + '"]')});
    await card.getByRole('button', {name: /^Details for /}).click();
    await tab.getByRole('dialog', {name:'Opening study sheet'}).waitFor();
  };
  async function checkMastery(tab, id, stars) {
    await showVariations(tab, id);
    assert.equal(await tab.locator('dialog[open] .study-mastery .mastery-stars').innerText(), stars);
    await tab.getByRole('button', {name:'Close', exact:true}).click();
  }
  const waitText = (text) => page.getByText(text, { exact: true }).first().waitFor();
  const close = () => click('close');
  async function fullHistory(tab) {
    await tab.getByRole('button', { name: 'Full move history' }).click();
    const moves = await tab.locator('dialog[open] .notation').innerText();
    await tab.locator('dialog[open] [data-act="close"]').click();
    return moves;
  }
  const branchRecord = () =>
    page.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith('chess-openings:drill:'))
        .map((k) => JSON.parse(localStorage.getItem(k))),
    );
  const playMove = async (from, to) => {
    await page.waitForFunction(() => document.querySelector('.turn-label')?.textContent === 'Your move');
    await page.locator('button[data-square="' + from + '"]').click();
    await page.locator('button[data-square="' + to + '"]').click();
  };
  await page.goto(url);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await waitText('Your move');
  assert.equal(await page.locator('.board-side[data-color="b"] strong').innerText(), 'Free play');
  assert.deepEqual(await page.locator('.coach-card .console-actions button').allTextContents(),
    ['Learn Caro-Kann Defense', 'Learn Sicilian Defense']);
  assert.equal(await page.locator('.squares .piece').count(), 32);
  assert.equal(await page.locator('.moves').innerText(), '1. e4');
  const freeGreeting = 'Let’s see if you can spot their opening.';
  assert.equal(await page.locator('.board-side[data-color="w"] .side-name').innerText(), 'Milo · Intermediate');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320, 568], [568, 320], [844, 390], [1024, 768], [1280, 860]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => {
      const moves = document.querySelector('.moves');
      const original = moves.textContent;
      const bounds = () => ['#live-board', '.board-strip button', '.coach-card'].map(selector =>
        document.querySelector(selector).getBoundingClientRect().toJSON());
      const before = bounds();
      const board = before[0];
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      if (innerWidth > innerHeight) {
        for (const selector of ['.topbar', '.player-row', '.moves', '.board-strip', '.coach-card']) {
          const panel = rect(selector);
          if (panel.left < board.right || panel.right > innerWidth + 1 || panel.bottom > innerHeight + 1)
            throw Error(selector + ' does not fit beside the board at ' + innerWidth);
        }
        if (Math.abs(board.width - board.height) > 1 ||
            board.width < Math.min(innerHeight - 36, innerWidth * .65) ||
            rect('#live-board .rank-labels').left < 0 || rect('#live-board .file-labels').bottom > innerHeight)
          throw Error('Landscape board or coordinates do not fill the available space at ' + innerWidth);
      } else if (rect('.player-row').bottom > board.top || rect('.coach-card').top < board.bottom) {
        throw Error('Portrait board order changed');
      }
      moves.textContent = Array.from({ length: 80 }, (_, i) => (i + 1) + '. Nf3 Nc6').join(' ');
      moves.scrollLeft = moves.scrollWidth;
      if (JSON.stringify(bounds()) !== JSON.stringify(before) ||
          document.documentElement.scrollWidth > innerWidth || moves.scrollLeft === 0) {
        throw Error('Long move history displaced the board or failed to scroll at ' + innerWidth + 'px');
      }
      moves.textContent = original;
    });
  }
  report('landscape boards fill the left column with controls on the right; portrait layout and long histories stay stable');
  await context.setOffline(true);
  await page.locator('[data-square="e7"]').click();
  await page.waitForFunction(() => window.latestAudio?.src.includes('/pack/audio/spot-the-opening-') &&
    window.latestAudio.currentTime > 0 && parseFloat(document.querySelector('.coach-sprite')?.style.backgroundPositionX) > 0);
  const range = await page.evaluate(async () => {
    const res = await fetch(window.latestAudio.src, { headers: { Range: 'bytes=1-3' } });
    return [res.status, (await res.arrayBuffer()).byteLength];
  });
  assert.deepEqual(range, [206, 3]);
  await click('mute');
  assert.ok(await page.evaluate(() => window.latestAudio.paused && !document.querySelector('.coach-sprite')));
  await click('mute');
  await page.locator('[data-square="e7"]').click();
  await context.setOffline(false);
  report('offline coach playback, moving mouth across board renders, byte-range audio and mute');
  for (const missing of ['pack.json', 'audio/spot-the-opening-*.mp3']) {
    const fallback = await browser.newContext({ serviceWorkers: 'block' });
    try {
      await fallback.route('**/pack/' + missing, route => route.fulfill({ status: 404 }));
      await fallback.addInitScript(() => {
        Math.random = () => 0.999999;
        speechSynthesis.speak = line => { window.fallbackText = line.text; line.onend?.(); };
      });
      const testPage = await fallback.newPage();
      await testPage.goto(url);
      await testPage.getByText('Your move', { exact: true }).waitFor();
      await testPage.locator('[data-square="e7"]').click();
      await testPage.waitForFunction(text => window.fallbackText === text, freeGreeting);
      const still = testPage.locator('.coach-stage img');
      assert.ok(await still.evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
      await testPage.locator('[data-square="e5"]').click();
      await testPage.getByText('Your move', { exact: true }).waitFor();
    } finally { await fallback.close(); }
  }
  report('missing coach manifest or recording keeps the caption, device speech, portrait and board usable');
  await playMove('e7', 'e5');
  await waitText('Your move');
  assert.equal(await page.locator('.coach-card [data-act^="continue:"]').count(), 0);
  const replies = await page.locator('.moves').innerText();
  const lastFrom = page.locator('#live-board .last-from');
  assert.equal(await lastFrom.getAttribute('data-square'), 'g1');
  assert.equal(await lastFrom.evaluate(square => getComputedStyle(square, '::after').borderTopStyle), 'solid');
  await click('flip');
  assert.equal(await lastFrom.getAttribute('data-square'), 'g1');
  await click('flip');
  await context.setOffline(true);
  await click('move-back');
  await waitText('Your move');
  assert.equal(await page.locator('.moves').innerText(), '1. e4');
  assert.equal(await lastFrom.getAttribute('data-square'), 'e2');
  assert.equal(await page.locator('[data-square="e7"] .piece').count(), 1);
  assert.equal(await page.locator('[data-square="g1"] .piece').count(), 1);
  assert.equal(await page.getByRole('button', {name: 'Undo', exact: true}).isDisabled(), true);
  await playMove('c7', 'c5');
  await waitText('Your move');
  assert.match(await page.locator('.moves').innerText(), /^1\. e4 c5/);
  await click('move-back');
  assert.equal(await page.locator('.board-side[data-color="b"] strong').innerText(), 'Free play');
  await playMove('e7', 'e5');
  await waitText('Your move');
  assert.equal(await page.locator('.moves').innerText(), replies);
  await context.setOffline(false);
  report('Back undoes a Black move and the reply, retaining the computer’s first move offline');
  assert.equal(await page.locator('.board-side[data-color="b"] strong').innerText(), 'Free play');
  await playMove('b8', 'c6');
  const announcement = 'They’re playing the Italian Game.';
  await waitText(announcement);
  assert.equal(await page.locator('.board-side[data-color="w"] strong').innerText(), 'Italian Game');
  await page.waitForFunction(() => window.latestAudio?.src.includes('/facing-italian-') && window.latestAudio.currentTime > 0);
  assert.equal(await page.locator('.coach-details').getAttribute('data-act'), 'details:italian:opening');
  await context.setOffline(true);
  await playMove('g8', 'f6');
  await waitText('Your move');
  await waitText(lessons.find(l => l.id === 'italian').counterPlan);
  await page.waitForFunction(() => window.latestAudio?.src.includes('/counter-strategy-italian-') && window.latestAudio.currentTime > 0);
  await context.setOffline(false);
  await page.waitForFunction(() => window.finishedClips.some(src => src.includes('/facing-italian-')));
  const movesBeforeSkillChange = await page.locator('.moves').innerText();
  assert.deepEqual(await page.locator('.board-side strong').allTextContents(), ['Italian Game']);
  assert.equal(await page.locator('.variation-label').count(), 0);
  await page.locator('.coach-card').getByRole('button', {name: 'Details', exact: true}).click();
  assert.equal(await page.locator('dialog[open] .study-top h2').innerText(), 'Two Knights Defense');
  const sheet = await page.locator('dialog[open] .modal-body').boundingBox();
  const boardBehindSheet = await page.locator('#live-board').boundingBox();
  assert.ok(sheet.x >= boardBehindSheet.x + boardBehindSheet.width, 'the open study sheet leaves the position visible');
  await close();
  for (const [label, name] of [['Italian Game', 'Italian Game'], ['Counter ideas', 'Two Knights Defense']]) {
    await page.locator('.opening-link').filter({hasText: label}).press('Enter');
    assert.equal(await page.locator('dialog[open] .study-top h2').innerText(), name);
    await close();
  }
  assert.equal(await page.locator('.moves').innerText(), movesBeforeSkillChange);
  assert.equal(await page.locator('.hint-from,.hint-to').count(), 0);
  await page.locator('#menu-tool').click();
  await click('flow');
  assert.deepEqual(await page.locator('.flow-node.on-board h2').allTextContents(), ['Italian Game', 'Two Knights Defense']);
  assert.deepEqual(await page.locator('#flow-italian-opening .flow-branch figcaption').allTextContents(), ['3... Bc5', '3... Nf6', '3... Be7']);
  assert.equal(await page.locator('.flow-branch .squares').count(), 5);
  await page.locator('#flow-lesson').selectOption('slav');
  await click('flow-jump:italian:counter');
  assert.ok(await page.locator('#flow-italian-counter.on-board').isVisible());
  await click('nav:practice');
  assert.equal(await page.locator('.moves').innerText(), movesBeforeSkillChange);
  await click('nav:settings');
  await page.getByLabel('Opponent skill').selectOption('Advanced');
  await click('nav:practice');
  assert.match(await page.locator('.side-name').filter({hasText:'Milo'}).innerText(), /Advanced/);
  assert.equal(await page.locator('.moves').innerText(), movesBeforeSkillChange);
  await playMove('g7', 'g6');
  await waitText('Your move');
  assert.equal(await page.locator('.speech').count(), 0);
  assert.equal(await page.locator('.coach-details').count(), 0);
  assert.ok((await page.locator('.moves').innerText()).includes('5.'));
  await click('end');
  await waitText('Game ended');
  await click('move-back');
  await waitText('Your move');
  assert.equal(await page.locator('.moves').innerText(), movesBeforeSkillChange);
  await click('end');
  await waitText('Game ended');
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.equal((await branchRecord()).length, 0);
  report('Free Play as Black announces the Italian on Bc4 and continues speaking through the reply');
  await click('session:free');
  await playMove('c7', 'c5');
  const sicilian = lessons.find(l => l.id === 'sicilian');
  await waitText('You played the Sicilian Defense. ' + sicilian.strengths[0]);
  assert.equal(await page.locator('.coach-details').getAttribute('data-act'), 'details:sicilian:opening');
  await page.waitForFunction(() => ['/playing-sicilian-', '/strength-sicilian-'].every(id =>
    window.finishedClips.some(src => src.includes(id))), null, {timeout: 20000});
  await click('end');
  await waitText('Game ended');
  report('Jimmy explains how the Sicilian c-pawn contests d4 as the player advances it');
  // Force the other side on replay and check that the computer waits for White.
  await page.evaluate(() => { Math.random = () => 0.25; });
  await click('session:free');
  await waitText('Your move');
  assert.equal(await page.locator('.square').first().getAttribute('data-square'), 'a8');
  assert.equal(await page.locator('.moves').innerText(), 'Starting position');
  assert.match(await page.locator('.side-name').filter({hasText:'Milo'}).innerText(), /Advanced/);
  await page.locator('button[data-square="e2"]').click();
  await page.locator('button[data-square="e4"]').evaluate(square => {
    square.click();
    document.querySelector('[data-act="move-back"]').click();
  });
  await waitText('Starting position');
  await page.waitForTimeout(550);
  assert.equal(await page.locator('.moves').innerText(), 'Starting position');
  assert.equal(await page.locator('[data-square="e2"] .piece').count(), 1);
  await playMove('e2', 'e4');
  await waitText('Your move');
  assert.match(await page.locator('.moves').innerText(), /^1\. e4 (c6|c5)$/);
  const caro = (await page.locator('.moves').innerText()).includes('c6');
  await waitText(caro ? 'Caro-Kann Defense' : 'Sicilian Defense');
  await page.waitForFunction(id => window.latestAudio?.src.includes('/facing-' + id + '-') && window.latestAudio.currentTime > 0,
    caro ? 'caro' : 'sicilian');
  await click('end');
  await waitText('Game ended');
  await page.evaluate(() => { Math.random = () => 0.999999; });
  report('free play rerolls to White on replay, faces the player and replies as Black');
  await page.locator('.result-actions > .primary').click();
  assert.equal(await page.locator('.board-side[data-color="b"] strong').innerText(), 'Learning ' + (caro ? 'Caro-Kann Defense' : 'Sicilian Defense'));
  await click('end');
  assert.equal(await page.locator('.review .primary').innerText(), 'Practice with Jimmy');
  const learner = await browser.newPage({viewport: {width: 390, height: 844}});
  await learner.addInitScript(() => { Math.random = () => 0.25; });
  await learner.goto(url);
  await learner.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await learner.context().setOffline(true);
  await learner.getByRole('button', {name: 'Learn London System'}).click();
  await learner.getByText('Learning London System', {exact:true}).waitFor();
  assert.ok(await learner.locator('button.hint-from').count());
  assert.match(await learner.locator('.practice-intro').innerText(), /from memory/);
  await learner.locator('#menu-tool').click();
  await learner.getByRole('button', {name: 'End practice'}).click();
  await setPractice(learner, 'opening', true);
  const listIds = () => learner.locator('.picker-row').evaluateAll(rows => rows.map(row => row.dataset.act));
  const openingIds = await listIds();
  assert.equal(openingIds.length, 18);
  for (const id of ['colle', 'fried-liver']) assert.ok(openingIds.includes('pick:' + id));
  await learner.locator('#library-search').fill('Mirror bishops');
  assert.deepEqual(await listIds(), ['pick:london']);
  await setPractice(learner, 'counter', true);
  assert.deepEqual(await listIds(), openingIds);
  assert.equal(await learner.locator('.turn-label, button[data-square]').count(), 0);
  await setPractice(learner, 'opening', true);
  await showVariations(learner, 'italian');
  await learner.locator('[data-act="pick:italian:two-knights"]').click();
  const stepLabel = learner.getByText(/^(Learn|Recall|Counter)( · [123]\/3)?$/);
  assert.equal(await stepLabel.count(), 0);
  const starterLine = lessons.find(l => l.id === 'italian').opening.find(line => line.id === 'two-knights');
  const starterBoard = new Chess();
  for (const san of starterLine.moves.split(' ')) {
    const move = starterBoard.move(san);
    if (move.color === 'w') {
      await learner.getByText('Your move', {exact: true}).waitFor();
      if (san === 'd3') assert.equal(await learner.locator('.lesson-variation').innerText(), starterLine.name);
      await learner.locator('.hint-from[data-square="' + move.from + '"]').click();
      await learner.locator('.hint-to[data-square="' + move.to + '"]').click();
    }
  }
  await learner.getByText('Tap the black pawn your bishop on c4 attacks.').waitFor();
  const questionMoves = await learner.locator('.moves').innerText();
  assert.equal(questionMoves, '4. d3 Bc5 5. O-O');
  await learner.locator('[data-square="e7"]').click();
  await learner.getByText('Follow the diagonal from c4 toward the black king.').waitFor();
  assert.equal(await learner.locator('.moves').innerText(), questionMoves);
  await learner.locator('[data-square="f7"]').click();
  await learner.getByText('Yes! Your bishop on c4 puts pressure on f7.').waitFor();
  await learner.getByRole('button', {name: 'Summary'}).waitFor();
  assert.equal(await learner.locator('.coach-card .primary').innerText(), 'Try without help');
  const plan = await learner.locator('.coach-card .continuation-plan p').innerText();
  assert.equal(plan, lessons.find(lesson => lesson.id === 'italian').followUp.opening);
  await learner.getByRole('button', {name: 'Summary'}).click();
  await learner.getByRole('dialog').getByRole('heading', {name:'Italian Game',exact:true}).waitFor();
  assert.equal(await learner.locator('dialog .continuation-plan p').innerText(), plan);
  await learner.getByRole('dialog').getByRole('button', {name:'Try without help'}).click();
  assert.equal(await learner.locator('.hint-from, .hint-to').count(), 0);
  const playPracticeLine = async (line, seat) => {
    const game = new Chess();
    for (const san of line.moves.split(' ')) {
      const move = game.move(san);
      if (move.color !== seat) continue;
      await learner.getByText('Your move', {exact: true}).waitFor();
      for (const square of [move.from, move.to]) await learner.locator('button[data-square="' + square + '"]').click();
    }
  };
  assert.equal(await stepLabel.count(), 0);
  await learner.getByRole('button', {name: 'Hint', exact: true}).click();
  await playPracticeLine(starterLine, 'w');
  await learner.getByRole('button', {name:'Skip question'}).click();
  await learner.getByRole('button', {name: 'Try without help'}).click();
  assert.equal(await learner.locator('.hint-from').count(), 0);
  await playPracticeLine(starterLine, 'w');
  await learner.getByRole('button', {name:'Back to list'}).click();
  await checkMastery(learner, 'italian', '★☆☆☆☆');
  await learner.reload();
  await learner.getByText('Free play', {exact:true}).first().waitFor();
  await setPractice(learner, 'opening', false);
  await checkMastery(learner, 'italian', '★☆☆☆☆');
  assert.equal(await learner.locator('.library-title h1').innerText(), 'Play openings');
  await setPractice(learner, 'counter', false);
  await checkMastery(learner, 'italian', '☆☆☆☆☆');
  await learner.close();
  report('offline list practice gives credit only for independent finishes and preserves stars after reload');
  const englishStart = await browser.newPage();
  await englishStart.addInitScript(() => {
    Math.random = () => 0.999999;
    localStorage.setItem('chess-openings:settings', JSON.stringify({enabled: ['english']}));
  });
  await englishStart.goto(url);
  await englishStart.locator('#menu-tool').click();
  await englishStart.getByRole('button', {name:'Free play',exact:true}).click();
  await englishStart.getByText('1. c4', {exact: true}).waitFor();
  await englishStart.getByText('They’re playing the English Opening.', {exact:true}).waitFor();
  assert.ok(await englishStart.getByRole('button', {name:'Details', exact:true}).isVisible());
  await englishStart.close();
  const mobile = await browser.newPage({ viewport: { width: 320, height: 568 } });
  const previousSite = 'data:text/html,<title>Previous site</title>';
  await mobile.goto(previousSite);
  await mobile.goto(url);
  const menu = () => mobile.locator('#menu-tool').click();
  const launch = (label) => mobile.getByRole('button', { name: label, exact: true }).click();
  await menu();
  await launch('Free play');
  await mobile.getByText('Your move', { exact: true }).waitFor();
  const whiteSeat = await mobile.locator('.square').first().getAttribute('data-square') === 'a8';
  for (const square of (whiteSeat ? ['a2', 'a3'] : ['a7', 'a6']))
    await mobile.locator('button[data-square="' + square + '"]').click();
  await mobile.getByText('Your move', { exact: true }).waitFor();
  const gameBeforeMenu = await mobile.locator('.moves').innerText();
  await menu();
  await mobile.goBack();
  assert.equal(await mobile.locator('.moves').innerText(), gameBeforeMenu);
  await mobile.goForward();
  await mobile.getByRole('heading', { name: 'Menu', exact: true }).waitFor();
  await launch('Close menu');
  assert.equal(await mobile.locator('.moves').innerText(), gameBeforeMenu);
  await menu();
  await launch('Settings');
  await menu();
  await mobile.goBack();
  await mobile.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
  await launch('Back to board');
  assert.equal(await mobile.locator('.moves').innerText(), gameBeforeMenu);
  await mobile.goBack();
  assert.equal(await mobile.title(), 'Previous site');
  await mobile.goto(url);
  report('browser Back and the close button dismiss the menu, preserve the game and consume one history entry');
  await menu();
  assert.equal(await mobile.getByRole('region', {name:'Quick mode'}).getByRole('button').innerText(), 'Quick recognition');
  assert.deepEqual(await mobile.locator('.menu-item strong').allTextContents(), [
    'Openings', 'Counters', 'Openings', 'Counters', 'Free play', 'Quick recognition', 'Opening flow', 'Progress', 'Settings',
  ]);
  assert.ok(await mobile.locator('.menu-items').evaluate(menu => {
    const bounds = menu.getBoundingClientRect();
    let bottom = bounds.top;
    return [...menu.querySelectorAll('button')].every(button => {
      const row = button.getBoundingClientRect();
      const stacked = row.top >= bottom && row.width === bounds.width;
      bottom = row.bottom;
      return stacked;
    });
  }));
  assert.ok(await mobile.locator('.menu-item').last().evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await launch('Opening flow');
  await mobile.locator('#flow-lesson').selectOption('caro');
  assert.equal(await mobile.locator('#flow-caro-counter .flow-branch').count(), 2);
  await mobile.locator('#flow-lesson').selectOption('queens-gambit');
  await mobile.locator('.flow-reply').getByRole('button', {name: 'Queen’s Gambit Declined'}).click();
  assert.equal(await mobile.locator('#flow-queens-gambit-declined-opening h2').innerText(), 'Queen’s Gambit Declined');
  await mobile.locator('#flow-lesson').selectOption('queens-gambit');
  await launch('Slav Defense');
  assert.equal(await mobile.locator('#flow-lesson').inputValue(), 'slav');
  assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await menu();
  await launch('Settings');
  await mobile.locator('#random-pool summary').click();
  for (const id of ['italian','caro','sicilian','colle','fried-liver']) await mobile.locator('[data-enable="' + id + '"]').uncheck();
  await mobile.evaluate(() => {
    for (let i = 0; i < 11; i++) {
      const record = { lesson: 'italian', role: i < 5 ? 'opening' : 'counter',
        result: i === 10 ? 'unfinished' : 'complete', assisted: i === 9 };
      localStorage.setItem('chess-openings:drill:past-' + i, JSON.stringify(record));
    }
  });
  await mobile.reload();
  for (const label of ['Learn openings','Learn counters','Play openings','Play counters']) {
    await menu();
    const guided = label.startsWith('Learn');
    const counter = label.endsWith('counters');
    await setPractice(mobile, counter ? 'counter' : 'opening', guided);
    assert.equal(await mobile.getByRole('button', {name: /^(Free play|Quick recognition|Opening flow)$/}).count(), 0);
    assert.equal(await mobile.locator('.picker-tools button').first().innerText(), 'Random');
    assert.equal(await mobile.locator('.picker-row').count(), practiceLessons.length);
    const previews = await mobile.locator('.picker-row').evaluateAll(rows => rows.map(row => ({
      id: row.dataset.act.slice(5), difficulty: row.closest('.skill-group').querySelector('h2').textContent,
      firstSquare: row.querySelector('.square').dataset.square,
      pieces: Object.fromEntries([...row.querySelectorAll('.square img')].map(img =>
        [img.parentElement.dataset.square, img.getAttribute('src').split('/').at(-1).split('.')[0]])),
    })));
    for (const preview of previews) {
      const lesson = practiceLessons.find(l => l.id === preview.id);
      const expected = new Chess();
      for (const san of (counter ? lesson.counterLines : lesson.opening)[0].moves.split(' ')) expected.move(san);
      assert.deepEqual(preview.pieces, Object.fromEntries(expected.board().flat().filter(Boolean)
        .map(piece => [piece.square, piece.color + piece.type.toUpperCase()])));
      assert.equal(preview.firstSquare, (lesson.color === 'w') !== counter ? 'a8' : 'h1');
      assert.equal(preview.difficulty, lesson.difficulty === 'Beginner' ? 'Easy' : lesson.difficulty);
    }
    assert.equal(await mobile.locator('.opening-picker summary, .opening-picker .variation-reference').count(), 0);
    assert.equal(await mobile.getByRole('button', {name:/^Details for /}).count(), practiceLessons.length);
    await checkMastery(mobile, 'italian', counter ? '★★★★☆' : '★★★★★');
    await checkMastery(mobile, 'london', '☆☆☆☆☆');
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await launch('Random');
    await mobile.getByText('Your move', { exact: true }).waitFor();
    const own = mobile.locator('.board-side').filter({hasText: 'You ·'});
    const style = await own.locator('strong').innerText();
    if (!guided && counter) assert.equal(style, 'Mystery opening');
    else assert.match(style, /London System/);
    assert.ok(await own.locator('button[aria-haspopup="dialog"]').isVisible());
    assert.equal(await mobile.locator('.board-heading .opening-tagline').count(), 0);
    if (guided) assert.equal(await mobile.locator('.move-help p').count(), 1);
    if (!guided && counter) assert.equal(await mobile.locator('[data-act="hint"]').count(), 0);
    assert.equal(await mobile.locator('button.hint-from').count() > 0, guided);
    assert.equal(await mobile.locator('.square').first().getAttribute('data-square'), counter ? 'h1' : 'a8');
    assert.equal(await mobile.locator('.coach-card [data-act="end"]').count(), 0);
    await menu();
    await launch(!guided && counter ? 'End game' : 'End practice');
  }
  // Follow one exact line from the normal menu and check only the variation actually completed.
  for (const [label, lessonId, variationId, prior, peek] of [
    ['Learn openings', 'italian', 'two-knights', 'To do'],
    ['Learn openings', 'queens-gambit-declined', 'pin', 'To do'],
    ['Play openings', 'italian', 'two-knights', 'Guided'],
    ['Play openings', 'sicilian', 'closed', 'To do', 'flow'],
    ['Play openings', 'caro', 'exchange', 'To do', 'steps'],
    ['Play openings', 'caro', 'exchange', 'Assisted'],
  ]) {
    await menu();
    await setPractice(mobile, label.endsWith('counters') ? 'counter' : 'opening', label.startsWith('Learn'));
    await showVariations(mobile, lessonId);
    const option = mobile.locator('[data-act="pick:' + lessonId + ':' + variationId + '"]');
    const article = mobile.locator('dialog[open] .study-branch').filter({has: option});
    assert.equal(await article.locator('small').innerText(), prior);
    const lesson = lessons.find(l => l.id === lessonId);
    const variation = lesson.opening.find(b => b.id === variationId);
    assert.equal(await article.locator('h4').innerText(), variation.miniName);
    assert.equal(await article.locator('.variation-reference').innerText(), variation.name);
    await option.click();
    assert.equal(await mobile.locator('.variation-label').count(), 0);
    if (!label.startsWith('Learn')) {
      await menu();
      await launch('Opening flow');
      await launch(peek === 'flow' ? 'View flow' : 'Keep playing');
      if (peek === 'flow') {
        assert.equal(await mobile.locator('#flow-lesson').inputValue(), lessonId);
        await launch('Back to board');
      }
      await mobile.locator('.board-side').filter({hasText:'You ·'}).locator('.opening-link').click();
      if (peek !== 'flow') await launch(peek ? 'View steps' : 'Keep playing');
      if (peek) {
        const sheet = mobile.locator('dialog[open]');
        assert.equal(await sheet.locator('.study-branch h4').innerText(), variation.miniName);
        assert.equal(await sheet.locator('.study-branch .variation-reference').innerText(), variation.name);
        assert.equal(await sheet.locator('.step-list li').count(), variation.moves.split(' ').length);
        await launch('Close');
      }
    }
    const position = new Chess();
    for (const san of variation.moves.split(' ')) {
      const move = position.move(san);
      if (move.color !== lesson.color) continue;
      await mobile.getByText('Your move', {exact:true}).waitFor();
      assert.equal(await mobile.locator('button.hint-from').count() > 0, label.startsWith('Learn'));
      if (lessonId === 'caro' && san === 'cxd5') {
        assert.deepEqual(await mobile.locator('.board-side .material-score').allTextContents(), ['+1 pt', '−1 pt']);
        assert.equal(await mobile.locator('[data-color="w"] .capture-group .black-piece').count(), 1);
      }
      await mobile.locator('button[data-square="' + move.from + '"]').click();
      await mobile.locator('button[data-square="' + move.to + '"]').click();
      assert.ok((await fullHistory(mobile)).startsWith(numbered(position.history())));
      if (lessonId === 'caro' && san === 'cxd5') {
        assert.deepEqual(await mobile.locator('.board-side .material-score').allTextContents(), ['0 pts', '0 pts']);
        assert.equal(await mobile.locator('[data-color="b"] .capture-group .white-piece').count(), 1);
      }
    }
    if (label.startsWith('Learn')) await launch('Skip question');
    await launch('Summary');
    assert.equal(await mobile.locator('dialog .review h1').innerText(), lesson.name);
    const review = mobile.locator('dialog[open] .review');
    assert.deepEqual(await review.locator('button:visible').allTextContents(),
      [label.startsWith('Learn') || peek ? 'Try without help' : 'Back to list']);
    await launch('Close');
    await menu();
    await setPractice(mobile, 'opening', label.startsWith('Learn'));
    await showVariations(mobile, lessonId);
    assert.equal(await article.locator('small').innerText(), peek ? 'Assisted' : label.startsWith('Learn') ? 'Guided' : 'Independent');
    if (lessonId === 'caro' || lessonId === 'sicilian')
      assert.equal(await mobile.locator('dialog[open] .study-mastery .mastery-stars').innerText(), peek ? '☆☆☆☆☆' : '★☆☆☆☆');
    const sibling = lesson.opening.find(b => b.id !== variationId);
    assert.equal(await mobile.locator('dialog[open] .variation-practice')
      .filter({has:mobile.locator('[data-act="pick:' + lessonId + ':' + sibling.id + '"]')}).locator('small').innerText(), 'To do');
    await mobile.reload();
  }
  report('named variations as White and Black follow their selected replies and keep separate guided and independent checks');
  await menu();
  await launch('Settings');
  await mobile.locator('#random-pool summary').click();
  await mobile.locator('[data-enable="london"]').uncheck();
  await menu();
  await setPractice(mobile, 'counter', false);
  await launch('Random');
  await mobile.getByText('Enable an opening to start random practice.').waitFor();
  await menu();
  await setPractice(mobile, 'counter', false);
  await mobile.locator('[data-act="pick:italian"]').click();
  await mobile.getByText('Your move', { exact: true }).waitFor();
  assert.equal(await mobile.locator('.board-side[data-color="b"] strong').innerText(), 'Learning Two Knights Defense');
  assert.equal(await mobile.locator('button.hint-from').count(), 0);
  for (let turn = 0; turn < 4; turn++) {
    const board = new Chess();
    board.loadPgn(await fullHistory(mobile));
    const move = turn === 0 ? board.move('a6') : board.moves({ verbose: true })[0];
    await mobile.locator('button[data-square="' + move.from + '"]').click();
    await mobile.locator('button[data-square="' + move.to + '"]').click();
    await mobile.getByText('Your move', {exact:true}).waitFor();
  }
  await menu();
  await launch('End game');
  assert.equal(await mobile.locator('dialog[open]').count(), 0);
  for (const [id, opening, counter, moves] of [
    ['italian', 'Italian Game', 'Two Knights Defense', ['e7e5', 'b8c6', 'g8f6']],
    ['queens-gambit', 'Queen’s Gambit', 'Queen’s Gambit Declined', ['d7d5', 'e7e6']],
  ]) {
    await menu();
    await setPractice(mobile, 'counter', true);
    await mobile.locator('[data-practice-role="counter"] [data-act="pick:' + id + '"]').click();
    const heading = mobile.locator('.board-heading');
    const target = heading.locator('[data-act="details:' + id + ':counter"]');
    const opponent = heading.locator('[data-act="details:' + id + ':opening"]');
    for (const [index, move] of moves.entries()) {
      await mobile.getByText('Your move', {exact: true}).waitFor();
      assert.equal(await target.locator('strong').innerText(), 'Learning ' + counter);
      if (index === moves.length - 1) {
        assert.equal(await heading.locator('[data-color="w"] .side-name').innerText(), 'Milo · Intermediate');
        assert.equal(await opponent.locator('strong').innerText(), opening);
      }
      for (const square of [move.slice(0, 2), move.slice(2)])
        await mobile.locator('button[data-square="' + square + '"]').click();
    }
    await target.getByText(counter, {exact: true}).waitFor();
    assert.equal(await heading.locator('.opening-link').count(), 2);
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await launch('Undo');
    assert.equal(await target.locator('strong').innerText(), 'Learning ' + counter);
    assert.equal(await opponent.locator('strong').innerText(), opening);
    await menu();
    await launch('End practice');
  }
  report('practice distinguishes targets, current positions and completed lines, including after undo');
  await menu();
  await setPractice(mobile, 'opening', true);
  await mobile.locator('[data-act="pick:colle"]').click();
  await mobile.getByText('Learning Colle–Zukertort System', { exact: true }).waitFor();
  await menu();
  await launch('End practice');
  await menu();
  await launch('Quick recognition');
  await mobile.locator('.answers .answer').first().waitFor();
  await menu();
  await launch('Free play');
  await launch('End session');
  await mobile.locator('.player-row strong').filter({ hasText: 'Free play' }).first().waitFor();
  await mobile.getByText('Your move', { exact: true }).waitFor();
  const previousMoves = await mobile.locator('.moves').innerText();
  await menu();
  await launch('Free play');
  assert.equal(await mobile.locator('.moves').innerText(), previousMoves);
  await mobile.close();
  report('flat mobile navigation, direct opening practice, persistent pool and one-tap recognition');
  await click('nav:settings');
  await waitText('Ready offline. All ' + practiceLessons.length + ' lessons are on this device.');
  await page.locator('[data-setting="voice"]').uncheck();
  assert.equal(await page.locator('[data-enable]').count(), practiceLessons.length);
  assert.deepEqual((await page.locator('[data-enable]:checked').evaluateAll(items => items.map(el => el.dataset.enable))).sort(),
    ['caro','colle','fried-liver','italian','london','sicilian']);
  await setPractice(page, 'opening', true);
  await page.getByRole('searchbox').fill("Queen's Gambit Declined");
  assert.ok(await page.locator('[data-act="pick:queens-gambit-declined"]').isVisible());
  assert.equal(await page.locator('.opening-picker .variation-practice').count(), 0);
  await page.getByRole('searchbox').fill('Two knights out');
  assert.ok(await page.locator('[data-act="pick:italian"]').isVisible());
  await page.getByRole('searchbox').fill('');
  await click('study:colle');
  await waitText('Print study sheet');
  const study = page.getByRole('dialog', {name: 'Opening study sheet'});
  const sections = study.locator('.study-section');
  const openingSetup = sections.first().locator('.study-sequence').first();
  const counterSetup = sections.last().locator('.study-sequence').first();
  assert.equal(await openingSetup.locator('.square').first().getAttribute('data-square'), 'a8');
  assert.equal(await counterSetup.locator('.square').first().getAttribute('data-square'), 'h1');
  const originalCounter = await counterSetup.locator('figcaption').innerText();
  await openingSetup.getByRole('button', {name:'1. d4', exact:true}).press('Enter');
  assert.equal(await openingSetup.locator('.square.last-from').getAttribute('data-square'), 'd2');
  const movedPawn = openingSetup.locator('.square.last[data-square="d4"] img');
  assert.ok(await movedPawn.evaluate(async img => { await img.decode(); return img.alt.includes('white pawn'); }));
  assert.match(await openingSetup.locator('figcaption').innerText(), /d2 → d4\s+Black to move/);
  assert.equal(await counterSetup.locator('figcaption').innerText(), originalCounter);
  const variations = study.locator('.study-branch');
  assert.equal(await variations.locator('.study-position').count(), await variations.count());
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('#app').isVisible(), false);
  assert.equal(await page.locator('.study-section').count(), 2);
  assert.ok(await movedPawn.isVisible());
  await page.pdf({ path: join(tmp, 'study.pdf'), format: 'A4', printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  await close();
  report(practiceLessons.length + ' toggles, six defaults, printable two-sided study sheet');

  await setPractice(page, 'opening', false);
  await showVariations(page, 'london');
  await click('pick:london:quiet');
  await waitText('Let’s play the London System.');
  const road = new Chess(),
    alt = lessons.find((l) => l.id === 'london').opening[0].alternatives[0].split(' ');
  for (const san of alt) {
    const m = road.move(san);
    if (m.color === 'w') {
      await playMove(m.from, m.to);
      if (san === 'Bf4') await waitText(lessons.find(l => l.id === 'london').strengths[0]);
    }
  }
  const summaryButton = page.getByRole('button', { name: 'Summary', exact: true });
  await summaryButton.waitFor();
  assert.equal(await page.locator('dialog[open], .review, .hint-from').count(), 0);
  const completionCaption = await page.locator('.speech').innerText();
  assert.ok(lessons.find(l => l.id === 'london').strengths.some(plan =>
    completionCaption === 'You played the London System. ' + plan));
  let rec = (await branchRecord()).find((r) => r.lesson === 'london');
  assert.equal(rec.assisted, false);
  assert.equal(rec.branch, 'quiet');
  assert.equal(rec.result, 'complete');
  await click('summary');
  await page.getByRole('dialog').getByRole('heading', {name: 'London System', exact: true}).waitFor();
  await close();
  await waitText('Your move');
  const livePosition = new Chess();
  livePosition.loadPgn(await fullHistory(page));
  const nextMove = livePosition.moves({ verbose: true })[0];
  await playMove(nextMove.from, nextMove.to);
  await waitText('Your move');
  const continued = new Chess();
  continued.loadPgn(await fullHistory(page));
  assert.equal(continued.history().length, livePosition.history().length + 2);
  assert.deepEqual((await branchRecord()).find(r => r.id === rec.id), rec);
  await click('summary');
  report('London completion stays on board, opens an optional summary and plays on with credit preserved');
  await close();
  await setPractice(page, 'counter', false);
  const seen = [];
  for (let i = 0; i < 2; i++) {
    await showVariations(page, 'caro');
    await click('pick:caro:' + lessons.find(l => l.id === 'caro').counterLines[i].id);
    await click('hint');
    while (!(await summaryButton.count())) {
      const origin = page.locator('button.hint-from').first();
      await origin.waitFor();
      await origin.click();
      if (await page.locator('button.hint-to[data-square="e5"]').count())
        assert.match(await page.locator('.move-help').innerText(), /e5/);
      await page.locator('button.hint-to').first().click();
      await page.waitForFunction(
        () =>
          document.querySelector('button.hint-from') ||
          document.querySelector('[data-act="summary"]'),
      );
    }
    const latest = (await branchRecord())
      .filter((r) => r.lesson === 'caro')
      .sort((a, b) => b.date - a.date)[0];
    assert.equal(latest.assisted, true);
    assert.equal(latest.result, 'complete');
    seen.push(latest.branch);
    await click('summary');
    if (i === 1) {
      const retry = page.locator('dialog[open]').getByRole('button', {name: 'Try without help'});
      assert.equal(await retry.getAttribute('data-act'), 'continue:caro:counter:memory:' + latest.branch);
      await retry.click();
      await waitText('Your move');
      assert.equal(await page.locator('.hint-from, .hint-to').count(), 0);
      assert.match(await page.locator('[data-color="w"] strong').innerText(), /^Learning /);
      await click('end');
    }
    if (await page.locator('dialog[open]').count()) await close();
    await setPractice(page, 'counter', false);
  }
  assert.equal(new Set(seen).size, 2);
  report('counter variations, board highlights, hint reclassification, both Caro-Kann continuations');

  await setPractice(page, 'opening', true);
  await context.setOffline(true);
  await click('mute');
  await showVariations(page, 'london');
  await click('pick:london:quiet');
  const isPlaying = id => page.waitForFunction(id => window.latestAudio?.src.includes('/' + id + '-') &&
    window.latestAudio.currentTime > 0 && !window.latestAudio.paused, id);
  await isPlaying('intro-london');
  await playMove('d2', 'd4');
  await page.locator('.move-help').getByText(/On f4 your bishop stays active/).waitFor();
  assert.ok(await page.evaluate(() => window.latestAudio.src.includes('/intro-london-')));
  assert.equal(await page.locator('.speech').count(), 0);
  await playMove('c1', 'f4');
  await page.waitForFunction(() => document.querySelectorAll('.hint-to').length === 1);
  await isPlaying('strength-london');
  assert.ok(await page.evaluate(() => window.finishedClips.some(src => src.includes('/intro-london-'))));
  const help = page.locator('.move-help');
  assert.equal(await help.locator('p').count(), 1);
  await page.locator('[data-square="e2"]').click();
  assert.equal(await help.locator('p').count(), 1);
  assert.match(await help.innerText(), /Pawn to e3.*Support d4/);
  await page.locator('[data-square="g1"]').click();
  assert.equal(await help.locator('p').count(), 1);
  assert.match(await help.innerText(), /Knight to f3/);
  assert.ok(await page.evaluate(() => window.latestAudio.src.includes('/strength-london-')));
  await click('end');
  await page.reload();
  await setPractice(page, 'opening', true);
  await showVariations(page, 'london');
  await click('pick:london:quiet');
  await playMove('d2', 'd4');
  await playMove('c1', 'f4');
  await isPlaying('strength-london');
  await click('mute');
  await context.setOffline(false);
  await click('end');
  await setPractice(page, 'counter', false);
  await click('pick:random');
  await waitText('Mystery opening');
  assert.equal(await page.locator('.hint-from,.hint-to,.move-help').count(), 0);
  await click('end');
  await setPractice(page, 'opening', true);
  report('multi-move teaching and concealed mixed-counter practice');

  await context.setOffline(true);
  await page.reload();
  await click('nav:settings');
  await page.locator('#strength').selectOption('Beginner');
  await setPractice(page, 'opening', true);
  await click('pick:italian');
  await playMove('a2', 'a3');
  await page.locator('button.hint-from').first().waitFor();
  assert.ok((await page.locator('.moves').innerText()).startsWith('1. a3 '));
  await click('end');
  await setPractice(page, 'opening', true);
  report('offline opponent worker replies to an unexpected move and provides a legal teaching hint');
  await page.setViewportSize({ width: 390, height: 844 });
  const targets = ['italian', 'london', 'caro', 'sicilian', 'fried-liver', 'colle', 'scotch'];
  const previousClues = new Map();
  for (let run = 0; run < 2; run++) {
    await click(run ? 'start' : 'session:quick');
    await page.locator('.answers .answer').first().waitFor();
    if (run === 0) {
      await waitText('Your guess');
      const finalMoves = await page.locator('.moves').innerText();
      assert.equal(finalMoves, '2. Nf3 Nc6 3. Bc4');
      await page.waitForTimeout(800);
      assert.equal(await page.locator('.moves').innerText(), finalMoves);
      const box = await page.locator('.answers').boundingBox();
      assert.ok(box.y + box.height < 845, 'mobile board and answers should fit together');
      await page.setViewportSize({ width: 844, height: 390 });
      const landscapeBoard = await page.locator('#live-board').boundingBox();
      const landscapeAnswers = await page.locator('.answers').boundingBox();
      assert.ok(landscapeAnswers.x > landscapeBoard.x + landscapeBoard.width);
      assert.ok(landscapeAnswers.y + landscapeAnswers.height <= 390, 'all four answers fit next to the landscape board');
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(await page.locator('.moves').innerText(), finalMoves, 'rotation preserves the live round');
    }
    for (let i = 0; i < 7; i++) {
      const options = page.locator('.answers .answer');
      await options.first().waitFor();
      await waitText('Which opening is this?');
      const attrs = await options.evaluateAll((elements) => elements.map((el) => el.dataset.act));
      const key =
        run === 1 && i < 2
          ? attrs.find((v) => !v.endsWith(':' + targets[i]))
          : 'guess:' + i + ':' + targets[i];
      const listen = run === 0 && i === 0;
      if (listen) await click('mute');
      await click(key);
      await waitText('Round complete');
      const correct = key.endsWith(':' + targets[i]);
      const lesson = lessons.find(l => l.id === targets[i]);
      const prefix = (correct ? 'Correct! ' : 'Not quite. ') + 'That’s the ' + lesson.name + '. ';
      const feedback = await page.locator('.coach-copy .speech').innerText();
      assert.ok(feedback.startsWith(prefix));
      const clue = feedback.slice(prefix.length);
      assert.ok(lesson.recognitionClues.includes(clue));
      assert.notEqual(previousClues.get(lesson.id), clue);
      previousClues.set(lesson.id, clue);
      assert.equal(await options.count(), 0);
      const stoppedTime = await page.locator('#timer').innerText();
      await page.waitForTimeout(400);
      assert.equal(await page.locator('#timer').innerText(), stoppedTime);
      if (listen) {
        const index = lesson.recognitionClues.indexOf(clue);
        const clipId = index ? 'quiz-' + lesson.id + '-' + (index + 1) : 'recognize-' + lesson.id;
        await page.waitForFunction(id => window.latestAudio?.src.includes('/' + id + '-') &&
          window.latestAudio.currentTime > window.latestAudio.duration / 2, clipId, {timeout: 18000});
        assert.equal(await page.locator('.speech').innerText(), feedback);
        await page.waitForFunction(id => window.finishedClips.some(src => src.includes('/' + id + '-')), clipId,
          {timeout: 18000});
        await click('mute');
      }
    }
    await waitText('Your results');
    assert.equal(await page.locator('.score-pair b').first().textContent(), run === 0 ? '7/7' : '5/7');
    const next = page.locator('.result-actions > .primary');
    if (!run) assert.equal(await next.innerText(), 'Race the clock again');
    else {
      const missedName = await page.locator('.run-table > div').filter({has: page.locator('.negative')})
        .first().locator('span:nth-child(2)').evaluate(el => el.firstChild.textContent);
      assert.equal(await next.innerText(), 'Practice ' + missedName);
    }
  }
  await click('nav:progress');
  await click('progress:runs');
  assert.equal(await page.locator('.past-run').count(), 2);
  const runs = await page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith('chess-openings:run:'))
      .map((k) => JSON.parse(localStorage.getItem(k))),
  );
  assert.deepEqual(runs.map((r) => r.score).sort(), [5, 7]);
  for (const r of runs) {
    assert.equal(new Set(r.results.map((x) => x.target)).size, 7);
    assert.equal(
      r.total,
      r.results.reduce((s, x) => s + x.ms, 0),
    );
  }
  assert.ok(runs.find((r) => r.score === 5).total < runs.find((r) => r.score === 7).total);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.reload();
  await click('nav:progress');
  await click('progress:runs');
  assert.equal(await page.locator('.past-run').count(), 2);
  report('mobile offline animated seven-opening runs, correct timing and scores, persistent history');
  await click('nav:settings');
  await page.locator('#random-pool summary').click();
  await page.locator('[data-enable="dutch"]').check();
  await setPractice(page, 'opening', true);
  await click('study:dutch');
  await waitText('Print study sheet');
  await close();
  await setPractice(page, 'opening', true);
  await click('pick:dutch');
  await playMove('f7', 'f5');
  await click('end');
  await setPractice(page, 'opening', true);
  report('offline newly enabled lesson, printed lines and play as Black');

  // Failed and successful updates from the same URL while a live drill is in progress.
  await context.setOffline(false);
  await page.setViewportSize({ width: 1280, height: 860 });
  await click('pick:dutch');
  await page.locator('.turn-label').waitFor();
  await click('nav:settings');
  live = 1;
  broken = true;
  async function updateOutcome() {
    return page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return await new Promise(async (resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('worker install timed out')), 14000);
        reg.addEventListener(
          'updatefound',
          () => {
            const w = reg.installing;
            w.addEventListener('statechange', () => {
              if (['redundant', 'installed', 'activated'].includes(w.state)) {
                clearTimeout(timeout);
                resolve(w.state);
              }
            });
          },
          { once: true },
        );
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
  await context.setOffline(true);
  assert.equal(
    await page.evaluate(async () => {
      const r = await fetch('./media/icon-512.png');
      return r.status;
    }),
    200,
  );
  broken = false;
  // Return online and wait for the foreground update check to finish.
  await context.setOffline(false);
  await page.waitForFunction(
    async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
    null,
    { timeout: 20000 },
  );
  assert.ok((await page.locator('#screen').innerText()).includes('v9.0.0'));
  await click('nav:practice');
  await click('end');
  await page.waitForFunction(
    () => [...document.querySelectorAll('.board-side strong')].some(label => label.textContent === 'Free play'),
    null,
    { timeout: 12000 },
  );
  await context.setOffline(true);
  await page.reload();
  await click('nav:settings');
  assert.ok((await page.locator('#screen').innerText()).includes('v9.0.1'));
  await click('nav:progress');
  await click('progress:runs');
  assert.equal(await page.locator('.past-run').count(), 2);
  assert.ok((await branchRecord()).some((r) => r.lesson === 'london' && r.result === 'complete'));
  assert.deepEqual(errors, []);
  report(
    'interrupted update keeps A playable; B waits for the drill, activates, preserves history and reopens offline',
  );
} finally {
  if (browser) await browser.close();
  if (server) await new Promise((done) => server.close(done));
  await rm(tmp, { recursive: true, force: true });
}
