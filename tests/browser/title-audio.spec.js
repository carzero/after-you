import { startGame } from '../start.js';
import { test, expect } from '@playwright/test';
import { launchOptions, monitorTitleAudio, expectTitle } from './audio-monitor.js';

test.beforeEach(monitorTitleAudio);
test.use({launchOptions:launchOptions('no-user-gesture-required')});

test('the first screen plays without input and switches cleanly between menus and game', async ({page}) => {
  // Observe from inside the page. A Playwright evaluation can activate Chromium
  // before the title track finishes decoding on a busy test machine.
  await page.addInitScript(() => {
    const timer = setInterval(() => {
      if (!window.heard?.()) return;
      clearInterval(timer);
      console.debug('title playback detected');
    }, 50);
  });
  const playing = page.waitForEvent('console', msg => msg.text() === 'title playback detected');
  await page.goto('/');
  await playing;
  expect(await page.evaluate(() => window.firstLoopBeforeInput)).toBe(true);
  await expectTitle(page);
  await page.click('#leaderboard-open');
  expect(await page.evaluate(() => window.loops())).toEqual([]);
  await page.click('#leaderboard-close');
  await expectTitle(page);
  await startGame(page);
  await expect(page.locator('#lobby')).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.loops())).toEqual([34]);
  await page.click('#pause');
  await page.click('#pause-home');
  await expectTitle(page);
});

test('saved music preference remains off at launch, turning it on starts the title', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('after-you.save.v1',
    JSON.stringify({version:1,settings:{music:false}})));
  await page.goto('/');
  await page.click('#lobby-title');
  await expect(page.locator('#title-audio')).toBeHidden();
  expect(await page.evaluate(() => window.loops())).toEqual([]);
  await page.click('#title-settings');
  await expect(page.locator('#music')).not.toBeChecked();
  await page.check('#music');
  await page.click('#settings .primary');
  await expectTitle(page);
});

test('a delayed title track never holds up or replaces chapter music', async ({page}) => {
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  const track = /\/bgm_title[^/?]*\.mp3$/;
  await page.route(track, async route => { await hold; await route.continue(); });
  const pending = page.waitForRequest(track);
  await page.goto('/');
  await pending;
  await startGame(page);
  await expect(page.locator('#lobby')).toBeHidden();
  const loaded = page.waitForResponse(track);
  release();
  await loaded;
  await expect.poll(() => page.evaluate(() => window.loops())).toEqual([34]);
  await page.click('#pause');
  await page.click('#pause-home');
  await expectTitle(page);
});
