// Public markers depend only on the stage, never on the seed or safe lane.
export const CROSSING_VERSION = 1;
export const BRIDGE_KINDS = ['wind','fog','star'];
export const WIND_PERIOD = 2000;
export const GLIMPSE_MS = 1500;

export function crossingPlan(stage, rows, enabled=true) {
  const chapter = Math.min(4, Math.floor(stage/5));
  const rank = stage >= 25 ? 4 : stage % 5;
  const marks = Array(rows).fill(null);
  const mixed = chapter === 4;
  const count = !enabled || !chapter ? 0 : mixed ? Math.min(9,6+rank) : 3+rank;
  // At least one ordinary row between markers. Never time the start or finish.
  for (let i=0; i<count; i++) {
    const row = 2+Math.floor(i*(rows-2)/count);
    const order = mixed ? (i + (stage >= 25 ? stage-24 : 0))%3 : chapter-1;
    marks[row] = BRIDGE_KINDS[order];
  }
  return {
    marks, count, mixed, memoryChance:enabled ? (25+chapter*5)/100 : .25,
    calmMs: 1050-rank*100-(mixed?100:0),
    fogMs: 900+rank*100+(mixed?100:0),
    clearMs: 1100-rank*75,
    starMs: (mixed?3500:4500)-rank*250
  };
}

export function windAt(plan, elapsed) {
  const t = elapsed % WIND_PERIOD;
  const calm = t >= 400 && t < 400+plan.calmMs;
  // Ease to rest during the green window so a takeoff never swaps the lanes.
  const sweep = (t < 400 ? t+WIND_PERIOD : t)-400-plan.calmMs;
  const drift = calm ? 0 : 11*Math.sin(2*Math.PI*sweep/(WIND_PERIOD-plan.calmMs));
  return {calm,drift,ms:calm ? plan.calmMs-(t-400) : t<400 ? 400-t : WIND_PERIOD-t+400};
}

export function fogAt(plan, elapsed) {
  const t = elapsed % (plan.fogMs+plan.clearMs);
  return {clear:t>=plan.fogMs,ms:t<plan.fogMs ? plan.fogMs-t : plan.fogMs+plan.clearMs-t};
}
