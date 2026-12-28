import { test, expect } from '@playwright/test';
import { endingIds } from '../../src/endings.js';
import { floorsBefore, stageConfig } from '../../src/progression.js';
import { STOPS } from '../../src/journey.js';
import { monitorTitleAudio, launchOptions, expectTitle } from './audio-monitor.js';

test.use({viewport:{width:320,height:568}, launchOptions:launchOptions('no-user-gesture-required')});
test.beforeEach(monitorTitleAudio);
const saved = page => page.evaluate(()=>JSON.parse(localStorage.getItem('after-you.save.v1')));
const mail = {chapterComplete:true,unlockedStage:2,stamps:Object.fromEntries(endingIds.map(id=>[id,5])),seenEndings:endingIds};
const mute = {sound:false,music:false,reducedMotion:true};
async function open(page, data = {}) {
  await page.addInitScript(data=>{
    Math.random=()=>0;
    if (!localStorage.getItem('after-you.save.v1')) localStorage.setItem('after-you.save.v1',JSON.stringify({version:1,...data}));
  },data);
  await page.goto('/');
}
async function fits(page) {
  const diff=await page.locator('#ending-album').evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
  expect(diff).toEqual([0,0]);
}
async function finish(page, stage) {
  await expect(page.locator('#lobby')).toBeHidden();
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#hint-map span')).toHaveCount(stageConfig(stage).rows);
  await page.clock.runFor(stageConfig(stage).hint+150);
  for (let i=0;i<stageConfig(stage).rows;i++) {
    await page.click('#left');
    await page.clock.runFor(470);
  }
  await expect(page.locator('#result')).toBeVisible();
}
async function freeze(page) {
  await page.clock.install({time:new Date('2026-12-28')});
  await page.clock.pauseAt(new Date('2026-12-28T00:00:01Z'));
}

test('the first win announces its postmark just once, delivers a cover and restores it after reload',async({page})=>{
  test.setTimeout(75000);
  await freeze(page);
  await open(page,{settings:mute,stamps:{potato:4},seenStories:['opening','ch01']});
  await page.click('#start');
  await finish(page,0);
  await expect(page.locator('#result-achievements')).toContainText('도전과제 달성');
  await page.click('#result-achievements');
  await expect(page.locator('[data-badge=first] em')).toHaveText('신규');
  await page.click('button[data-page="2"]');
  await expect(page.locator('[data-badge=post] em')).toHaveText('신규');
  await page.click('[data-section=covers]');
  await expect(page.locator('[data-cover]:disabled')).toHaveCount(4);
  await page.click('[data-cover=potato]');
  await expect(page.locator('[data-cover=potato]')).toHaveAttribute('aria-pressed','true');
  await page.click('#album-close');
  await page.click('#replay-stage');
  await finish(page,0);
  await expect(page.locator('#result-achievements')).toBeHidden();
  await page.reload();
  await expect(page.locator('.title-duel')).toHaveAttribute('data-jacket','potato');
  await expect(page.locator('.title-bubble.first')).toContainText('퇴근');
  await expect(page.locator('#achievements-open.pending-post')).toHaveCount(0);
  await page.click('#endings-open');
  await expect(page.locator('[data-ending=potato]')).toContainText('새 엔딩');
  await page.click('[data-section=covers]');
  await page.click('[data-cover=classic]');
  expect((await saved(page)).cover).toBe('classic');
});

test('four already read replies unlock gold mail on clearing stop 25, then continue to endless play',async({page})=>{
  test.setTimeout(80000);
  await freeze(page);
  await open(page,{...mail,bestHeight:floorsBefore(24),settings:mute,seenStories:['opening','ch05']});
  await page.click('#endings-open');
  await expect(page.locator('#gold-letter')).toHaveCount(0);
  await expect(page.locator('.album-foot')).toContainText('25구간');
  await page.click('#album-close');
  await page.click('[data-stage="24"]');
  await page.click('#start');
  await finish(page,24);
  await expect(page.locator('#result-ending')).toContainText('금빛 봉투');
  await page.click('#result-ending');
  for(let i=0;i<3;i++) await page.click('#last-next');
  expect((await saved(page)).trueEnding).toBe(true);
  await page.click('#album-close');
  await page.click('#next');
  await expect(page.locator('#stage-label')).toContainText('26');
  await expect(page.locator('#chapter-label')).toContainText('무한 도전');
});

