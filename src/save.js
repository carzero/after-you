import { floorsBefore, stageConfig } from './progression.js';
import { lastStop, readMissions, STOPS } from './journey.js';
import { readStories } from './story.js';
import { endingIds, endingProgress, stampWin } from './endings.js';
import { recordSkills, restoreCollection } from './collection.js';

export const SAVE_KEY = 'after-you.save.v1';
export const defaults = () => restoreCollection({
  version: 1, unlockedStage: 0, chapterComplete: false, bestHeight: 0, theme: 'auto', best: {},
  seenStories: [], missions: [], ...endingProgress(), learned: false, practice: null,
  settings: { music: true, sound: true, vibration: false, reducedMotion: false, shortRescue: false }
});
export function loadSave(storage) {
  try {
    const raw = JSON.parse(storage.getItem(SAVE_KEY));
    if (!raw || raw.version !== 1) return defaults();
    const save = defaults();
    Object.assign(save, endingProgress(raw));
    save.seenStories = readStories(raw.seenStories);
    save.missions = readMissions(raw.missions);
    save.unlockedStage = Number.isInteger(raw.unlockedStage) ? Math.max(0, Math.min(2, raw.unlockedStage)) : 0;
    save.chapterComplete = raw.chapterComplete === true;
    save.theme = ['auto','ch01','ch02','ch03','ch04','ch05'].includes(raw.theme) ? raw.theme : 'auto';
    save.bestHeight = Number.isSafeInteger(raw.bestHeight) && raw.bestHeight >= 0 ? raw.bestHeight : 0;
    // Only the initial stage picker is capped at three. Climb records are open-ended.
    for (const [key, ms] of Object.entries(raw.best ?? {})) {
      const stage = Number(key);
      if (!Number.isSafeInteger(stage) || stage < 0 || String(stage) !== key || !Number.isSafeInteger(floorsBefore(stage + 1))) continue;
      if (Number.isFinite(ms) && ms > 0 && ms <= stageConfig(stage).seconds * 1000) save.best[stage] = ms;
    }
    for (const key of Object.keys(save.settings)) if (typeof raw.settings?.[key] === 'boolean') save.settings[key] = raw.settings[key];
    save.learned = raw.learned === true;
    save.practice = practiceTicket(save, raw.practice);
    return restoreCollection(save, raw);
  } catch { return defaults(); }
}
export function storeSave(storage, save) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch { return false; }
}
export function recordWin(save, stage, ms, character, trip) {
  stampWin(save, character, stage);
  save.unlockedStage = Math.max(save.unlockedStage, Math.min(2, stage + 1));
  if (stage === 2) save.chapterComplete = true;
  // Assisted practice opens the next stop and earns stamps, but never replaces a timed run.
  if (trip?.guided) return;
  recordSkills(save, trip);
  if (trip?.goalMet && trip.stop.stage === stage && !save.missions.includes(stage)) {
    save.missions.push(stage);
    save.missions.sort((a,b) => a-b);
  }
  save.best[stage] = Math.min(save.best[stage] ?? Infinity, ms);
}

// Older saves can contain the full height even when later times are missing.
// Search by height, not by the number of records. Never grant online progress.
export function highestPracticeStage(save) {
  if (!save.chapterComplete) return 0;
  let low = 0, high = Math.floor(save.bestHeight / stageConfig(0).rows) + 1;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (floorsBefore(mid) <= save.bestHeight) low = mid;
    else high = mid;
  }
  return low;
}

// A shortcut to a new practice run. Never restore a seed, items or a ranking token.
export function practiceTicket(save, entry) {
  if (!entry || !Number.isSafeInteger(entry.stage) || entry.stage < 0) return null;
  const {stage,character} = entry;
  if (stage > Math.max(lastStop(save), highestPracticeStage(save))) return null;
  if (!endingIds.includes(character) || (character !== 'potato' && !save.chapterComplete)) return null;
  return {stage, character, guided:entry.guided === true && stage < STOPS.length};
}
