import {test,expect} from '@playwright/test';
import {stageConfig,floorsBefore} from '../../src/progression.js';

test.use({viewport:{width:320,height:568}});

async function open(page,stage,theme='auto'){
  await page.route('**/api/**',r=>r.fulfill({status:503,json:{}}));
  await page.addInitScript(theme=>{
    Math.random=()=>0;
    localStorage.setItem('after-you.save.v1',JSON.stringify({version:1,theme,chapterComplete:true,
      bestHeight:458,unlockedStage:2,seenStories:['opening','ch01','ch02','ch03','ch04','ch05'],
      settings:{music:false,sound:false}}));
  },theme);
  await page.clock.install({time:new Date('2026-12-28')});
  await page.clock.pauseAt(new Date('2026-12-28T00:00:01Z'));
  await page.goto('/');
  await page.click('#journey-open');
  await page.click(`[data-leg="${stage-stage%5}"]`);
  await page.click(`[data-stop="${stage}"]`);
  await expect(page.locator('#journey-rule')).not.toBeEmpty();
  await page.click('#journey-go');
  await expect(page.locator('#lobby')).toBeHidden();
  await expect(page.locator('#hint-map span')).toHaveCount(stageConfig(stage).rows);
}
async function go(page,stage){await page.clock.runFor(stageConfig(stage).hint+100);}
async function step(page,n=1) {
  for(let i=0;i<n;i++){await page.click('#left');await page.clock.runFor(500);}
}
const bar='#crossing-status';

test('wind moves both lanes, signals a precise calm window and reveals the next safe lane only on success',async({page})=>{
  await open(page,5,'ch04');
  await expect(page.locator('#scene')).toHaveAttribute('data-theme','ch04');
  await expect(page.locator('#hint-map span[data-rule=wind]')).toHaveCount(3);
  await go(page,5);await step(page,2);
  const tile=page.locator('.tile[data-row="2"][data-side="0"]');
  const before=(await tile.boundingBox()).x;
  await page.clock.runFor(125);
  expect(Math.abs((await tile.boundingBox()).x-before)).toBeGreaterThan(1);
  await page.clock.runFor(340);
  await expect(page.locator(bar)).toHaveAttribute('data-rule','lit');
  await expect(page.locator('.tile.beacon')).toHaveCount(0);
  await step(page);
  await expect(page.locator(bar)).toHaveAttribute('data-cue','glimpse');
  await expect(page.locator('.tile.beacon')).toHaveAttribute('data-row','3');
  await expect(page.locator('#message')).toContainText('왼쪽');
  await page.clock.runFor(1540);
  await expect(page.locator('.tile.beacon')).toHaveCount(0);
});

test('fog conceals both tiles, lifts briefly and repeats without changing the lane',async({page})=>{
  await open(page,10);await go(page,10);await step(page,2);
  const fog=page.locator('.tile[data-row="2"] .mist');
  await expect(fog).toHaveCount(2);
  await expect(page.locator('.tile.beacon')).toHaveCount(0);
  await page.clock.runFor(940);
  await expect(fog).toHaveCount(0);
  await expect(page.locator('.tile.beacon')).toHaveAttribute('data-side','0');
  await expect(page.locator('#message')).toContainText('안개가 걷혔어요');
  await page.clock.runFor(1100);
  await expect(fog).toHaveCount(2);
  await page.clock.runFor(920);
  await expect(page.locator('.tile.beacon')).toHaveAttribute('data-side','0');
  await step(page);await expect(page.locator('#progress')).toHaveText('3 / 20');
});

test('a ticking star freezes on pause, expires into rescue and offers assistance after two falls',async({page})=>{
  await open(page,15);await go(page,15);await step(page,3);
  await expect(page.locator('.fuse')).toHaveCount(1);
  await expect(page.locator(bar)).toHaveAttribute('data-cue','star');
  await page.click('#pause');await expect(page.locator('#pause-goals')).toContainText('4.5초');
  const frozen=await page.locator('.fuse').getAttribute('style');
  await page.clock.runFor(5500);
  expect(await page.locator('.fuse').getAttribute('style')).toBe(frozen);
  await page.click('#resume');await page.clock.runFor(4600);
  await expect(page.locator('.actor.player.fall')).toHaveCount(1);
  await expect(page.locator('.tile.broken[data-row="2"]')).not.toHaveCount(0);
  await page.clock.runFor(4300);
  await expect(page.locator('#result-text')).toContainText('별 발판이 사라졌어요');
  await expect(page.locator('#result-text')).toContainText('16구간 → 15구간');
  await expect(page.locator('#guide-retry')).toBeHidden();
  await page.click('#retry');await expect(page.locator('#result')).toBeHidden();
  await go(page,14);await page.click('#right');await page.clock.runFor(4600);
  await expect(page.locator('#guide-retry')).toBeVisible();
  await page.click('#guide-retry');
  await expect(page.locator('#chapter-label')).toContainText('힌트 연습');
  await expect(page.locator('#hint-map span')).toHaveCount(4);
  await expect(page.locator('#stage-label')).toContainText('14');
});

test('mixed rules fit landscape, work without motion, and an item freezes the fuse',async({page})=>{
  await page.setViewportSize({width:568,height:320});
  await page.emulateMedia({reducedMotion:'reduce'});
  await open(page,24);
  await expect(page.locator('.preview-rule .rule-guide')).toHaveCount(3);
  const hint=await page.locator('#hint-map').boundingBox(), scene=await page.locator('#scene').boundingBox();
  expect(hint.y+hint.height).toBeLessThanOrEqual(scene.y+scene.height);
  await go(page,24);await step(page,2);
  const tile=page.locator('.tile[data-row="2"][data-side="0"]');
  const x=(await tile.boundingBox()).x;
  await page.clock.runFor(490);
  expect((await tile.boundingBox()).x).toEqual(x);
  await expect(page.locator(bar)).toHaveAttribute('data-rule','lit');
  await step(page,2);await expect(page.locator(bar)).toHaveAttribute('data-cue','fog');
  await step(page,3);
  await expect(page.locator('#progress')).toHaveText('7 / 20');
  const fuse=page.locator('.fuse'), initial=await fuse.getAttribute('style');
  await page.click('[data-item-slot="0"]');await page.clock.runFor(830);
  expect(await fuse.getAttribute('style')).toBe(initial);
  await expect(page.locator('#right')).toBeDisabled();
  await page.clock.runFor(280);await step(page);
  await expect(fuse).toHaveCount(0);
  await expect(page.locator('#chapter-label')).toContainText(String(floorsBefore(24)+8));
});