test('last unread reply, interrupted epilogue, replay and ending music never grant duplicate rewards',async({page})=>{
  test.setTimeout(50000);
  await open(page,{...mail,seenEndings:endingIds.slice(0,3),bestHeight:floorsBefore(25)});
  await expectTitle(page);
  await page.click('#endings-open');
  await expect(page.locator('#gold-letter')).toHaveCount(0);
  await page.click('[data-ending=rabbit]');
  await page.click('#letter-open');
  await page.click('#gold-letter');
  await page.click('#last-next');
  await expect.poll(()=>page.evaluate(()=>window.loops())).toEqual([40]);
  await page.keyboard.press('Escape');
  await expectTitle(page);
  expect((await saved(page)).trueEnding).toBe(false);
  await page.reload();
  await expect(page.locator('#endings-open')).toHaveClass(/unread/);
  await page.click('#endings-open');
  await page.click('[data-section=covers]');
  await expect(page.locator('[data-cover=together]')).toBeDisabled();
  await page.click('[data-section=album]');
  await page.click('#gold-letter');
  for (let i=0;i<3;i++) await page.click('#last-next');
  await expect(page.locator('#album-title')).toContainText('진엔딩');
  await page.click('#last-prev');
  await page.click('#last-next');
  await page.click('[data-shelf=together]');
  await page.click('[data-cover=together]');
  await page.click('#album-close');
  await expectTitle(page);
  const before = await saved(page);
  await page.reload();
  await expect(page.locator('.title-duel')).toHaveAttribute('data-jacket','together');
  await page.click('#endings-open');
  await expect(page.locator('#gold-letter')).toContainText('다시 보기');
  await page.click('#gold-letter');
  for (let i=0;i<3;i++) await page.click('#last-next');
  expect(await saved(page)).toEqual(before);
});

test('complete badge book, cover shelf and four scenes fit small screens with reduced motion',async({page})=>{
  test.setTimeout(60000);
  await open(page,{...mail,settings:mute,trueEnding:true,bestHeight:502,skillBest:{leads:10,follows:4,tailwinds:3},
    missions:STOPS.map(s=>s.stage),best:Object.fromEntries(STOPS.map(s=>[s.stage,12000]))});
  await expect(page.locator('#achievements-open.gold-post')).toContainText('12 / 12');
  await page.click('#achievements-open');
  for(const [width,height] of [[320,568],[568,320],[390,844]]){
    await page.setViewportSize({width,height});
    await page.click('[data-section=badges]');
    for(const i of [0,1,2]){
      await page.click(`button[data-page="${i}"]`);
      await expect(page.locator('.badge-list .stamped')).toHaveCount(4);
      await fits(page);
    }
    await page.click('[data-section=covers]');
    await expect(page.locator('[data-cover]:enabled')).toHaveCount(6);
    await fits(page);
    await page.click('[data-section=album]');
    await fits(page);
    await page.click('#gold-letter');
    for(let i=0;i<4;i++){
      if(i)await page.click('#last-next');
      await expect(page.locator('.last-letter')).toHaveAttribute('data-page',String(i));
      await fits(page);
    }
    await expect(page.locator('.post-scene .post-worker')).toHaveCSS('animation-name','none');
    await page.click('#album-back');
  }
  expect(new Set((await saved(page)).seenBadges).size).toBe(12);
  expect(await page.evaluate(()=>window.loops())).toEqual([]);
});
