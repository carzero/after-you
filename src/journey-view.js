import { artImage, icon } from './art.js';
import { STOPS, progress, totalStars, countStars, lastStop } from './journey.js';
import { CHAPTERS, chapterAt } from './story.js';
import { crossingPlan } from './crossing.js';
import { mapStamp } from './bridge-view.js';
import { stageConfig } from './progression.js';
import './journey.css';

const two = n => String(n).padStart(2,'0');
const medal = filled => `<span aria-hidden="true" class="medal ${filled?'won':''}">★</span>`;
function stars(values) {
  return `<span class="medals" role="img" aria-label="별 ${countStars(values)}개">${values.map(medal).join('')}</span>`;
}
function ticket(save, stop, active, highest) {
  const {stage, title} = stop;
  const locked = stage > highest;
  const time = save.best[stage];
  const detail = locked ? '잠김' : time ? (time / 1000).toFixed(2)+'초' : stageConfig(stage).rows+'걸음';
  return `<button data-stop="${stage}" aria-pressed="${active === stage}" ${locked?'disabled':''}>
    <b>${two(stage+1)}</b><strong>${title}</strong>
    <small>${detail}</small>${locked ? icon('lock') : stars(progress(save,stage))}
  </button>`;
}

export function bindJourney({save, startPractice, busy, syncPause, audio}) {
  const get = id => document.getElementById(id);
  const d = get('journey');
  const open = get('journey-open');
  let active = 0, highest = 0;
  function update() {
    const total = totalStars(save);
    open.innerHTML = `${icon('finish_flag')}구간 지도 <b>★ ${total}</b>`;
    open.setAttribute('aria-label',`구간 지도 · 별 ${total}개 수집`);
  }
  update();

  function select(stage) {
    active = stage;
    const chapter = chapterAt(stage);
    const {seconds,goal} = STOPS[stage];
    const values = progress(save,stage);
    const locked = stage > highest;
    const guided = get('journey-guided').checked;
    get('journey-rule').innerHTML = mapStamp(crossingPlan(stage,stageConfig(stage).rows));
    for (const button of d.querySelectorAll('[data-stop]'))
      button.setAttribute('aria-pressed',String(+button.dataset.stop === stage));
    get('journey-goals').innerHTML = locked
      ? `${icon('lock')} ${chapter.start}구간을 통과하면 열려요.`
      : guided
        ? '완주 별과 도장만 받아요. 최단 시간은 기록하지 않아요.'
        : `<span>${medal(values[0])}완주</span><span>${medal(values[1])}${seconds}초 이내</span>
           <span>${medal(values[2])}${goal.label}</span>`;
    get('journey-guided').disabled = locked;
    get('journey-go').disabled = locked;
    get('journey-go').innerHTML = locked ? '아직 열리지 않았어요' :
      `${two(stage+1)}구간 ${guided ? '힌트 연습' : '연습'} 시작 ${icon('arrow_right')}`;
  }
  function showChapter(stage) {
    const chapter = chapterAt(stage);
    const stops = STOPS.slice(chapter.start,chapter.end+1);
    const collected = stops.reduce((n,s) => n+countStars(progress(save,s.stage)),0);
    d.dataset.chapter = chapter.id;
    get('journey-art').innerHTML = artImage('chapters/'+chapter.id+'/entry');
    get('journey-place').innerHTML = `<small>제${chapter.number}장　·　${chapter.start+1}–${chapter.end+1}구간</small>
      <h3>${chapter.title}</h3><b>★ ${collected} / 15</b><span id="journey-rule"></span>`;
    for (const tab of d.querySelectorAll('[data-leg]'))
      tab.setAttribute('aria-pressed',String(+tab.dataset.leg === chapter.start));
    get('journey-stops').innerHTML = stops.map(s => ticket(save,s,stage,highest)).join('');
    select(stage);
  }
  function show() {
    if (busy()) return;
    highest = lastStop(save);
    const total = totalStars(save);
    d.innerHTML = `<div class="journey-sheet">
      <div class="journey-head"><div><h2 id="journey-title">구간 지도</h2>
        <span class="journey-total">★ ${total} / ${STOPS.length*3}</span></div>
        <button id="journey-close" class="icon-button" aria-label="구간 지도 닫기">${icon('close')}</button></div>
      <div class="journey-sky"><div id="journey-art" aria-hidden="true"></div>
        <div id="journey-place" aria-live="polite"></div></div>
      <div class="journey-tabs" role="group" aria-label="챕터 선택">
        ${CHAPTERS.map(c=>`<button data-leg="${c.start}" aria-label="제${c.number}장 ${c.title}">${c.number}장</button>`).join('')}
      </div>
      <div id="journey-stops" role="group" aria-label="연습 구간 선택"></div>
      <div class="journey-bottom">
        <div id="journey-goals" aria-live="polite"></div>
        <label class="journey-help"><input type="checkbox" id="journey-guided">4칸씩 힌트 <small>연습 전용</small></label>
        <button class="primary" id="journey-go"></button>
      </div></div>`;
    showChapter(highest);
    d.showModal();
    d.scrollTop = 0;
    syncPause();
    get('journey-close').focus({preventScroll:true});
  }
  open.onclick = show;
  get('journey-options').onclick = show;
  d.onchange = () => select(active);
  d.onclick = event => {
    const b = event.target.closest('button');
    if (!b || b.disabled) return;
    if (b.id === 'journey-go') {
      if (busy() || active > lastStop(save)) return;
      const guided = get('journey-guided').checked;
      d.close();
      startPractice(active,guided);
    } else if (b.id === 'journey-close') d.close();
    else if (b.dataset.leg !== undefined) {
      const first = +b.dataset.leg;
      showChapter(highest >= first && highest < first+5 ? highest : first);
      audio.event('ui_click');
    } else if (b.dataset.stop !== undefined) {
      select(+b.dataset.stop);
      audio.event('ui_click');
    }
  };
  d.onclose = () => { if (!busy()) syncPause(); };

  function result(trip, success, previous) {
    const panel = get('result-stars');
    panel.hidden = !trip.stop;
    if (!trip.stop) return;
    const earned = progress(save,trip.stop.stage);
    const added = countStars(earned)-countStars(previous);
    const badge = totalStars(save) === STOPS.length*3 ? '별 75개 수집 완료!' :
      added > 0 ? `새 별 ${added}개` : success ? '모은 별' : '구간 목표';
    panel.innerHTML = `<div>${stars(earned)}<b>${badge}</b></div><small>${trip.summary}</small>`;
    update();
  }
  return {result};
}
