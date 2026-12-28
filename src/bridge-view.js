import { artImage, chapterFile, icon } from './art.js';
import { GLIMPSE_MS, WIND_PERIOD } from './crossing.js';
import './bridge.css';

const symbols = {
  wind:'<path d="M3 8h11a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-2.5-4.5M5 16h9a3 3 0 1 1-3 3"/>',
  fog:'<path d="M4 12a4 4 0 0 1 2-7 6 6 0 0 1 11 2 4 4 0 0 1 3 6M2 14h12M6 18h15M3 21h9"/>',
  star:'<path d="m12 2 2.9 6.6L22 9l-5.5 5 1.8 7-6.3-3.7L5.7 21l1.8-7L2 9l7.1-.4Z" fill="#ffdf70"/><path d="M12 9v3l2 1" stroke="#864119"/>',
  glimpse:'<path d="M2 5h20v14H2zM2 5l10 8L22 5"/>'
};
const seal = kind => `<svg class="seal" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${symbols[kind]}</svg>`;
const names = {wind:'바람',fog:'안개',star:'별'};
const firstKind = plan => plan.marks.find(Boolean);
const seconds = plan => Number((plan.starMs/1000).toFixed(2));
export function mapStamp(plan) {
  if (!plan.count) return '';
  const kind = firstKind(plan);
  return `<em data-rule="${kind}">${seal(kind)}${plan.mixed?'종합':names[kind]} ${plan.count}칸</em>`;
}

export function ruleGuide(plan) {
  if (!plan.count) return '';
  const rules = {
    wind:'초록불에 뛰어 착지하면 다음 길이 보여요.',
    fog:'안개가 걷힐 때 안전한 쪽을 확인하세요.',
    star:`착지 후 ${seconds(plan)}초 안에 떠나세요.`
  };
  return [...new Set(plan.marks.filter(Boolean))].map(kind=>
    `<div class="rule-guide" data-rule="${kind}">${seal(kind)}<b>${names[kind]}</b>${rules[kind]}</div>`).join('');
}

const mist = `<svg class="mist" viewBox="0 0 120 45" aria-hidden="true">
  <path d="M15 39Q1 39 1 27T21 15Q32 -3 49 9Q69 -5 81 14Q96 7 103 20Q119 18 119 29T105 39Z" fill="#dde6ff" stroke="#9d9ec6" stroke-width="1.4"/>
  <path d="M11 35Q4 29 12 23Q21 18 26 23Q36 5 51 16Q68 2 77 20Q90 15 94 26Q109 17 114 30Q113 35 103 35" fill="#fffcfa"/>
  <path d="M22 27h32m14-4h16m-32 9h45" fill="none" stroke="#bab8db" stroke-linecap="round" stroke-width="3"/></svg>`;

// Only reveal the same lane as the simulation, and never read the hidden route.
export function bridgeTile(g, row, side, frame) {
  const {signal,hint,theme,cracked,y,height,drift} = frame;
  const kind = g.bridge.marks[row], next = row === g.player.row+1;
  const gone = g.expiredStar && row === g.player.row && side === g.player.side;
  const marked = next && signal?.side === side;
  const lit = hint?.[row] === side || marked;
  const covered = kind === 'fog' && row>g.player.row && hint?.[row]==null &&
    !(next && (signal?.clear || g.player.state==='jump'));
  const state = gone?'broken':covered?'unknown':g.observed[row][side];
  const age = g.clock - (cracked.get(row*2+side) ?? -Infinity);
  const cracking = state === 'broken' && age < 150, collapsing = state === 'broken' && age>=150 && age<600;
  const fading = kind==='star' && row===g.player.row && side===g.player.side && g.starLeft!==null;
  const label = state==='safe' ? icon('safe_check') : state==='broken' ? '×' : lit ? '✦' : String(row+1).padStart(2,'0');
  const art = state!=='broken' || cracking || collapsing
    ? artImage(chapterFile(theme,cracking?'crack':collapsing?'collapse':'tile'),'tile-art') : '';
  const tone = marked || (kind==='wind' && next && signal?.calm) ? 'lit' : kind;
  return `<div class="tile ${state} ${cracking?'cracking':collapsing?'collapsing':''} ${lit?'hint':''} ${marked?'beacon':''} ${fading?'fusing':''}"
    data-row="${row}" data-side="${side}" ${kind?`data-kind="${kind}"`:''} ${tone?`data-rule="${tone}"`:''}
    style="--collapse-opacity:${Math.max(0,1-(age-150)/450)};height:${height}px;bottom:${y}px;left:calc(${side===0?27:59}% + ${next?drift:0}px)">
    ${art}<span>${label}</span>${covered?mist:''}
    ${(kind||marked)&&state!=='broken'?`<i class="tile-seal">${seal(marked && !kind?'glimpse':kind)}</i>`:''}
    ${fading?`<i class="fuse" style="--left:${g.starLeft/g.bridge.starMs}"></i>`:''}</div>`;
}

export function notice(g, signal) {
  const {bridge:plan} = g;
  if (!plan.count) return null;
  const cue = (kind,text,ms,total,lit=false) => ({kind,text,ms,total,lit});
  const dir = signal?.side===0?'왼쪽 ↖':'오른쪽 ↗';
  if (g.phase==='hint') {
    const texts = {wind:'초록불에 뛰면 다음 길이 보여요', fog:'안개가 걷힐 때 길을 확인해요',
      star:`별에 착지하면 ${seconds(plan)}초 안에 출발!`};
    const kind=firstKind(plan);
    return cue(kind,plan.mixed?'바람 · 안개 · 별을 함께 건너요':texts[kind],g.config.hint-g.clock, g.config.hint);
  }
  if (g.phase!=='playing'||g.itemEffect) return null;
  if (signal?.kind==='glimpse') return cue('glimpse',`바람 편지 도착! ${dir}`,signal.ms,GLIMPSE_MS,true);
  if (signal?.kind==='wind') return signal.calm ?
    cue('wind','지금 점프! 다음 길을 볼 기회',signal.ms,plan.calmMs,true) :
    cue('wind','초록불에 뛰면 다음 길이 보여요',signal.ms,WIND_PERIOD-plan.calmMs);
  if (signal?.kind==='fog') return signal.clear ?
    cue('fog',`안개가 걷혔어요 · ${dir}`,signal.ms,plan.clearMs,true) :
    cue('fog','잠시 기다리면 길이 보여요',signal.ms,plan.fogMs);
  if (signal?.kind==='star') return cue('star','별이 사라지기 전에 점프!',signal.ms,plan.starMs);
  if (g.target==='star') return cue('star',`다음은 별 · 착지 후 ${seconds(plan)}초 안에 출발`);
  return null;
}

export function paintNotice(bar, cue, message) {
  const kind = cue?.kind || '';
  if (bar.dataset.cue !== kind) {
    bar.dataset.cue = kind;
    bar.querySelector('.rule-icon').innerHTML=kind?seal(kind):'';
  }
  bar.dataset.rule = cue?.lit?'lit':kind;
  const meter=bar.querySelector('.rule-timer');
  meter.hidden = !cue?.total;
  if (cue?.total) {
    meter.textContent=(Math.ceil(cue.ms/100)/10).toFixed(1)+'초';
    bar.style.setProperty('--left',Math.max(0,Math.min(1,cue.ms/cue.total)));
  }
  const el=bar.querySelector('#message'), text=cue?.text || message;
  if (el.textContent!==text) el.textContent=text;
}
