// Optional playback regression check using playwright-core and installed Chrome.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const url = pathToFileURL(resolve(process.argv[2] || 'coach-voice/jimmy/pack/preview.html'));
const pack = JSON.parse(await readFile(new URL('pack.json', url), 'utf8'));
const clip = pack.clips.find(({ duration, cues }) => duration >= 2 && new Set(cues.map(c => c.mouth)).size === 3);
assert.ok(clip, 'Expected a spoken phrase with three mouth states');
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url.href);
  await page.selectOption('#phrase', clip.id);
  const dimensions = await page.locator('#portrait').evaluate(async el => {
    const image = new Image();
    image.src = el.style.backgroundImage.slice(5, -2);
    await image.decode();
    return [image.naturalWidth / 3, image.naturalHeight];
  });
  assert.equal(dimensions[0], dimensions[1] / pack.artwork.rows);
  assert.equal(await page.locator('#phrase option').count(), pack.clips.length);
  // Decode every shipped file in Chromium as a cross-check on the FFmpeg cue generator.
  for (const item of pack.clips) {
    const bytes = await readFile(new URL(item.audio, url));
    const result = await page.evaluate(async ({ base64, cues }) => {
      const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
      const context = new OfflineAudioContext(1, 1, 16000);
      const decoded = await context.decodeAudioData(bytes.buffer);
      const samples = decoded.getChannelData(0);
      const levels = [];
      for (let start = 0; start < samples.length; start += 800) {
        const window = samples.subarray(start, start + 800);
        levels.push(Math.sqrt(window.reduce((sum, x) => sum + x * x, 0) / window.length));
      }
      const peak = levels.slice().sort((a, b) => a - b)[Math.floor(levels.length * 0.95)];
      const aligned = levels.filter((level, i) => {
        const mouth = level < Math.max(0.008, peak * 0.13) ? 0 : level > peak * 0.6 ? 2 : 1;
        return cues.findLast(c => c.at <= i / 20)?.mouth === mouth;
      }).length;
      return { duration: decoded.duration, agreement: aligned / levels.length };
    }, { base64: bytes.toString('base64'), cues: item.cues });
    assert.ok(Math.abs(result.duration - item.duration) < 0.05, item.id + ' audio duration');
    assert.ok(result.agreement >= 0.94, item.id + ' mouth agreement ' + result.agreement);
  }
  await page.click('#play');
  await page.waitForFunction(() => document.querySelector('audio').currentTime > 0.08);
  // Sample the same animation frames users see and compare stable intervals to the audio clock.
  const seen = await page.evaluate(async clip => {
    const audio = document.querySelector('audio');
    const portrait = document.querySelector('#portrait');
    const observed = new Set();
    await new Promise((done, reject) => {
      const deadline = performance.now() + 10000;
      const sample = () => {
        if (performance.now() > deadline) return reject(Error('Playback timeout'));
        const time = audio.currentTime;
        const cue = clip.cues.findLast(c => c.at <= time);
        if (!audio.ended && cue && time - cue.at > 0.035) {
          const actual = parseFloat(portrait.style.backgroundPositionX) / 50;
          if (actual !== cue.mouth) return reject(Error('Mouth mismatch at ' + time));
          observed.add(actual);
        }
        if (audio.ended) done(); else requestAnimationFrame(sample);
      };
      sample();
    });
    return [...observed].sort();
  }, clip);
  assert.deepEqual(seen, [0, 1, 2]);
  const column = () => page.locator('#portrait').evaluate(el => parseFloat(el.style.backgroundPositionX));
  assert.equal(await column(), 0);
  await page.click('#play');
  await page.locator('audio').evaluate(audio => { audio.pause(); audio.currentTime = 0.5; });
  assert.equal(await column(), 0);
  await page.locator('audio').evaluate(audio => { audio.playbackRate = 1.5; return audio.play(); });
  await page.waitForFunction(() => parseFloat(document.getElementById('portrait').style.backgroundPositionX) > 0);
  const alternate = Object.keys(pack.artwork.poses).find(pose => pose !== clip.pose);
  if (alternate) {
    const swapped = await page.evaluate(pose => {
      const audio = document.querySelector('audio'), portrait = document.querySelector('#portrait');
      const time = audio.currentTime, src = audio.currentSrc;
      const select = document.getElementById('emotion');
      select.value = pose;
      select.dispatchEvent(new Event('change'));
      return { continuous: !audio.paused && src === audio.currentSrc && Math.abs(audio.currentTime - time) < 0.04,
        row: parseFloat(portrait.style.backgroundPositionY), column: parseFloat(portrait.style.backgroundPositionX) / 50,
        time: audio.currentTime };
    }, alternate);
    assert.ok(swapped.continuous);
    assert.ok(Math.abs(swapped.row - pack.artwork.poses[alternate] * 100 / (pack.artwork.rows - 1)) < 0.001);
    assert.equal(swapped.column, clip.cues.findLast(cue => cue.at <= swapped.time).mouth);
  }
  await page.click('#gestures button');
  assert.equal(await page.locator('audio').evaluate(audio => audio.paused), true);
  await page.waitForFunction(() => parseFloat(document.getElementById('portrait').style.backgroundPositionX) > 0);
  await page.click('#stop');
  assert.equal(await column(), 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.click('#play');
  await page.waitForFunction(() => document.querySelector('audio').currentTime > 0.4);
  assert.equal(await column(), 0);
  await page.selectOption('#phrase', pack.clips.find(c => c.id !== clip.id).id);
  assert.equal(await page.locator('audio').evaluate(audio => audio.paused), true);
  assert.deepEqual(errors, []);
  console.log('Verified', pack.clips.length, 'decoded clips. Passed local-file playback, cue timing, interruptions, gestures and reduced motion.');
} finally { await browser.close(); }
