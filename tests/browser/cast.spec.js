import { test, expect } from '@playwright/test';
import { CAST } from '../../src/performance.js';

test.beforeEach(async ({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.route('**/api/**',r=>r.fulfill({status:503,json:{}}));
  await page.addInitScript(()=>{
    Math.random=()=>window.riskRight ? .75 : 0;
    localStorage.setItem('after-you.save.v1',JSON.stringify({
      version:1,chapterComplete:true,unlockedStage:2,seenStories:['opening','ch01'],
      settings:{music:false,sound:false}
    }));
  });
  await page.clock.install({time:new Date('2026-12-28')});
  await page.clock.pauseAt(new Date('2026-12-28T00:00:01Z'));
});

async function start(page,id) {
  await page.goto('/');
  await page.locator(`[data-character="${id}"]`).click();
  await expect(page.locator('#cast-profile')).toContainText(CAST[id].motto);
  await expect(page.locator('#cast-profile')).toContainText(CAST[id].habit);
  await expect.poll(()=>page.evaluate(()=>document.querySelector('.cast-card').getBoundingClientRect().bottom <=
    document.querySelector('.title-actions').getBoundingClientRect().top)).toBe(true);
  await page.locator('#start').click();
  await expect(page.locator('#lobby')).toBeHidden();
  await expect(page.locator('#cast-line')).toBeHidden();
  await page.clock.runFor(2700);
}

for(const [id,c] of Object.entries(CAST)) {
  test(`${id} profile, jump, landing, fall and delivery on a small screen`, async ({page})=>{
    await start(page,id);
    const line=page.locator('#cast-line');
    await page.click('#left');
    await page.clock.runFor(210);
    await expect(page.locator('.actor.player.jump')).toHaveAttribute('data-actor',id);
    await expect(page.locator('#right')).toBeDisabled();
    await page.clock.runFor(370);
    await expect(page.locator('#right')).toBeEnabled();
    await expect(page.locator('[data-impact="land"]')).toHaveAttribute('data-motif',id);
    await expect(line).toContainText(c.first);
    const bubble=await line.boundingBox(),tile=await page.locator('.tile.safe').first().boundingBox();
    expect(bubble.y).toBeGreaterThan(tile.y+tile.height);
    expect(bubble.x+ bubble.width).toBeLessThanOrEqual(320);
    await page.click('#right');
    await page.clock.runFor(650);
    await expect(line).toContainText(c.crack);
    await expect(page.locator('[data-impact="crack"]')).toHaveAttribute('data-motif',id);
    await expect(page.locator('.player .tell')).toHaveText('?!');
    await page.clock.runFor(560);
    await expect(line).toContainText(c.fall);
    await page.clock.runFor(1600);
    await expect(page.locator('.rescue-caption')).toHaveText(c.catch);
    await expect(line).toBeHidden();
    await page.clock.runFor(2000);
    await expect(page.locator('#result-eyebrow')).toHaveText(c.parcel);
    await page.click('#retry');
    await expect(page.locator('#result')).toBeHidden();
    await expect(line).toBeHidden();
    await expect(page.locator('.cast-flourish')).toHaveCount(0);
  });
}

test('a companion breaks the opposite tile, the player narrowly lands and pause freezes both cues',async({page})=>{
  await start(page,'potato');
  await page.evaluate(()=>{window.riskRight=true;});
  await page.clock.runFor(960);
  await expect(page.locator('.actor.npc.fall')).toHaveAttribute('data-cast','rabbit');
  await expect(page.locator('#cast-line')).not.toHaveAttribute('data-cue','close');
  await page.click('#left');
  await page.clock.runFor(550);
  await expect(page.locator('#cast-line')).toContainText(CAST.potato.close);
  await page.click('#pause');
  const effect=page.locator('.cast-flourish'), frozen=await effect.innerHTML();
  await page.clock.runFor(1800);
  expect(await effect.innerHTML()).toBe(frozen);
  await expect(page.locator('#cast-line')).toHaveAttribute('data-cue','close');
  await page.click('#resume');
  await page.clock.runFor(1800);
  await expect(effect).toHaveCount(0);
  await expect(page.locator('#cast-line')).not.toHaveAttribute('data-cue','close');
});

test('reduced motion preserves lines and input timing without turns or bursts',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await start(page,'pigeon');
  await page.click('#left');
  await page.clock.runFor(150);
  await expect(page.locator('.player.jump')).toHaveAttribute('style',/rotate\(0deg\)/);
  await page.clock.runFor(390);
  await expect(page.locator('#right')).toBeEnabled();
  await expect(page.locator('#cast-line')).toContainText(CAST.pigeon.first);
  await expect(page.locator('#world-effects > *')).toHaveCount(0);
  await page.click('#right');
  await page.clock.runFor(560);
  await expect(page.locator('.player.fall')).toHaveAttribute('style',/rotate\(0deg\)/);
  await expect(page.locator('#cast-line')).toContainText(CAST.pigeon.crack);
  await expect(page.locator('#world-effects > *')).toHaveCount(0);
});

test('a bluff stays on the island and the trailing row clears the line in landscape',async({page})=>{
  await page.setViewportSize({width:844,height:390});
  await start(page,'rabbit');
  await page.clock.runFor(970);
  const duck=page.locator('.npc.idle[data-cast=duck]');
  await expect(duck).toHaveAttribute('data-intent','bluff');
  expect(Math.abs(await duck.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).b))).toBeGreaterThan(.01);
  await expect(page.locator('.tile.safe,.tile.broken')).toHaveCount(0);
  await page.click('#left');
  await page.clock.runFor(500);
  const bubble=await page.locator('#cast-line').boundingBox();
  const pigeon=await page.locator('.npc[data-cast=pigeon]').boundingBox();
  expect(pigeon.y+pigeon.height).toBeLessThan(bubble.y);
});
