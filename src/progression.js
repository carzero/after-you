export function stageConfig(stage = 0, crossing = true) {
  stage = Math.max(0, Math.trunc(stage));
  // A fresh chapter opens with time to read its rule and the longer route.
  const hint = !crossing || stage < 5 ? Math.max(600,2600-stage*200) :
    stage >= 25 ? Math.max(1800,2400-(stage-24)*100) :
    4000 - (Math.floor(stage/5)-1)*200 - stage%5*250;
  return {
    rows: Math.min(8 + stage * 2, 20), seconds: Math.min(35 + stage * 2, 50),
    hint,
    title: ['첫 번째 양보', '눈치의 기술', '접수 마감 임박'][stage] ?? '계속되는 구름길',
  };
}
export function restartStage(stage, outcome) {
  return outcome === 'success' ? stage + 1 : outcome === 'fall' ? Math.max(0, stage - 1) : stage;
}
export function floorsBefore(stage) {
  const n = Math.min(Math.max(0, stage), 6);
  return n * 8 + n * (n - 1) + Math.max(0, stage - 6) * 20;
}
export function heightReached(game) {
  const missed = !game.expiredStar && (game.player.state === 'fall' || game.result === 'fall');
  return floorsBefore(game.stage) + Math.max(0, game.player.row + (missed ? 0 : 1));
}
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
}
