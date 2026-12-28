import { startGame } from '../start.js';
import { test, expect } from '@playwright/test';
import { launchOptions, monitorTitleAudio, expectTitle } from './audio-monitor.js';
import { endingIds, ENDINGS } from '../../src/endings.js';

test.beforeEach(monitorTitleAudio);
test.use({ launchOptions:launchOptions('no-user-gesture-required'), viewport:{width:390,height:844} });

async function seed(page, data) {
  await page.addInitScript(data => {
    Math.random = () => 0;
    if (!localStorage.getItem('after-you.save.v1'))
      localStorage.setItem('after-you.save.v1', JSON.stringify({version:1, ...data}));
  }, data);
}
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('after-you.save.v1')));
const loops = page => page.evaluate(() => window.loops());
const snap = (page,name) => page.screenshot({path:`test-results/endings-${name}.png`,animations:'disabled'});
async function fits(page) {
  const size = await page.locator('#ending-album').evaluate(d => [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight]);
  expect(size).toEqual([0,0]);
}

test('a fall grants nothing, the fifth crossing unlocks once and still allows the next climb', async ({page}) => {
  await page.clock.install({time:new Date('2026-11-27')});
  await page.clock.pauseAt(new Date('2026-11-27T00:00:01Z'));
  await seed(page, {chapterComplete:true,stamps:{duck:4,potato:2}});
  await page.goto('/');
  await page.click('[data-character="duck"]');
  await startGame(page);
  await expect(page.locator('#lobby')).toBeHidden();
  await page.clock.runFor(2800);
  await page.click('#right');
  await page.clock.runFor(4400);
  await expect(page.locator('#result')).toBeVisible();
  await expect(page.locator('#result-ending')).toBeHidden();
  expect((await saved(page)).stamps.duck).toBe(4);
  await page.click('#retry');
  await expect(page.locator('#result')).toBeHidden();
  await page.clock.runFor(2800);
  for (let i=0; i<8; i++) {
    await page.click('#left');
    await page.clock.runFor(470);
  }
  await expect(page.locator('#result-ending')).toContainText('새 엔딩 열기');
  expect((await saved(page)).stamps).toEqual({potato:2,pigeon:0,duck:5,rabbit:0});
  await snap(page,'result');
  await page.click('#result-ending');
  await expect(page.locator('.wish-letter')).toContainText(ENDINGS.duck.wish);
  await page.keyboard.press('Escape');
  await page.click('#next');
  await expect(page.locator('#stage-label')).toContainText('02');
  await page.reload();
  await expect(page.locator('#endings-open.unread')).toContainText('1/4');
  await page.click('#endings-open');
  await expect(page.locator('[data-ending="duck"]')).toContainText('새 엔딩');
  await page.click('[data-ending="duck"]');
  await page.click('#letter-open');
  await expect(page.locator('.ending-page')).toContainText(ENDINGS.duck.line);
  await page.reload();
  await expect(page.locator('#endings-open.unread')).toHaveCount(0);
  await page.click('#endings-open');
  await expect(page.locator('[data-ending="duck"]')).toContainText('다시 보기');
  expect((await saved(page)).seenEndings).toEqual(['duck']);
});

test('locked letters never load their art, and the album fits a small phone', async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  // Vite serves each imported URL as a small JS module during development.
  const media = [];
  page.on('response', r => {
    if (r.url().includes('/story/endings/') && (r.request().resourceType() === 'image' ||
      !r.headers()['content-type']?.includes('javascript'))) media.push(r.url());
  });
  await page.goto('/');
  await expectTitle(page);
  await snap(page,'title-320');
  await page.click('#endings-open');
  await expect(page.locator('[data-ending]:disabled')).toHaveCount(4);
  await expect(page.locator('.album-total')).toHaveText('0 / 4');
  await fits(page);
  await snap(page,'locked-320');
  await page.keyboard.press('Escape');
  await expectTitle(page);
  expect(media).toEqual([]);
  await page.evaluate(() => localStorage.setItem('after-you.save.v1', JSON.stringify({version:1,stamps:{potato:5}})));
  await page.reload();
  await page.click('#endings-open');
  await page.click('[data-ending="potato"]');
  expect(media).toEqual([]);
  await page.click('#letter-open');
  await page.locator('.ending-art').evaluate(img => img.decode());
  expect(media).toHaveLength(1);
  expect(media[0]).toContain('potato_v001');
});

test('four wishes and replies, replay, backgrounding, ending music and title return', async ({page}) => {
  await seed(page,{chapterComplete:true, stamps:Object.fromEntries(endingIds.map(id => [id,5]))});
  await page.goto('/');
  await expectTitle(page);
  await page.click('#endings-open');
  await expect(page.locator('.full-album')).toContainText('수집 완료');
  await snap(page,'full');
  for (const id of endingIds) {
    await page.click(`[data-ending="${id}"]`);
    await expect(page.locator('.ending-art')).toHaveCount(0);
    await expect(page.locator('.wish-letter')).toContainText(ENDINGS[id].wish);
    await fits(page);
    if (id === 'potato') await snap(page,'letter');
    await page.click('#letter-open');
    await expect(page.locator('.ending-page')).toContainText(ENDINGS[id].line);
    await page.locator('.ending-art').evaluate(img => img.decode());
    await expect.poll(() => loops(page)).toEqual([40]);
    if (id === 'potato') {
      for (const hidden of [true,false]) {
        await page.evaluate(hidden => {
          Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
          document.dispatchEvent(new Event('visibilitychange'));
        }, hidden);
        await expect.poll(() => loops(page)).toEqual(hidden ? [] : [40]);
      }
    }
    await snap(page,id);
    await fits(page);
    await page.click('#album-back');
    await expect(page.locator(`[data-ending="${id}"]`)).toContainText('다시 보기');
    expect(await loops(page)).toEqual([]);
  }
  await page.click('[data-ending="rabbit"]');
  await page.click('#letter-open');
  await expect.poll(() => loops(page)).toEqual([40]);
  await page.click('#album-close');
  await expectTitle(page);
  expect((await saved(page)).seenEndings).toEqual(endingIds);
});

test('muted and reduced motion settings apply to the reply at 320px', async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await seed(page, {stamps:{potato:5, pigeon:3},settings:{music:false,reducedMotion:true}});
  await page.goto('/');
  await page.click('#endings-open');
  await page.click('[data-ending="potato"]');
  await fits(page);
  await page.click('#letter-open');
  await page.locator('.ending-art').evaluate(img => img.decode());
  await expect(page.locator('.ending-page')).toHaveCSS('animation-name','none');
  await snap(page,'reply-320');
  await fits(page);
  await page.click('#album-close');
  expect(await loops(page)).toEqual([]);
});

test('landscape stays readable and a slow ending track cannot restart after closing', async ({page}) => {
  await page.setViewportSize({width:568,height:320});
  await seed(page, {chapterComplete:true,stamps:{rabbit:5, pigeon:3}});
  let release;
  const hold = new Promise(resolve => { release = resolve; });
  const track = /\/bgm_ending[^/?]*\.mp3$/;
  await page.route(track, async route => { await hold; await route.continue(); });
  await page.goto('/');
  await expectTitle(page);
  await page.click('#endings-open');
  await snap(page,'wide');
  await fits(page);
  await page.click('[data-ending="rabbit"]');
  await fits(page);
  const pending = page.waitForRequest(track);
  await page.click('#letter-open');
  await pending;
  await snap(page,'wide-reply');
  await fits(page);
  await page.click('#album-close');
  await expectTitle(page);
  const loaded = page.waitForResponse(track);
  release();
  await loaded;
  await expectTitle(page);
});
