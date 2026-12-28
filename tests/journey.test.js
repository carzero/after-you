import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, JUMP_MS } from '../src/game.js';
import { STOPS, Trip, progress, lastStop, totalStars } from '../src/journey.js';
import { FINAL_STAGE } from '../src/endings.js';
import { defaults, loadSave, recordWin } from '../src/save.js';
import { floorsBefore, heightReached, seededRandom } from '../src/progression.js';

const restore = value => loadSave({getItem:() => JSON.stringify({version:1,...value})});
function step(g,trip,side,wait=0) {
  g.advance(wait);
  assert.equal(g.move(side),true);
  trip.onMove(g);
  g.advance(JUMP_MS);
  trip.observe(g,g.drainEvents());
}
function credit(save,g,trip) {
  assert.equal(g.result,'success');
  recordWin(save,g.stage,g.activeTime,g.player.id,trip);
  save.bestHeight = Math.max(save.bestHeight,heightReached(g));
}

test('all 25 stops have achievable missions, cumulative stars and separate titles', () => {
  assert.equal(STOPS.length,FINAL_STAGE);
  assert.equal(new Set(STOPS.map(s=>s.title)).size,FINAL_STAGE);
  const save = defaults();
  for (const {stage,goal} of STOPS) {
    assert.equal(lastStop(save),stage);
    const g = new Game({stage,random:()=>0});
    const trip = new Trip(g);
    g.advance(g.config.hint);
    const follow = goal.label.includes('따라가기');
    for (let i=0;i<g.config.rows;i++) step(g,trip,0,follow && i===0 ? 3000 : 0);
    assert.equal(trip.goalMet,true,goal.label);
    credit(save,g,trip);
    assert.deepEqual(progress(save,stage),[true,true,true]);
  }
  assert.equal(totalStars(restore(save)),75);
  assert.equal(lastStop(save),24);
  const endless = new Trip(new Game({stage:25}),true);
  assert.equal(endless.guided,false);
  assert.equal(endless.goalMet,false);
});

test('older saves can earn completion and time stars but cannot invent missing missions', () => {
  const save=restore({bestHeight:60,chapterComplete:true,best:{0:5500,1:27000},missions:['1',null,-1,2,2,25]});
  assert.deepEqual(save.missions,[2]);
  assert.deepEqual(progress(save,0),[true,true,false]);
  assert.deepEqual(progress(save,1),[true,false,false]);
  assert.equal(totalStars(save),7);
  assert.equal(lastStop(save),5);
  assert.equal(lastStop(restore({best:{4:12000}})),5);
  assert.equal(totalStars(restore({seenStories:['opening','ch01','ch05']})),0);
});

test('every guided stage is playable from the preview alone, with no ranked or time credit', () => {
  const save=defaults();
  for (const {stage} of STOPS) {
    const g=new Game({stage,random:seededRandom(888+stage)});
    const trip=new Trip(g,true);
    const first=trip.hint(g);
    assert.equal(first.filter(n=>n!==null).length,4);
    g.advance(g.config.hint);
    for (let row=0;row<g.config.rows;row+=4) {
      const hint=trip.hint(g);
      const count=Math.min(4,g.config.rows-row);
      assert.equal(hint.filter(n=>n!==null).length,count);
      g.setPaused(true);
      g.advance(5000);
      assert.deepEqual(trip.hint(g),hint);
      g.setPaused(false);
      g.advance(2010);
      assert.equal(trip.hint(g),null);
      for(let i=row;i<row+count;i++) step(g,trip,hint[i]);
    }
    credit(save,g,trip);
    assert.deepEqual(progress(save,stage),[true,false,false]);
    assert.equal(save.bestHeight,floorsBefore(stage+1));
  }
  assert.equal(totalStars(restore(save)),25);
  assert.deepEqual(save.best,{});
  assert.equal(save.stamps.potato,5);
});

test('NPC observations count at takeoff, and items cannot yield a no-item bonus', () => {
  const g = new Game({stage:2,random:()=>0,items:{inventory:['glasses']}});
  const trip = new Trip(g);
  g.advance(g.config.hint+600);
  step(g,trip,0); // The first NPC lands during this jump.
  assert.equal(trip.leads,1);
  assert.equal(trip.follows,0);
  assert.equal(g.useItem(0),true);
  trip.observe(g,g.drainEvents());
  g.advance(2500);
  step(g,trip,0);
  assert.equal(trip.follows,1);
  assert.equal(trip.goalMet,false);
  for(let i=2;i<g.config.rows;i++) step(g,trip,0);
  const save=defaults();
  credit(save,g,trip);
  assert.deepEqual(progress(save,2),[true,true,false]);
  const again = new Game({stage:2,random:()=>0});
  const mission = new Trip(again);
  again.advance(again.config.hint+21000);
  for(let i=0;i<again.config.rows;i++) step(again,mission,0);
  credit(save,again,mission);
  assert.equal(save.best[2],g.activeTime);
  assert.deepEqual(progress(save,2),[true,true,true]);
});
