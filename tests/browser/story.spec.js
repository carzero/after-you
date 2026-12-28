import { test, expect } from '@playwright/test';
import { launchOptions, monitorTitleAudio, expectTitle } from './audio-monitor.js';
import { CHAPTERS } from '../../src/story.js';
import { floorsBefore, stageConfig } from '../../src/progression.js';

test.beforeEach(monitorTitleAudio);
test.use({launchOptions:launchOptions('no-user-gesture-required'), viewport:{width:390,height:844}});

const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('after-you.save.v1')));
async function seed(page, data) {
  await page.addInitScript(data => {
    Math.random = () => 0;
    if (!localStorage.getItem('after-you.save.v1'))
      localStorage.setItem('after-you.save.v1', JSON.stringify({version:1,...data}));
  }, data);
}
async function freeze(page) {
  await page.clock.install({time:new Date('2026-11-27T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-11-27T00:00:01Z'));
}
async function fits(page) {
  expect(await page.locator('#story').evaluate(d =>
    [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight])).toEqual([0,0]);
}

test('the first trip holds the hint, takes no moves, and changes music once per scene', async ({page}) => {
  await freeze(page);
  await page.goto('/');
  await expectTitle(page);
  await page.click('#start');
  await expect(page.locator('#story-title')).toHaveText('황금빛 초대장');
  await expect.poll(() => page.evaluate(() => window.loops())).toEqual([37]);
  await page.keyboard.press('ArrowLeft');
  await page.clock.runFor(8000);
  await expect(page.locator('#hint-map span')).toHaveCount(0);
  await expect(page.locator('#left')).toBeDisabled();
  await page.click('#story-next');
  await expect(page.locator('#story-title')).toHaveText('구름 정거장');
  await expect.poll(() => page.evaluate(() => window.loops())).toEqual([34]);
  await page.click('#story-next');
  await expect(page.locator('#story-copy')).toContainText('넥타이 비둘기');
  await page.click('#story-back');
  await expect(page.locator('#story-copy')).toContainText('직장인 감자');
  await page.click('#story-next');
  await page.click('#story-next');
  await expect(page.locator('#lobby')).toBeHidden();
  await expect(page.locator('#hint-map span')).toHaveCount(8);
  await page.clock.runFor(2720);
  await expect(page.locator('#left')).toBeEnabled();
  expect((await saved(page)).seenStories).toEqual(['opening','ch01']);
  await page.reload();
  await page.click('#start');
  await expect(page.locator('#lobby')).toBeHidden();
  await expect(page.locator('#story')).toBeHidden();
});

test('skip starts exactly one ranked run and keeps the skipped scenes in the library', async ({page}) => {
  let runs = 0;
  await page.route('**/api/health', r => r.fulfill({json:{version:1}}));
  await page.route('**/api/runs', r => {
    runs++;
    return r.fulfill({json:{stage:0,runId:'test',seed:1}});
  });
  await page.goto('/');
  await expect(page.locator('#online-mode')).toBeChecked();
  await page.click('#story-open');
  await expect(page.locator('.story-stop:disabled')).toHaveCount(4);
  await page.keyboard.press('Escape');
  await page.click('#start');
  await expect(page.locator('#story-skip')).toBeVisible();
  expect(runs).toBe(0);
  await page.click('#story-skip');
  await expect(page.locator('#lobby')).toBeHidden();
  expect(runs).toBe(1);
  await page.reload();
  await page.click('#story-open');
  await expect(page.locator('[data-story-id="ch01"]')).toContainText('다시 보기');
  await page.click('[data-story-id="ch01"]');
  await page.click('#story-return');
  await page.click('#story-close');
  expect(runs).toBe(1);
});

test('fifth clear opens chapter two before the sixth hint even with another theme selected', async ({page}) => {
  await freeze(page);
  await seed(page, {chapterComplete:true,bestHeight:floorsBefore(4),seenStories:['opening','ch01'],theme:'ch04'});
  await page.goto('/');
  await page.click('[data-stage="4"]');
  await page.click('#start');
  await expect(page.locator('#lobby')).toBeHidden();
  await page.clock.runFor(1950);
  for (let i=0; i<16; i++) {
    await page.click('#left');
    await page.clock.runFor(465);
  }
  await expect(page.locator('#result-title')).toHaveText('구름 정거장 통과!');
  await page.click('#next');
  await expect(page.locator('#story[data-scene="ch02"]')).toBeVisible();
  await page.clock.runFor(4100);
  await page.keyboard.press('Escape');
  await expect(page.locator('#stage-label')).toContainText('06');
  await expect(page.locator('#chapter-label')).toContainText('바람 우체국');
  await expect(page.locator('#hint-map span')).toHaveCount(18);
  expect((await saved(page)).seenStories).toEqual(['opening','ch01','ch02']);
});

test('past progress unlocks all entrance art and dialogues in both phone orientations', async ({page}) => {
  await seed(page, {chapterComplete:true,bestHeight:floorsBefore(25),settings:{music:false,reducedMotion:true}});
  await page.goto('/');
  await page.click('#story-open');
  for (const [width,height] of [[320,568],[568,320]]) {
    await page.setViewportSize({width,height});
    await expect(page.locator('#story .album-total')).toHaveText('6 / 6');
    await fits(page);
    for (const {id,title,beats} of CHAPTERS) {
      await page.click(`[data-story-id="${id}"]`);
      await expect(page.locator('#story-title')).toHaveText(title);
      await page.locator('.story-location').evaluate(img => img.decode());
      for (const beat of beats) {
        await expect(page.locator('#story-copy')).toContainText(beat.line);
        await fits(page);
        await page.click('#story-next');
      }
    }
  }
  expect(await page.evaluate(() => window.loops())).toEqual([]);
  const save = await saved(page);
  expect(save.stamps.potato).toBe(0);
  expect(save.bestHeight).toBe(floorsBefore(25));
  await page.click('#story-close');
  await page.click('[data-stage="25"]');
  await page.click('#start');
  await expect(page.locator('#chapter-label')).toContainText('무한 도전');
  await expect(page.locator('#story')).toBeHidden();
});

test('a legacy climb enters chapter five, collects its reply and continues into endless play', async ({page}) => {
  await freeze(page);
  await seed(page, {chapterComplete:true,bestHeight:floorsBefore(24)});
  await page.goto('/');
  await page.click('[data-stage="24"]');
  await page.click('#start');
  await expect(page.locator('#story-next')).toContainText('소원 접수처로');
  await page.click('#story-next');
  await expect(page.locator('#story-title')).toHaveText('소원 접수처');
  await page.click('#story-next');
  await page.click('#story-next');
  await expect(page.locator('#stage-label')).toContainText('25');
  await page.clock.runFor(stageConfig(24).hint+120);
  for (let i=0; i<20; i++) {
    await page.click('#left');
    await page.clock.runFor(460);
  }
  await expect(page.locator('#result-title')).toHaveText('소원 접수 완료!');
  await expect(page.locator('#result-ending')).toContainText('새 엔딩 열기');
  await page.click('#next');
  await expect(page.locator('#stage-label')).toContainText('26');
  await expect(page.locator('#chapter-label')).toContainText('무한 도전');
  await expect(page.locator('#story')).toBeHidden();
});
