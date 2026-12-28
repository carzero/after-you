import { characterArt, portrait, names } from './art.js';
import { CAST } from './performance.js';
import './cast.css';

export function castCard(id) {
  const c = CAST[id];
  return `<div class="cast-card" data-cast="${id}">
    <div class="cast-portrait">${characterArt(id,c.pose)}</div>
    <div class="cast-about"><b>${names[id]}</b>
    <strong>“${c.motto}”</strong><span>${c.habit}</span></div>
  </div>`;
}

export function showLine(el, line) {
  const key = line ? line.actor+'-'+line.kind : '';
  if (el.dataset.line === key) return;
  el.dataset.line = key;
  el.hidden = !line;
  if (!line) {
    delete el.dataset.cue;
    delete el.dataset.cast;
    el.replaceChildren();
    return;
  }
  const {actor,kind} = line;
  el.dataset.cue = kind;
  el.dataset.cast = actor;
  el.innerHTML = `${portrait(actor)}<b>${CAST[actor].short}</b><span>${CAST[actor][kind]}</span>`;
}

// Small illustrated props follow ballistic arcs around the landing point.
// Positions are evaluated from the same clock as the actor, including on pause.
const props = {
  potato: '<rect x="-6" y="-8" width="12" height="16" rx="1.5" fill="#fff8d8" stroke="#9e5b39"/><path d="M-3 -4h6m-6 3h5m-5 3h4" stroke="#d49359"/><circle cx="2" cy="4" r="2.3" fill="#c23c2b"/>',
  pigeon: '<path d="M-4 6Q-11 -3 4 -12Q10 -4 4 0L1 1L4 2Q2 6 -4 6Z" fill="#fffcec" stroke="#736b91"/><path d="M-6 10L2 -6" fill="none" stroke="#9282bb" stroke-width="1.4"/>',
  duck: '<path d="M-9 -5L-4 0L0 -8L4 0L9 -5L7 6H-7Z" fill="#ffd347" stroke="#a25917" stroke-width="1.3"/><circle cx="0" cy="1" r="2" fill="#db5734"/>',
  rabbit: '<path d="M-2 -10H7L2 -2L7 -1L-5 11L-2 2H-7Z" fill="#fff4bc" stroke="#b05c32" stroke-linejoin="round" stroke-width="1.5"/>'
};
const spark = '<path d="M0 -9Q1 -1 6 0Q1 1 0 9Q-1 1 -6 0Q-1 -1 0 -9" fill="#fff7bd" stroke="#e4a346"/>';
const inks = {potato:'#ffcd81',pigeon:'#d9d1ff',duck:'#ffda62',rabbit:'#ffb9a0'};
export function flourish(id, kind, elapsed, x, y) {
  const stumble = kind === 'crack';
  const duration = stumble ? 600 : 430;
  if (elapsed < 0 || elapsed >= duration) return '';
  const t = elapsed / duration;
  let bits = '';
  if (!stumble) {
    const width = 20 + (id === 'rabbit'?51:36)*Math.sqrt(t);
    bits += `<ellipse rx="${width}" ry="${width*.21}" fill="none" stroke="${inks[id]}" stroke-width="${(id==='rabbit'?7:4)*(1-t)}"/>
      <ellipse rx="${width*.9}" ry="${width*.18}" fill="none" stroke="white" stroke-width="${2*(1-t)}"/>`;
  }
  for (let i=0; i<6; i++) {
    const direction = i%2 ? 1 : -1;
    const pair = Math.floor(i/2);
    const u = Math.max(0,(t-pair*.055)/(1-pair*.055));
    const tall = pair === 0;
    const dx = direction*(12+Math.sqrt(u)*(tall ? 29 : pair===1 ? 48 : 38));
    const dy = -6 - (stumble ? 31:0) - (tall ? 57:pair===1 ? 32:18)*4*u*(1-u) - 11*u;
    const spin = direction*(18+u*(id==='pigeon'?55:130));
    const size = (tall?1:.69)*Math.min(1,6*u);
    bits += `<g transform="translate(${dx} ${dy}) rotate(${spin}) scale(${size})">${pair===1?spark:props[id]}</g>`;
  }
  return `<svg class="cast-flourish" data-motif="${id}" data-impact="${kind}" viewBox="-76 -108 152 126"
    style="left:${x}%;bottom:${y-18}px;opacity:${Math.min(1,(1-t)*3)}">${bits}</svg>`;
}
