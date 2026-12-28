import test from 'node:test';
import assert from 'node:assert/strict';
import { Lesson, nextStepTip, retryTip } from '../src/lesson.js';
import { Game, JUMP_MS } from '../src/game.js';
import { defaults, loadSave, practiceTicket } from '../src/save.js';
import { floorsBefore, seededRandom } from '../src/progression.js';
import { validateCheckpoint } from '../server/validate-run.mjs';

test('the four-step lesson offers a second look and never advances on a wrong answer', () => {
  const lesson = new Lesson();
  assert.deepEqual(lesson.preview,[0,1]);
  assert.equal(lesson.useGlasses(),false);
  assert.equal(lesson.choose(1),false);
  assert.equal(lesson.step,0);
  assert.match(lesson.instruction[1],/왼쪽/);
  assert.ok(lesson.choose(0));
  assert.deepEqual(lesson.preview,[0,null]);
  assert.equal(lesson.choose(0),false);
  assert.deepEqual(lesson.preview,[0,1]);
  assert.ok(lesson.choose(1));
  assert.deepEqual(lesson.preview,[]);
  assert.equal(lesson.choose(0),false);
  assert.match(lesson.instruction[1],/✓/);
  assert.ok(lesson.choose(1));
  assert.equal(lesson.choose(0),false);
  assert.equal(lesson.step,3);
  assert.ok(lesson.useGlasses());
  assert.equal(lesson.useGlasses(),false);
  assert.deepEqual(lesson.preview,[0]);
  assert.equal(lesson.choose(1),false);
  assert.ok(lesson.choose(0));
  assert.ok(lesson.done);
  assert.equal(lesson.choose(1),false);
  assert.equal(new Lesson().step,0);
});

test('on-bridge help depends only on visible marks, never on a hidden path', () => {
  const a = new Game({random:()=>0}), b = new Game({random:()=>.9});
  assert.equal(nextStepTip(a),'');
  for (const g of [a,b]) g.advance(g.config.hint);
  assert.equal(nextStepTip(a),nextStepTip(b));
  assert.match(nextStepTip(a),/1번/);
  a.observed[0][0]='safe';
  assert.match(nextStepTip(a),/✓/);
  a.observed[0][0]='broken';
  assert.match(nextStepTip(a),/×/);
  a.bridge.marks[0]='fog';
  assert.equal(nextStepTip(a),'');
  b.move(0);
  assert.equal(nextStepTip(b),'');
});

test('failure advice distinguishes time, star expiry, an ordinary fall and a clear', () => {
  const g = new Game({random:()=>0,items:{inventory:['glasses']}});
  g.advance(g.config.hint);
  g.move(1);
  g.advance(JUMP_MS);
  assert.ok(g.skipRescue());
  assert.match(retryTip(g),/1번 오른쪽.*아이템/);
  g.expiredStar=true;
  assert.match(retryTip(g),/별 발판/);
  assert.match(retryTip({result:'timeout'}),/시간/);
  assert.equal(retryTip({result:'success'}),'');
});

test('practice shortcuts reject locked and corrupt selections and ignore inventory and ranking data', () => {
  const save=defaults();
  const ticket={stage:0,character:'potato',guided:true};
  for(const bad of [null,{},...[-1,1,1.5,Infinity,'0'].map(stage=>({...ticket,stage})),
    {...ticket,character:'duck'},{...ticket,character:'unknown'}]) assert.equal(practiceTicket(save,bad),null);
  assert.deepEqual(practiceTicket(save,{...ticket,token:'fake',inventory:['glasses'],seed:5}),ticket);
  const read=extra=>loadSave({getItem:()=>JSON.stringify({version:1,...extra})});
  assert.equal(read({}).practice,null);
  assert.equal(read({settings:{shortRescue:'yes'}}).settings.shortRescue,false);
  assert.equal(read({learned:1}).learned,false);
  const unlocked=read({learned:true,chapterComplete:true,bestHeight:floorsBefore(25),
    practice:{stage:25,character:'duck',guided:true},settings:{shortRescue:true}});
  assert.deepEqual(unlocked.practice,{stage:25,character:'duck',guided:false});
  assert.ok(unlocked.learned && unlocked.settings.shortRescue);
});

test('short rescue is accepted by the same online replay and keeps the fallback stage', () => {
  const run={created:0,virtual:0,peak:0,seed:27,character:'potato',stage:2,crossing:1};
  const game=new Game({...run,random:seededRandom(run.seed)});
  const side=1-game.hintRoute()[0], at=game.config.hint;
  game.advance(at);
  game.move(side);
  game.advance(JUMP_MS+600);
  assert.ok(game.skipRescue());
  const input={moves:[{side,at}],skipped:true,end:game.clock};
  const reply=validateCheckpoint(run,input,game.clock);
  assert.equal(reply.outcome,'fall');
  assert.equal(reply.stage,1);
  assert.equal(reply.peak,floorsBefore(2));
});
