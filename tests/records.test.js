import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, highestPracticeStage, loadSave, recordWin, storeSave } from '../src/save.js';

test('endless climb keeps each fastest time across reloads without changing character unlocks', () => {
  let raw;
  const storage = { setItem: (_, value) => { raw = value; }, getItem: () => raw };
  const save = defaults();
  for (const stage of [0, 1, 2, 3, 4, 10, 50]) recordWin(save, stage, 14000.5);
  recordWin(save, 3, 9900);
  save.bestHeight = 78;
  assert.ok(storeSave(storage, save));
  const restored = loadSave(storage);
  assert.deepEqual(restored, save);
  recordWin(restored, 3, 11000);
  assert.equal(restored.best[3], 9900);
  assert.equal(restored.unlockedStage, 2);
  assert.equal(restored.chapterComplete, true);
});

test('only valid stage numbers and times are imported from a v1 save', () => {
  const storage = { getItem: () => JSON.stringify({
    version: 1,
    best: {0: 9900, 1: null, 2: '12400', 3: -1, 4: 9300.5, 5: 90000, '08': 9000,
      '-1': 5300, '3.5': 7500, '6.5': 7160, bad: 4200, '9007199254740992': 9900}
  }) };
  assert.deepEqual(loadSave(storage).best, {0: 9900, 4: 9300.5});
});

test('practice starts only at a reached stage, including older saves missing split times', () => {
  assert.equal(highestPracticeStage({ chapterComplete:false, bestHeight:78 }), 0);
  for(const [bestHeight, stage] of [[30,3], [43,3], [44,4], [78,6], [97,6], [98,7], [200078,10006]]) {
    assert.equal(highestPracticeStage({ chapterComplete:true, bestHeight }), stage);
  }
});
