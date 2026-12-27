import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { PEOPLE } from '../src/game.js';
import { defaults, recordWin, loadSave } from '../src/save.js';
import { ENDINGS, endingIds, unread, collected } from '../src/endings.js';

function restore(raw) {
  return loadSave({getItem: () => JSON.stringify({version:1, ...raw})});
}

test('every playable character has a distinct illustrated ending and independent stamps', () => {
  assert.deepEqual(endingIds, PEOPLE);
  assert.equal(new Set(endingIds.map(id => ENDINGS[id].art)).size, PEOPLE.length);
  let save = defaults();
  for (const id of PEOPLE) {
    assert.ok(existsSync(new URL(`../assets/runtime/art-20261121/story/endings/${ENDINGS[id].art}.webp`, import.meta.url)));
    for (let i=0; i<5; i++) {
      assert.equal(save.stamps[id], i);
      assert.equal(collected(save, id), false);
      recordWin(save, 0, 5000, id);
      save = restore(save);
    }
    assert.ok(unread(save, id));
    save.seenEndings.push(id);
    recordWin(save, 7, 9999, id);
    save = restore(save);
    assert.equal(save.stamps[id], 5);
    assert.equal(unread(save, id), false);
  }
  assert.deepEqual(save.seenEndings, PEOPLE);
});

test('clearing stage 25 or higher immediately delivers only the current character’s letter', () => {
  const save = defaults();
  recordWin(save, 23, 12345, 'duck');
  assert.equal(save.stamps.duck, 1);
  recordWin(save, 24, 12345, 'rabbit');
  recordWin(save, 92, 12345, 'potato');
  assert.deepEqual(save.stamps, {potato:5, pigeon:0, duck:1, rabbit:5});
});

test('v1 saves keep earlier records and settings without assigning past wins to a character', () => {
  const legacy = {chapterComplete:true, bestHeight:451, best:{24:12345}, settings:{music:false}};
  const save = restore(legacy);
  assert.equal(save.chapterComplete, true);
  assert.equal(save.settings.music, false);
  assert.deepEqual(save.best, legacy.best);
  assert.equal(save.bestHeight, 451);
  assert.deepEqual(save.stamps, defaults().stamps);
  assert.deepEqual(save.seenEndings, []);
});

test('invalid counters and seen flags cannot add characters or hide a pending letter', () => {
  const save = restore({stamps:{potato:-3, pigeon:'5', duck:5.5, rabbit:77, fox:5},
    seenEndings:['potato','rabbit','rabbit','fox','__proto__']});
  assert.deepEqual(save.stamps, {potato:0,pigeon:0,duck:0,rabbit:5});
  assert.deepEqual(save.seenEndings, ['rabbit']);
  assert.ok(unread(restore({...save,seenEndings:'rabbit'}), 'rabbit'));
});
