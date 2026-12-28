import { startGame } from '../start.js';
import {test,expect} from '@playwright/test';
test('clear stage one then fall on stage two: return to one with shorter hint on ascent and preserved peak',async({page})=>{
  await page.addInitScript(()=>{Math.random=()=>0;});
  await page.clock.install({time:new Date('2026-11-18T00:00:00Z')});await page.clock.pauseAt(new Date('2026-11-18T00:00:01Z'));await page.goto('/');
  await startGame(page);await expect(page.locator('#lobby')).toBeHidden();await page.clock.runFor(2700);
  for(let i=0;i<8;i++){await page.locator('#left').click();await page.clock.runFor(440);}
  await expect(page.locator('#result-text')).toContainText('최고 8층');
  await page.locator('#next').click();await expect(page.locator('#hint-map span')).toHaveCount(10);await page.clock.runFor(2450);
  await page.locator('#right').click();await page.clock.runFor(4400);
  await expect(page.locator('#result-text')).toContainText('2구간 → 1구간');await expect(page.locator('#result-text')).toContainText('최고 8층');
  await page.locator('#retry').click();await expect(page.locator('#stage-label')).toContainText('01');await expect(page.locator('#progress')).toHaveText('0 / 8');
  await page.clock.runFor(2700);await page.locator('#left').click();await page.clock.runFor(440);
  await expect(page.locator('.hud small').first()).toContainText('최고 8층');
  await page.locator('#pause').click();await page.locator('#pause-home').click();await page.locator('#leaderboard-open').click();
  await expect(page.locator('#personal-height')).toHaveText('8층');
  await expect(page.locator('#personal-times li')).toHaveCount(1);
  await expect(page.locator('#personal-times li')).toContainText('1구간');
  await page.locator('#online-open').click();
  await expect(page.locator('#ranking-status')).toContainText('온라인 순위를 불러오지 못했어요');
  await page.locator('#personal-open').click();
  await page.screenshot({path:'test-results/endless-offline-scoreboard.png'});
});
