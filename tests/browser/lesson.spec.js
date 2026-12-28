import {test,expect} from '@playwright/test';
import {stageConfig} from '../../src/progression.js';

test.use({viewport:{width:320,height:568},contextOptions:{reducedMotion:'reduce'}});
const read=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('after-you.save.v1')));
const seenStories=['opening','ch01'];
const left='[data-leap="0"]',right='[data-leap="1"]';
async function setup(page,save={},online=false) {
  const posts=[];
  await page.route('**/api/health',r=>r.fulfill({json:online?{version:1}:{}}));
  await page.route('**/api/runs',r=>{
    posts.push(r.request().postDataJSON());
    return r.fulfill({json:{stage:0,character:'potato',seed:123,runId:'demo',crossing:1}});
  });
  await page.addInitScript(save=>{
    Math.random=()=>0;
    if(!localStorage.getItem('after-you.save.v1')) localStorage.setItem('after-you.save.v1',
      JSON.stringify({version:1,settings:{sound:false,music:false},...save}));
  },save);
  await page.clock.install({time:new Date('2026-12-28T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-28T00:00:01Z'));
  await page.goto('/');
  if(online) await expect(page.locator('#online-mode')).toBeChecked();
  return posts;
}
async function fit(page) {
  expect(await page.locator('#learn').evaluate(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight])).toEqual([0,0]);
  await expect(page.locator('#class-actions')).toBeInViewport({ratio:1});
}
async function cross(page) {
  for(const k of ['ArrowLeft','ArrowRight','ArrowRight','1','ArrowLeft']) await page.keyboard.press(k);
  await expect(page.locator('#class-count')).toHaveText('4 / 4');
}
async function walking(page,n){
  for(let i=0;i<n;i++){
    await page.keyboard.press('ArrowLeft');
    await page.clock.runFor(460);
  }
}

test('rehearsal is untimed, can be repeated, and leaves online and collection progress alone',async({page})=>{
  const posts=await setup(page,{},true);
  await page.click('#learn-open');
  await fit(page);
  await page.click(right);
  await expect(page.locator('#class-count')).toContainText('0 / 4');
  await expect(page.locator('#class-copy')).toContainText('왼쪽');
  await page.click(left);
  await expect(page.locator('#class-cues')).toContainText('?');
  await page.click('#recall');
  await expect(page.locator('#class-cues')).toContainText('↗');
  await page.click(right);
  await expect(page.locator('.class-friend .character-art')).toHaveAttribute('data-art-character','pigeon');
  await page.click('[data-lesson=book]');
  await expect(page.locator('#book')).toContainText('기억 쪽지');
  await page.clock.runFor(5000);
  await page.click('[data-lesson=demo]');
  await expect(page.locator('#class-count')).toHaveText('2 / 4');
  await page.click(right);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#class-item')).toBeVisible();
  await page.click('#class-item');
  await page.setViewportSize({width:568,height:320});
  await fit(page);
  await page.click(left);
  await fit(page);
  await page.click('#class-again');
  await page.setViewportSize({width:390,height:844});
  await fit(page);
  await cross(page);
  expect(await read(page)).toMatchObject({learned:true,bestHeight:0,best:{},practice:null,missions:[],seenStories:[]});
  await page.click('#class-finish');
  await page.click('#story-skip');
  await expect(page.locator('#hint-map span')).toHaveCount(4);
  await expect(page.locator('#chapter-label')).toContainText('힌트 연습');
  expect(posts).toHaveLength(0);
  await page.reload();
  await expect(page.locator('#learn-open')).toHaveText('건너는 법');
  await expect(page.locator('#online-mode')).toBeChecked();
});

test('only leaving the chapter for the bridge starts the chosen online challenge',async({page})=>{
  const posts=await setup(page,{},true);
  await page.click('#start');
  await page.click('#story-next');
  await page.click('#story-next');
  await page.click('#story-lesson');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect(page.locator('#story')).toBeVisible();
  await page.click('#story-lesson');
  await cross(page);
  await expect(page.locator('#hint-map span')).toHaveCount(0);
  expect(posts).toHaveLength(0);
  await page.click('#class-finish');
  await expect(page.locator('#hint-map span')).toHaveCount(8);
  expect(posts).toHaveLength(1);
  expect((await read(page)).practice).toBeNull();
  await expect(page.locator('#paused')).toBeHidden();
});

