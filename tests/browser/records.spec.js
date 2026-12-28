import { startGame } from '../start.js';
import { test, expect } from '@playwright/test';

test('practice history retains high stages and stays separate from delayed online replies', async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await page.clock.install({time:new Date('2026-11-27T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-11-27T00:00:01Z'));
  await page.addInitScript(() => {
    localStorage.setItem('after-you.save.v1', JSON.stringify({
      version:1, unlockedStage:2, chapterComplete:true, bestHeight:78,
      best:{0:6780,1:8150,2:9370,3:11500,4:14700,5:16800}
    }));
  });
  await page.route('**/api/health', r => r.fulfill({status:503, json:{}}));
  let reply;
  const pending = new Promise(resolve => { reply = resolve; });
  await page.route('**/api/leaderboard', async r => {
    await pending;
    await r.fulfill({json:{entries:[{rank:1, name:'친구', height:18}]}});
  });
  await page.goto('/');
  await page.locator('#leaderboard-open').click();
  await expect(page.locator('#personal-height')).toHaveText('78층');
  await expect(page.locator('#personal-count')).toHaveText('6개');
  await expect(page.locator('#personal-times li').first()).toContainText('6구간 · 18걸음16.80초');
  const list = page.locator('#personal-times');
  expect(await list.evaluate(el=>el.clientHeight % el.firstElementChild.offsetHeight)).toBe(0);
  await list.locator('li').last().scrollIntoViewIfNeeded();
  await expect(list.locator('li').last()).toBeInViewport({ratio:1});
  await list.evaluate(el=>el.scrollTop=0);
  await page.screenshot({path:'test-results/local-records.png'});
  await page.locator('#online-open').click();
  await expect(page.locator('#ranking-status')).toContainText('불러오는 중');
  await page.locator('#personal-open').click();
  const response = page.waitForResponse('**/api/leaderboard');
  reply();
  await response;
  await expect(page.locator('#personal-times li')).toHaveCount(6);
  await expect(page.locator('#ranking-status')).toBeEmpty();
  await page.locator('#online-open').click();
  await expect(page.locator('#rankings li')).toContainText('친구');
  await page.locator('#leaderboard-close').click();
  await page.locator('[data-stage="6"]').click();
  await startGame(page);
  await expect(page.locator('#stage-label')).toContainText('07');
  await expect(page.locator('#hint-map span')).toHaveCount(20);
  const arrows = await page.locator('#hint-map span').evaluateAll(spans =>
    spans.map(s => s.getBoundingClientRect().y));
  expect(new Set(arrows).size).toBe(2);
  await page.screenshot({path:'test-results/high-hint.png'});
});

test('late health check cannot change a practice replay into a ranked run', async ({page}) => {
  let ready;
  const pending = new Promise(resolve => { ready = resolve; });
  await page.route('**/api/health', async r => {
    await pending;
    await r.fulfill({json:{version:1}});
  });
  let created = 0;
  await page.route('**/api/runs', r => { created++; return r.fulfill({status:400, json:{}}); });
  await page.addInitScript(()=>{ Math.random=()=>0; });
  await page.clock.install({time:new Date('2026-11-27T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-11-27T00:00:01Z'));
  await page.goto('/');
  await startGame(page);
  await expect(page.locator('#lobby')).toBeHidden();
  ready();
  await expect(page.locator('#online-mode')).toBeEnabled();
  await expect(page.locator('#online-mode')).not.toBeChecked();
  await page.clock.runFor(2700);
  for(let i=0;i<8;i++){
    await page.locator('#left').click();
    await page.clock.runFor(440);
  }
  await page.locator('#replay-stage').click();
  await expect(page.locator('#result')).toBeHidden();
  expect(created).toBe(0);
});

test('a late-stage practice selection cannot skip online stages or send local records', async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem('after-you.save.v1', JSON.stringify({
    version:1, chapterComplete:true, bestHeight:78, unlockedStage:2
  })));
  await page.route('**/api/health', r => r.fulfill({json:{version:1}}));
  let payload;
  await page.route('**/api/runs', r => {
    payload = r.request().postDataJSON();
    return r.fulfill({json:{stage:0, seed:1, runId:'test-run'}});
  });
  await page.goto('/');
  await expect(page.locator('#online-mode')).toBeChecked();
  await page.locator('#online-mode').uncheck();
  await page.locator('[data-stage="6"]').click();
  await page.locator('#online-mode').check();
  await expect(page.locator('#stages')).toBeHidden();
  await page.locator('#nickname').fill('  ');
  await startGame(page);
  await expect(page.locator('#stage-label')).toContainText('01');
  await expect(page.locator('#progress')).toHaveText('0 / 8');
  expect(payload).toEqual({name:'구름손님',character:'potato',crossing:1});
});
