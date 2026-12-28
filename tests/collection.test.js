import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, JUMP_MS } from '../src/game.js';
import { defaults, loadSave, recordWin } from '../src/save.js';
import { Trip, STOPS, totalStars } from '../src/journey.js';
import { floorsBefore, heightReached } from '../src/progression.js';
import { endingIds, STAMPS_REQUIRED } from '../src/endings.js';
import { achievements, coverAvailable, earnedIds, secretReady, letterCount } from '../src/collection.js';

const restore = data => loadSave({getItem:()=>JSON.stringify({version:1, ...data})});
const stamps = Object.fromEntries(endingIds.map(id=>[id,STAMPS_REQUIRED]));
const mail = {stamps, seenEndings:endingIds};
const top = floorsBefore(25);

function finish(save, stage, {guided = false, wait = 0, character = 'potato'} = {}) {
  const g = new Game({stage, character, random:()=>0});
  const trip = new Trip(g,guided);
  g.advance(g.config.hint);
  for (let i=0; i<g.config.rows; i++) {
    g.advance(i === 0 ? wait : g.target === 'wind' ? 450 : 0);
    assert.equal(g.move(0),true);
    trip.onMove(g);
    g.advance(JUMP_MS);
    trip.observe(g,g.drainEvents());
  }
  assert.equal(g.result,'success');
  recordWin(save,stage,g.activeTime,character,trip);
  save.bestHeight = Math.max(save.bestHeight,heightReached(g));
  return trip;
}

test('a delivered letter awards just its own cover, even before reading, including legacy saves',()=>{
  const fresh = defaults();
  assert.deepEqual(earnedIds(fresh),[]);
  assert.equal(coverAvailable(fresh,'classic'),true);
  for (const id of endingIds) {
    const save=restore({stamps:{[id]:5},cover:id});
    assert.equal(letterCount(save),1);
    assert.deepEqual(endingIds.filter(c=>coverAvailable(save,c)), [id]);
    assert.equal(save.cover,id);
    assert.deepEqual(earnedIds(save),['post']);
    assert.equal(secretReady(save),false);
  }
});

test('four distinct opened replies and the final clear are both required, in either order',()=>{
  const noFinish = restore({...mail,bestHeight:top-1,chapterComplete:true,seenStories:['ch05']});
  assert.equal(secretReady(noFinish),false);
  finish(noFinish,24,{guided:true});
  assert.equal(secretReady(restore(noFinish)),true);
  assert.equal(noFinish.best[24],undefined);
  const missing = restore({stamps,seenEndings:['potato','potato','pigeon','rabbit','fox'],best:{24:18000}});
  assert.equal(secretReady(missing),false);
  missing.seenEndings.push('duck');
  assert.equal(secretReady(restore(missing)),true);
  assert.equal(coverAvailable(missing,'together'),false);
  assert.ok(!earnedIds(missing).includes('secret'));
  const read = restore({...missing,trueEnding:true,cover:'together'});
  assert.equal(read.cover,'together');
  assert.ok(earnedIds(read).includes('secret'));
  assert.equal(secretReady(restore({...mail,bestHeight:top})),true);
});

test('invalid cover, bonus flags, unseen badges and counters are discarded on load',()=>{
  for (const cover of ['together','rabbit','__proto__','<bad>', ['classic']]) {
    const save = restore({cover, bestHeight:top, trueEnding:true,seenEndings:endingIds,
      seenBadges:['first','first','secret','post','unknown'],skillBest:{leads:'10',follows:2.4,tailwinds:-2}});
    assert.equal(save.trueEnding,false);
    assert.equal(save.cover,'classic');
    assert.deepEqual(save.seenBadges,['first']);
    assert.deepEqual(save.skillBest,defaults().skillBest);
    assert.equal(coverAvailable(save,'together'),false);
  }
  assert.deepEqual(restore({seenBadges:'first'}).seenBadges,[]);
});

test('skill postmarks use a single unassisted win, never a hint or cumulative retries',()=>{
  const save = defaults();
  finish(save,0);finish(save,0);
  assert.equal(save.skillBest.leads,8);
  finish(save,5,{guided:true});
  assert.deepEqual(save.skillBest,{leads:8,tailwinds:0,follows:0});
  assert.ok(!earnedIds(save).includes('lead'));
  const wind=finish(save,5);
  assert.equal(wind.tailwinds,3);
  assert.equal(save.skillBest.tailwinds,3);
  finish(save,0,{wait:10000});
  finish(save,0);
  assert.deepEqual(restore(save).skillBest,{leads:10,tailwinds:3,follows:4});
  assert.deepEqual(achievements(save)[1].map(b=>b.done),[true,true,true,false]);
});

test('all 12 postmarks can coexist after a real ascent, replays and the epilogue',()=>{
  let save=defaults();
  for (const stop of STOPS) {
    finish(save,stop.stage,{character:endingIds[Math.min(3,Math.floor(stop.stage/5))],
      wait:stop.goal.label.includes('따라가기') ? 6000 : 0});
    save = restore(save);
  }
  assert.equal(totalStars(save),75);
  assert.equal(letterCount(save),4);
  assert.equal(secretReady(save),false);
  save.seenEndings = [...endingIds];
  assert.ok(secretReady(save));
  save.trueEnding = true;
  finish(save,0,{wait:10000});
  for (let i=25; i<=27; i++) finish(save,i);
  const all=earnedIds(save);
  assert.equal(new Set(all).size,12);
  const replay=restore({...save,seenBadges:all,cover:'together'});
  assert.deepEqual(replay.seenBadges,all);
  assert.deepEqual(earnedIds(replay),all);
  assert.equal(replay.cover,'together');
});
