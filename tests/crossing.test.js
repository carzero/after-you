import test from 'node:test';
import assert from 'node:assert/strict';
import {Game, PEOPLE, JUMP_MS, FALL_MS} from '../src/game.js';
import {stageConfig, heightReached, floorsBefore, seededRandom} from '../src/progression.js';
import {crossingPlan, BRIDGE_KINDS, WIND_PERIOD, GLIMPSE_MS} from '../src/crossing.js';
import {validateCheckpoint} from '../server/validate-run.mjs';

function approach(stage,options={}) {
  const g = new Game({stage,random:()=>0,...options});
  const path = g.hintRoute();
  g.advance(g.config.hint);
  for (const side of path.slice(0,2)) {
    assert.ok(g.move(side));
    g.advance(JUMP_MS);
  }
  return g;
}

test('markers progress by chapter, separate hazards and leave both ends untimed',()=>{
  for(let s=0;s<100;s++){
    const {rows}=stageConfig(s), plan=crossingPlan(s,rows);
    assert.deepEqual(plan,new Game({stage:s,random:()=>.91}).bridge);
    assert.equal(plan.marks.length,rows);
    assert.equal(plan.marks.filter(Boolean).length,plan.count);
    for(let i=0;i<rows;i++)if(plan.marks[i]){
      assert.ok(i>=2 && i<rows-1 && !plan.marks[i-1]);
    }
    const kinds=[...new Set(plan.marks.filter(Boolean))].sort();
    assert.deepEqual(kinds,s<5?[]:s<20?[BRIDGE_KINDS[Math.floor(s/5)-1]]:[...BRIDGE_KINDS].sort());
    if(s>=5 && s<25 && s%5)assert.ok(plan.count>=crossingPlan(s-1,rows).count);
  }
});

test('a calm takeoff earns just one short preview on safe landing, never on a miss',()=>{
  const g=approach(5);
  assert.equal(g.signal().calm,false);
  g.advance(399);assert.equal(g.signal().calm,false);
  g.advance(1);assert.equal(g.signal().calm,true);
  assert.equal(g.signal().drift,0);
  g.advance(g.bridge.calmMs-1);
  assert.ok(g.move(0));
  assert.equal(g.signal(),null);
  g.advance(JUMP_MS);
  assert.deepEqual(g.signal(),{kind:'glimpse',side:0,ms:GLIMPSE_MS});
  assert.equal(g.hintRoute(),null);
  g.advance(GLIMPSE_MS);
  assert.equal(g.signal(),null);
  for(const [wait,side] of [[0,0],[400,1],[400+g.bridge.calmMs,0]]){
    const miss=approach(5);
    miss.advance(wait); assert.ok(miss.move(side)); miss.advance(JUMP_MS);
    assert.equal(miss.signal(),null);
    assert.ok(!miss.drainEvents().some(e=>e.type==='tailwind'));
  }
  const later=approach(9);
  later.advance(WIND_PERIOD+400);
  assert.equal(later.signal().calm,true);
});

test('fog repeats the same one-tile clue and never commits fake NPC knowledge',()=>{
  const g=approach(10,{random:()=>.9});
  const {fogMs,clearMs}=g.bridge;
  assert.equal(g.signal().side,null);
  g.advance(fogMs-1);
  assert.equal(g.signal().side,null);
  g.advance(1);
  assert.equal(g.signal().side,1);
  assert.deepEqual(g.observed[2],['unknown','unknown']);
  g.advance(clearMs);
  assert.equal(g.signal().side,null);
  g.advance(fogMs);
  assert.equal(g.signal().side,1);
  assert.equal(g.hintRoute(),null);
  assert.ok(g.move(1));g.advance(JUMP_MS);
  assert.equal(g.player.row,2);
});

test('only stepping onto a star starts its fuse, and a last millisecond jump escapes',()=>{
  const g=approach(15);
  g.advance(8000);
  assert.equal(g.starLeft,null);
  g.move(0);g.advance(JUMP_MS);
  assert.equal(g.starLeft,4500);
  g.advance(4499);
  assert.ok(g.move(0));
  g.advance(JUMP_MS);
  assert.equal(g.player.row,3);
  assert.equal(g.expiredStar,false);
  assert.equal(g.starLeft,null);
});

test('pause and items freeze signals, with only the item spending round time',()=>{
  for(const stage of [5,10,15]) {
    const g=approach(stage,{items:{inventory:['memory']}});
    if(stage===15){g.move(0);g.advance(JUMP_MS)}
    g.advance(480);
    const original=g.signal(),left=g.remaining;
    g.setPaused(true);g.advance(10000);
    assert.deepEqual(g.signal(),original);
    assert.equal(g.remaining,left);
    g.setPaused(false);
    assert.ok(g.useItem(0));
    g.advance(999);
    assert.equal(g.signal(),null);
    assert.equal(g.hintRoute()[g.player.row+1],0);
    g.advance(1);
    assert.deepEqual(g.signal(),original);
    assert.equal(g.remaining,left-1000);
  }
});

