import test from 'node:test';
import assert from 'node:assert/strict';
import { poseFor } from '../src/art-layout.js';
import { AudioBus } from '../src/audio.js';

test('art poses follow simulation boundaries and landing art never delays input', () => {
  const actor = {state:'fall',until:1400};
  for (const [time,expected] of [[0,'hover'],[149,'hover'],[150,'hover'],[599,'hover'],[600,'fall'],[1049,'fall'],[1050,'rescued'],[1399,'rescued']]) assert.equal(poseFor(actor,time),expected);
  assert.equal(poseFor({state:'idle'},100,0),'land');assert.equal(poseFor({state:'idle'},160,0),'idle');
  assert.equal(poseFor({state:'jump',until:420},110,0),'jump');assert.equal(poseFor({state:'finished'},110),'finished');
});
test('VFX follow simulation clocks and are omitted for reduced motion',async()=>{
  const {worldEffects}=await import('../src/art-layout.js');
  assert.deepEqual(worldEffects(100,100,undefined),[{kind:'takeoff',opacity:1}]);
  assert.deepEqual(worldEffects(260,100,undefined),[]);
  assert.equal(worldEffects(219,undefined,100)[0].kind,'landing');
  assert.deepEqual(worldEffects(220,undefined,100),[]);
  assert.deepEqual(worldEffects(100,100,100,true),[]);
});

test('lateral jumps start at the previous tile and move continuously to the landing lane', async () => {
  const {actorX} = await import('../src/art-layout.js');
  const observed = [['safe','unknown']];
  const player = {row:-1, side:1, state:'jump'};
  assert.equal(actorX(player,0,observed,0),18);
  player.row=0;
  const takeoff=actorX(player,0,observed);
  const landing=actorX(player,0,observed,1);
  assert.equal(takeoff,actorX({row:0,side:0,state:'idle'},0,observed));
  assert.equal(landing,actorX({row:1,side:1,state:'idle'},0,observed));
  assert.equal(landing-takeoff,32);
  assert.equal(actorX(player,0,observed,0.5),(takeoff+landing)/2);
});
