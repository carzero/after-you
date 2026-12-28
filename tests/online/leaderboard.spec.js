import { startGame } from '../start.js';
import {test,expect} from '@playwright/test';
test('independent browsers submit server-validated records and see the same shared board',async({browser})=>{
  const one=await browser.newContext({viewport:{width:390,height:844}}),two=await browser.newContext({viewport:{width:390,height:844}});
  try {
    const a=await one.newPage(),b=await two.newPage();
    const failures=[];for(const page of[a,b])page.on('pageerror',e=>failures.push(e.message));
    async function win(page,name,interrupt=false){
      const character=interrupt?'potato':'pigeon';
      if(character==='pigeon')await page.addInitScript(()=>localStorage.setItem('after-you.save.v1',
        JSON.stringify({version:1,chapterComplete:true,unlockedStage:2})));
      if(interrupt){let first=true;await page.route('**/checkpoint',async route=>{if(first){first=false;await route.fetch();await route.abort('failed');}else await route.continue();});}
      await page.goto(process.env.AFTER_YOU_TEST_URL||'http://127.0.0.1:8791');await expect(page.locator('#online-mode')).toBeEnabled();await expect(page.locator('#online-mode')).toBeChecked();
      if(character==='pigeon')await page.locator('[data-character=pigeon]').click();
      const created=page.waitForResponse(r=>r.url().endsWith('/api/runs')&&r.request().method()==='POST');
      await page.locator('#nickname').fill(name);await startGame(page);await expect(page.locator('#lobby')).toBeHidden();
      expect(await (await created).json()).toMatchObject({character,crossing:1});
      await expect(page.locator('.actor.player')).toHaveAttribute('data-actor',character);
      const route=await page.locator('#hint-map span').allTextContents();expect(route.length).toBe(8);
      await expect(page.locator('#left')).toBeEnabled({timeout:5000});
      for(const [index,arrow] of route.entries()){const button=page.locator(arrow.includes('↖')?'#left':'#right');await button.click();
        if(index===5){await expect(page.locator('[data-item-slot="0"]')).toBeEnabled();await page.locator('[data-item-slot="0"]').click();await expect(page.locator('#item-status')).toContainText('사용 중');await expect(page.locator('#left')).toBeEnabled({timeout:5000});}
      }
      if(interrupt){await expect(page.locator('#network-retry')).toBeVisible();await expect(page.locator('#next')).toBeDisabled();await page.locator('#network-retry').click();}
      await expect(page.locator('#online-result')).toContainText('최고 8층 기록 확인');
      await expect(page.locator('#next')).toBeEnabled();
      // Retrying the same server checkpoint must not award a second local stamp.
      await expect(page.locator('#result-ending')).toContainText('도장 1/5');
      expect(await page.evaluate(id => JSON.parse(localStorage.getItem('after-you.save.v1')).stamps[id], character)).toBe(1);
    }
    await win(a,'구름감자',true);await win(b,'구름비둘기');
    await a.locator('#result-leaderboard').click();await expect(a.locator('#rankings li')).toHaveCount(2);
    await expect(a.locator('#rankings')).toContainText('구름감자');await expect(a.locator('#rankings')).toContainText('구름비둘기');
    await b.locator('#result-leaderboard').click();await expect(b.locator('#rankings li')).toHaveCount(2);
    await a.screenshot({path:'test-results/online-shared-scoreboard.png'});
    await a.locator('#leaderboard-close').click();await a.locator('#next').click();await expect(a.locator('#hint-map span')).toHaveCount(10);
    const nextRoute=await a.locator('#hint-map span').allTextContents();await expect(a.locator('#left')).toBeEnabled({timeout:5000});
    // Both stages show the same peak. Wait for the new result and server checkpoint,
    // not the previous (hidden) result during the rescue animation.
    await expect(a.locator('#result')).toBeHidden();
    const checkpoint = a.waitForResponse(r => r.url().endsWith('/checkpoint') && r.request().method()==='POST');
    await a.locator(nextRoute[0].includes('↖')?'#right':'#left').click();
    await expect(a.locator('#result')).toBeVisible({timeout:10000});
    expect(await (await checkpoint).json()).toMatchObject({outcome:'fall',from:1,stage:0,peak:8});
    await expect(a.locator('#online-result')).toContainText('최고 8층 기록 확인');
    await expect(a.locator('#result-text')).toContainText('2구간 → 1구간');
    await a.locator('#retry').click();await expect(a.locator('#stage-label')).toContainText('01');
    expect(failures).toEqual([]);
  }finally{await one.close();await two.close();}
});
