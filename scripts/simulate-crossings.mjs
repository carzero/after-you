// Replays the public preview perfectly. These policies measure timing budgets,
// not the memory or success rate of a human player.
import assert from 'node:assert/strict';
import { Game, PEOPLE } from '../src/game.js';
import { seededRandom, floorsBefore } from '../src/progression.js';
import { STOPS } from '../src/journey.js';
import { CROSSING_VERSION } from '../src/crossing.js';
import { validateCheckpoint } from '../server/validate-run.mjs';

for(const delay of [350,1100]){
  let runs=0, gusts=0, fogs=0, stars=0, minTime=Infinity, minGoal=Infinity, minFuse=Infinity;
  const times=[];
  for(let stage=0;stage<26;stage++) for(const character of PEOPLE) for(let k=1;k<=10;k++){
    const seed=stage*1000+k*15883;
    const run={seed,character,stage,crossing:CROSSING_VERSION,peak:0,virtual:0,created:0};
    const g=new Game({...run,random:seededRandom(seed)});
    const route=g.hintRoute(),moves=[];
    const step=1000/(k%2 ? 30 : 60);
    const wait=ms=>{
      for(let i=0;i<Math.ceil(ms/step);i++)g.advance(step);
    };
    wait(g.config.hint+30);
    for(const side of route){
      wait(delay);
      const signal=g.signal();
      if(signal?.kind==='wind') {
        if(!signal.calm)wait(signal.ms+40);
        assert.ok(g.signal().calm);
        gusts++;
      }else if(signal?.kind==='fog') {
        if(!signal.clear)wait(signal.ms+80);
        assert.equal(g.signal().side,side);
        fogs++;
      }else if(signal?.kind==='glimpse'){
        assert.equal(signal.side,side);
      }else if(signal?.kind==='star'){
        minFuse=Math.min(minFuse,g.starLeft);
        stars++;
      }
      moves.push({at:g.clock,side});
      assert.ok(g.move(side));
      while(g.player.state==='jump'&&!g.result)g.advance(step);
    }
    const reply=validateCheckpoint(run,{moves,end:g.clock},80000);
    assert.equal(reply.outcome,'success');
    assert.equal(reply.peak,floorsBefore(stage+1));
    assert.deepEqual(reply.items,g.itemState());
    minTime=Math.min(minTime,g.remaining);
    if(STOPS[stage])minGoal=Math.min(minGoal,STOPS[stage].seconds*1000-g.activeTime);
    times[stage]=Math.max(times[stage]||0,Math.ceil(g.activeTime));
    runs++;
  }
  console.log(JSON.stringify({delay,runs,gusts,fogs,stars,minTime:Math.floor(minTime),
    minFuse:Math.floor(minFuse),minGoal:Math.floor(minGoal),slowestStageMs:times}));
}