test('expired star collapses once, counts the earned floor and allows the existing rescue skip',()=>{
  for(const skip of [true,false]){
    const g=approach(19);
    g.move(0);g.advance(JUMP_MS);
    const earned=heightReached(g);
    g.advance(g.bridge.starMs);
    assert.equal(g.phase,'rescuing');
    assert.equal(g.move(0),false);
    if(skip)assert.ok(g.skipRescue());else g.advance(FALL_MS);
    assert.equal(g.result,'fall');
    assert.equal(earned,floorsBefore(19)+3);
    assert.equal(heightReached(g),earned);
    assert.equal(g.drainEvents().filter(e=>e.player && e.type==='tile_crack').length,1);
  }
  const timed=approach(15);
  timed.move(0);timed.advance(JUMP_MS);timed.remaining=timed.bridge.starMs;
  timed.advance(timed.bridge.starMs);
  assert.equal(timed.result,'timeout');
});

test('later memory rewards improve without rerolling or changing the six-tile race',()=>{
  for(const [stage,crossing,item] of [[0,true,'glasses'],[24,true,'memory'],[24,false,'glasses']]) {
    const g=approach(stage,{crossing,random:()=>.39});
    for(let i=0;i<4;i++){assert.ok(g.move(0));g.advance(JUMP_MS)}
    assert.deepEqual(g.inventory,[item]);
    assert.equal(g.rewardCeiling,stage);
  }
});

test('only public urgency shortens companion hesitation on a ticking star',()=>{
  const g=approach(15,{random:()=>.99});
  g.move(1);g.advance(JUMP_MS);
  const friend=g.actors.find(a=>a.id==='pigeon');
  Object.assign(friend,{row:2,state:'idle',waits:1});
  g.think(friend);
  assert.equal(friend.state,'jump');
  assert.equal(friend.side,1);
});

test('server checks star expiry and item freezes at exact timestamps and preserves earlier versions',()=>{
  const run={character:'duck',crossing:1,stage:15,seed:37,virtual:0,created:0,peak:0,items:{inventory:['glasses']}};
  const play=(crossing,late)=>{
    const g=new Game({...run,crossing,random:seededRandom(run.seed)}), path=g.hintRoute(),moves=[];
    const wait=ms=>{while(ms>0){const d=Math.min(ms,1000/60);g.advance(d);ms-=d;}};
    wait(g.config.hint+50);
    for(const [i,side] of path.entries()){
      moves.push({at:g.clock,side});assert.ok(g.move(side));wait(490);
      if(i===2){
        moves.push({at:g.clock,type:'item',index:0});assert.ok(g.useItem(0));wait(1010);
        wait(g.bridge.starMs-80+(late?1:-1));
        if(crossing&&late){assert.ok(g.skipRescue());break;}
      }
    }
    const input={moves,end:g.clock,skipped:g.expiredStar,crossing:0};
    const result=validateCheckpoint({...run,crossing:crossing?1:undefined},input,90000);
    assert.equal(result.outcome,g.result);
    assert.equal(result.peak,heightReached(g));
    assert.deepEqual(result.items,g.itemState());
    return {result,input};
  };
  assert.equal(play(true,false).result.outcome,'success');
  assert.equal(play(false,true).result.outcome,'success');
  const {input,result}=play(true,true);
  assert.equal(result.outcome,'fall');
  assert.equal(result.stage,14);
  assert.throws(()=>validateCheckpoint(run,{...input,end:input.end+10,moves:[...input.moves,{at:input.end,side:0}]},90000),/중복/);
});

test('all four characters can finish each normal and mixed crossing with server-verified inventory',()=>{
  for(const character of PEOPLE)for(let stage=5;stage<=25;stage++){
    const run={stage,character,crossing:1,seed:stage+1,virtual:0,created:0,peak:0};
    const g=new Game({...run,random:seededRandom(run.seed)}),moves=[],path=g.hintRoute();
    g.advance(g.config.hint);
    for(const side of path){
      if(g.target==='wind')g.advance(410);
      if(g.target==='fog')g.advance(g.bridge.fogMs);
      moves.push({at:g.clock,side});assert.ok(g.move(side));g.advance(500);
    }
    assert.equal(g.result,'success');
    const checked=validateCheckpoint(run,{moves,end:g.clock},90000);
    assert.equal(checked.outcome,g.result);
    assert.deepEqual(checked.items,g.itemState());
  }
});
