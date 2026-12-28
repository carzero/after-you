import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, CHAPTERS, SCENES, canReplay, chapterAt, chapterClear, entrance } from '../src/story.js';
import { defaults, loadSave, recordWin } from '../src/save.js';
import { floorsBefore } from '../src/progression.js';
import { FINAL_STAGE } from '../src/endings.js';

const load = fields => loadSave({getItem:() => JSON.stringify({version:1, ...fields})});

test('the prologue leads into five chapters once, then endless play', () => {
  const save = defaults();
  save.theme = 'ch05';
  assert.equal(CHAPTERS.length, 5);
  assert.equal(OPENING.beats.length, 1);
  for (let n=0; n<FINAL_STAGE; n++) {
    const chapter = CHAPTERS[Math.floor(n/5)];
    assert.equal(chapterAt(n), chapter);
    assert.equal(chapter.beats.length, 2);
    const expected = n === 0 ? [OPENING, chapter] : n % 5 === 0 ? [chapter] : [];
    assert.deepEqual(entrance(save,n), expected);
    save.seenStories.push(...expected.map(s => s.id));
    assert.deepEqual(entrance(save,n), []);
    if (n%5 === 4) {
      if (n === FINAL_STAGE-1) assert.match(chapterClear(n).text,/무한 도전/);
      else assert.ok(chapterClear(n).text.includes(chapterAt(n+1).title));
    } else assert.equal(chapterClear(n), null);
  }
  for (const stage of [FINAL_STAGE,49,50,1000]) {
    assert.equal(chapterAt(stage), undefined);
    assert.deepEqual(entrance(defaults(),stage), []);
    assert.equal(chapterClear(stage), null);
  }
});

test('story replay follows height or completed stages from legacy saves', () => {
  assert.deepEqual(SCENES.filter(s => canReplay(defaults(),s)), [OPENING,CHAPTERS[0]]);
  for (const chapter of CHAPTERS.slice(1)) {
    const threshold = floorsBefore(chapter.start);
    assert.equal(canReplay(load({bestHeight:threshold-1}),chapter), false);
    assert.equal(canReplay(load({bestHeight:threshold}),chapter), true);
    const save = defaults();
    recordWin(save,chapter.start-1,12050,'potato');
    assert.equal(canReplay(load(save),chapter), true);
    assert.deepEqual(entrance(load(save),chapter.start+1), [OPENING,chapter]);
  }
});

test('saved scene ids are validated independently of stamps and character unlocks', () => {
  const save = load({seenStories:['ch02','ch02',null,'unknown','opening'],stamps:{duck:2}});
  assert.deepEqual(save.seenStories,['opening','ch02']);
  assert.deepEqual(entrance(save,5),[]);
  assert.equal(save.chapterComplete,false);
  assert.equal(save.stamps.duck,2);
  assert.deepEqual(load({seenStories:'ch02'}).seenStories,[]);
});
