import {test,expect} from '@playwright/test';
import {floorsBefore,stageConfig} from '../../src/progression.js';
import {STOPS} from '../../src/journey.js';
import {startGame} from '../start.js';

test.use({viewport:{width:320,height:568}, reducedMotion:'reduce'});
const saved = p => p.evaluate(()=>JSON.parse(localStorage.getItem('after-you.save.v1')));
async function init(page,data={},online=false) {
  await page.route('**/api/health',r=>r.fulfill({json:online?{version:1}:{}}));
  await page.clock.install({time:new Date('2026-12-28')});
  await page.clock.pauseAt(new Date('2026-12-28T00:00:01Z'));
  await page.addInitScript(data=>{
    Math.random=()=>0;
    if (!localStorage.getItem('after-you.save.v1')) localStorage.setItem('after-you.save.v1',
      JSON.stringify({version:1,settings:{music:false,sound:false},...data}));
  },data);
  await page.goto('/');
}
async function walk(page,steps) {
  for(let i=0;i<steps;i++){await page.click('#left');await page.clock.runFor(470);}
}
async function fits(page) {
  const overflow=await page.locator('#journey').evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]);
  expect(overflow).toEqual([0,0]);
  await expect(page.locator('#journey-go')).toBeInViewport({ratio:1});
}

test('new route map displays all five chapters without letting a player skip locked stops',async({page})=>{
  await init(page);
  await page.click('#journey-open');
  await expect(page.locator('.journey-total')).toHaveText('★ 0 / 75');
  for(const [width,height] of [[320,568],[568,320],[390,844]]) {
    await page.setViewportSize({width,height});
    for(let i=0;i<25;i+=5){
      await page.click(`[data-leg="${i}"]`);
      await page.locator('#journey-art img').evaluate(img=>img.decode());
      await expect(page.locator('#journey-stops button:disabled')).toHaveCount(i===0?4:5);
      await expect(page.locator('#journey-go')).toBeEnabled({enabled:i===0});
      await expect(page.locator('#journey-stops')).toContainText(STOPS[i+4].title);
      await fits(page);
    }
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#journey')).toBeHidden();
  await expect(page.locator('#start')).toBeEnabled();
});

test('guided practice shows four at a time and keeps speed, missions and online data separate',async({page})=>{
  let posts=0;
  await page.route('**/api/runs',r=>{posts++;return r.fulfill({json:{stage:0,seed:1,runId:'new'}});});
  await init(page,{},true);
  await expect(page.locator('#online-mode')).toBeChecked();
  await page.click('#journey-open');
  await page.check('#journey-guided');
  await page.click('#journey-go');
  await page.click('#story-skip');
  await expect(page.locator('#chapter-label')).toContainText('힌트 연습');
  await expect(page.locator('#hint-map b')).toHaveText(['1','2','3','4']);
  await page.clock.runFor(2750);
  await walk(page,4);
  await expect(page.locator('#hint-map b')).toHaveText(['5','6','7','8']);
  await page.click('#pause');
  await page.clock.runFor(4000);
  await expect(page.locator('#hint-map b')).toHaveCount(4);
  await page.click('#resume');
  await page.clock.runFor(2050);
  await expect(page.locator('#hint-map b')).toHaveCount(0);
  await walk(page,4);
  await expect(page.locator('#result-stars .won')).toHaveCount(1);
  const save=await saved(page);
  expect(save.best).toEqual({});
  expect(save.missions).toEqual([]);
  expect(save.stamps.potato).toBe(1);
  await page.click('#next');
  await expect(page.locator('#stage-label')).toContainText('02');
  await expect(page.locator('#hint-map b')).toHaveCount(4);
  expect(posts).toBe(0);
  await page.reload();
  await expect(page.locator('#online-mode')).toBeChecked();
  await expect(page.locator('#journey-open')).toContainText('★ 1');
  await startGame(page);
  await expect(page.locator('#stage-label')).toContainText('01');
  await expect(page.locator('#hint-map span')).toHaveCount(8);
  expect(posts).toBe(1);
});

test('an unlocked intermediate stop can be practised and its stars survive replay and reload',async({page})=>{
  await init(page,{chapterComplete:true,unlockedStage:2,bestHeight:floorsBefore(19),seenStories:['opening','ch02']});
  await page.click('#journey-options');
  await page.click('[data-leg="5"]');
  await page.click('[data-stop="6"]');
  await expect(page.locator('#journey-goals')).toContainText(STOPS[6].goal.label);
  await page.click('#journey-go');
  await expect(page.locator('#stage-label')).toContainText('07 · '+STOPS[6].title);
  await page.clock.runFor(stageConfig(6).hint+100);
  await walk(page,20);
  await expect(page.locator('#result-stars .won')).toHaveCount(3);
  await expect(page.locator('#result-stars')).toContainText('새 별 2개');
  const first=await saved(page);
  expect(first.missions).toEqual([6]);
  expect(first.best[6]).toBeGreaterThan(0);
  await page.click('#replay-stage');
  await expect(page.locator('#result')).toBeHidden();
  await page.clock.runFor(stageConfig(6).hint+250);
  await page.click('#right');
  await page.clock.runFor(4350);
  await expect(page.locator('#result-title')).toContainText('구름 회수');
  expect((await saved(page)).missions).toEqual([6]);
  await page.reload();
  await page.click('#journey-open');
  await page.click('[data-leg="5"]');
  await expect(page.locator('[data-stop="6"] .won')).toHaveCount(3);
  await expect(page.locator('.journey-total')).toHaveText('★ 21 / 75');
  expect((await saved(page)).best[6]).toBe(first.best[6]);
});
