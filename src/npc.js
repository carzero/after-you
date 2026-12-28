// The decision function sees only the public state of one row.
// Delays and random draws are replayed on the ranking server.
export const TEMPERAMENTS = {
  potato: {first:1140, delay:1050, courage:.34},
  pigeon: {first:1570, delay:740, courage:.22},
  duck:   {first:900,  delay:940, courage:.62},
  rabbit: {first:500,  delay:810, courage:.82}
};

export function decideNpc({id, tiles, waits, remaining, company, row}, random) {
  const safe = tiles.indexOf('safe');
  const broken = tiles.indexOf('broken');
  if (safe >= 0 || broken >= 0) return {side:safe >= 0 ? safe : 1-broken, reason:'follow'};

  const wait = (reason,delay) => ({side:null, reason, delay});
  const urgent = remaining <= 10000;
  let {courage, delay} = TEMPERAMENTS[id];
  if (id === 'potato') {
    // Checks his watch before taking a risk. Overtime changes everything.
    if (!urgent && waits === 0) return wait('watch',800);
    courage = urgent ? .94 : courage + .2*(waits-1);
  } else if (id === 'pigeon') {
    if (company && !urgent && waits < 2) return wait('bow',1000);
    courage = urgent || !company ? .64 : courage;
  } else if (id === 'duck') {
    if (!urgent && waits === 0) return wait('bluff',620);
    courage = waits > 1 ? .91 : courage;
  } else if (id === 'rabbit') {
    if (!urgent && row > 0 && row % 3 === 0 && waits === 0) return wait('stretch',520);
  }
  if (waits < 3 && random() >= courage) return wait('inspect',delay);
  return {side:random() < .5 ? 0 : 1, reason:id === 'potato' && urgent ? 'rush' : 'lead'};
}
