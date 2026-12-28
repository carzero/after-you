import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, PEOPLE, JUMP_MS } from '../src/game.js';
import { TEMPERAMENTS, decideNpc } from '../src/npc.js';
import { CAST, jumpMotion, waitMotion, stumble, Reactions } from '../src/performance.js';
import { seededRandom } from '../src/progression.js';
import { validateCheckpoint } from '../server/validate-run.mjs';

const plan = (id, extra={}, random=()=>.5) => decideNpc({
  id, row:0, tiles:['unknown','unknown'], waits:0, remaining:35000, company:true, ...extra
}, random);

test('the same character keeps its start and pacing when the player changes', () => {
  for (const character of PEOPLE) {
    const g = new Game({character});
    for (const actor of g.actors.slice(1)) {
      const {first,delay} = TEMPERAMENTS[actor.id];
      assert.deepEqual([actor.nextThink,actor.delay],[first,delay]);
    }
  }
  const old = new Game({legacyNpcs:true});
  assert.deepEqual(old.actors.slice(1).map(a=>a.nextThink), [1600,900,500]);
  old.advance(old.config.hint+500);
  assert.ok(!old.drainEvents().some(e=>e.type==='hesitate'));
});

test('personalities depend on public observations, company, distance and urgency', () => {
  assert.equal(plan('potato').reason,'watch');
  assert.equal(plan('potato',{remaining:10000}).reason,'rush');
  for (const waits of [0,1]) assert.equal(plan('pigeon',{waits}).reason,'bow');
  assert.equal(plan('pigeon',{company:false}).reason,'lead');
  assert.equal(plan('duck').reason,'bluff');
  assert.equal(plan('duck',{waits:1}).reason,'lead');
  assert.equal(plan('rabbit').reason,'lead');
  assert.equal(plan('rabbit',{row:3}).reason,'stretch');
  assert.equal(plan('rabbit',{row:3,remaining:5000}).reason,'lead');
  for(const id of PEOPLE) {
    for (const tiles of [['broken','unknown'],['unknown','safe']]) {
      assert.deepEqual(plan(id,{tiles},()=>assert.fail('known route must not draw randomness')),{reason:'follow',side:1});
    }
    assert.equal(plan(id,{waits:3},()=>.99).side,1);
  }
});

test('motion varies in flight but foot positions, input lock and playable stats match', () => {
  assert.equal(new Set(PEOPLE.map(id=>jumpMotion(id,.5).lift)).size,4);
  assert.equal(new Set(PEOPLE.map(id=>stumble(id,300).lift)).size,4);
  const intents = ['watch','bow','bluff','stretch'];
  assert.equal(new Set(intents.map(intent=>waitMotion(intent,130).tilt)).size,4);
  for (const intent of intents) {
    assert.deepEqual(waitMotion(intent,130,true),{lift:0,tilt:0});
    assert.deepEqual(waitMotion(intent,520,false),{lift:0,tilt:0});
  }
  for(const id of PEOPLE) {
    const g = new Game({character:id,random:()=>0});
    g.advance(g.config.hint);
    assert.ok(g.move(0));
    g.advance(JUMP_MS-1);
    assert.ok(!g.move(1));
    g.advance(1);
    assert.equal(g.player.row,0);
    assert.equal(g.activeTime,420);
    assert.equal(g.player.state,'idle');
    for(const t of [0,1]) assert.equal(jumpMotion(id,t).lift,0);
    assert.deepEqual(jumpMotion(id,.5,true),{lift:0,tilt:0});
    assert.equal(stumble(id,320,true).tilt,0);
  }
  for(const key of ['first','close','crack','fall','catch','parcel','win'])
    assert.equal(new Set(PEOPLE.map(id=>CAST[id][key])).size,4);
});

test('close calls require a real crack on the same row within 850 ms in either order, or a late landing', () => {
  const game = {phase:'playing', clock:1900, player:{id:'potato'}, remaining:12000};
  const land = {actor:'potato',player:true,type:'land_safe',row:1,side:0,time:1000};
  const crack = {actor:'rabbit',player:false,type:'tile_crack',row:1,side:1,time:1850};
  for (const pair of [[land,crack],[{...crack,time:150},land]]) {
    const r = new Reactions();
    assert.equal(r.observe(game,pair),'potato');
    assert.equal(r.lineAt(game).kind,'close');
    assert.equal(r.lineAt({...game,phase:'result'}),null);
    assert.equal(r.lineAt({...game,clock:3500}),null);
  }
  for(const event of [{...crack,time:1851},{...crack,row:2}]) {
    const r = new Reactions();
    assert.equal(r.observe(game,[land,event]),undefined);
    assert.equal(r.lineAt(game).kind,'fall');
  }
  const r = new Reactions();
  r.observe({...game,remaining:3000},[land]);
  assert.equal(r.lineAt(game).kind,'close');
  r.observe(game,[{...crack,player:true,actor:'potato'}]);
  assert.equal(r.lineAt(game).kind,'crack');
});

test('server replay keeps rewards and scores across characters and different frame rates', () => {
  for(const character of PEOPLE) for(const seed of [1,52,93,212,455]) for(const step of [1000/60,50]) {
    const run = {character,seed,stage:0,peak:0,virtual:0,created:0};
    const g = new Game({...run,random:seededRandom(seed)}), moves = [];
    const route = g.hintRoute();
    const wait = ms => { for(let i=0;i<Math.ceil(ms/step);i++)g.advance(step); };
    wait(2700);
    for (const side of route) {
      moves.push({at:g.clock,side});
      assert.ok(g.move(side));
      wait(850);
    }
    const result = validateCheckpoint(run,{moves,end:g.clock},60000);
    assert.equal(result.outcome,'success');
    assert.equal(result.peak,8);
    assert.deepEqual(result.items,g.itemState());
  }
});