test('recent practice restores the participant and hints, then switches to a regular run',async({page})=>{
  const posts=await setup(page,{seenStories,chapterComplete:true,unlockedStage:2,
    practice:{stage:0,character:'duck',guided:true}},true);
  for(const [width,height] of [[320,568],[568,320],[375,675],[390,844]]){
    await page.setViewportSize({width,height});
    expect(await page.evaluate(()=>['practice-again','journey-open','learn-open'].every(id=>{
      const el=document.getElementById(id),r=el.getBoundingClientRect();
      return r.bottom <= document.querySelector('.title-actions').getBoundingClientRect().top &&
        el.contains(document.elementFromPoint(r.left+r.width/2,r.bottom-2));
    }))).toBe(true);
  }
  await expect(page.locator('#practice-again')).toContainText('왕관 오리');
  await page.click('#practice-again');
  await expect(page.locator('#hint-map span')).toHaveCount(4);
  await expect(page.locator('.actor.player svg')).toHaveAttribute('data-art-character','duck');
  await page.clock.runFor(2700);
  await walking(page,8);
  await expect(page.locator('#normal-next')).toBeVisible();
  expect((await read(page)).practice).toEqual({stage:1,character:'duck',guided:true});
  await page.click('#normal-next');
  await expect(page.locator('#hint-map span')).toHaveCount(stageConfig(1).rows);
  await page.keyboard.press('Escape');
  await page.click('#pause-home');
  await page.reload();
  await expect(page.locator('#practice-again')).toContainText('2구간 일반 연습');
  await page.click('#practice-again');
  await expect(page.locator('#hint-map span')).toHaveCount(stageConfig(1).rows);
  await expect(page.locator('.item-slots .item-icon')).toHaveCount(0);
  expect(posts).toHaveLength(0);
});

test('consulting help holds the clock and keyboard input only affects the active layer',async({page})=>{
  await setup(page,{seenStories});
  await page.click('#start');
  await expect(page.locator('#hint-map span')).toHaveCount(8);
  await page.keyboard.press('p');
  await page.click('#pause-help');
  await expect(page.locator('#book')).toBeVisible();
  await page.click('[data-lesson=demo]');
  await cross(page);
  await page.clock.runFor(6000);
  await page.click('#class-finish');
  await expect(page.locator('#paused')).toBeVisible();
  await expect(page.locator('#hint-map span')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await page.clock.runFor(2700);
  await walking(page,6);
  await expect(page.locator('[data-item-slot="0"]')).toBeEnabled();
  await page.keyboard.press('1');
  await expect(page.locator('#item-status')).toContainText('사용 중');
  await expect(page.locator('#hint-map span')).toHaveCount(2);
});

test('quick rescue persists and never lets a result shortcut fire through the reference',async({page})=>{
  await setup(page,{seenStories});
  await page.click('#title-settings');
  await expect(page.locator('#shortRescue')).not.toBeChecked();
  await page.check('#shortRescue');
  await page.click('#settings .primary');
  await page.click('#start');
  await expect(page.locator('#hint-map span')).toHaveCount(8);
  await page.clock.runFor(2700);
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(930);
  await expect(page.locator('#result')).toBeHidden();
  await page.clock.runFor(250);
  await expect(page.locator('#retry-tip')).toContainText('1번 오른쪽');
  await expect(page.locator('#quick-return')).toBeChecked();
  await page.click('#result-help');
  await page.keyboard.press('r');
  await page.keyboard.press('Escape');
  await expect(page.locator('#retry')).toBeVisible();
  await page.uncheck('#quick-return');
  expect((await read(page)).settings.shortRescue).toBe(false);
  await page.keyboard.press('r');
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#hint-map span')).toHaveCount(8);
});

test('normal animation blocks duplicate jumps and leaves a fresh lesson after closing',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.route('**/api/health',r=>r.fulfill({json:{}}));
  await page.goto('/');
  await page.click('#learn-open');
  await page.evaluate(()=>{
    document.querySelector('[data-leap="0"]').click();
    document.querySelector('[data-leap="1"]').click();
  });
  await expect(page.locator('#class-count')).toHaveText('1 / 4');
  await page.locator('.class-player').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
  await page.click(right);
  await expect(page.locator('#class-count')).toHaveText('2 / 4');
  await page.click('#class-close');
  await page.click('#learn-open');
  await expect(page.locator('#class-count')).toHaveText('0 / 4');
  await page.click(left);
  await expect(page.locator('#class-count')).toHaveText('1 / 4');
});
