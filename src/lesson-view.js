import { artImage, chapterFile, characterArt, icon } from './art.js';
import { ITEMS, itemIcon } from './items.js';
import { Lesson, lessonLength } from './lesson.js';
import './lesson.css';

const slotX = lane => lane == null ? 50 : lane === 0 ? 29 : 71;
const slotY = row => 8 + row * 17;
const point = (row,lane) => `left:${slotX(lane)}%;bottom:${slotY(row)}%`;
const arrow = side => side == null ? '?' : side === 0 ? '↖' : '↗';

function board(lesson, id) {
  const {step, preview, lane, done} = lesson;
  const friend = id === 'pigeon' ? 'potato' : 'pigeon';
  let tiles = '';
  for (let row=1;row<=lessonLength;row++) {
    for (const side of [0,1]) {
      const next = row === step+1;
      const broken = row === 3 && step>=2 && side===0;
      const checked = row === 3 && step>=2 && side===1;
      const lit = next && (step===0 && side===preview[0] || step===3 && side===preview[0]);
      const label = broken ? '×' : checked ? icon('safe_check') : lit ? '✦' : '0'+row;
      tiles += `<span style="${point(row,side)}" class="class-tile ${next?'up-next':''} ${broken?'cracked':checked?'checked':lit?'lit':''}">
        ${artImage(chapterFile('ch01',broken?'crack':'tile'))}<b>${label}</b>
      </span>`;
    }
  }
  return `${artImage(chapterFile('ch01','sky'),'class-sky')}
    ${artImage(chapterFile('ch01','start'),'class-start')}${tiles}
    ${step===2 ? `<span class="class-friend">${characterArt(friend,'after_you')}</span>` : ''}
    <span class="class-player" style="${point(step,lane)}">${characterArt(id,done?'finished':'idle')}</span>`;
}

function clues(lesson) {
  const {step, preview} = lesson;
  if (lesson.done) return `<b>${icon('safe_check')} 네 칸 연습 완료</b>`;
  if (step===2) return `<b>${icon('safe_check')} 안전</b><b class="avoid">× 무너짐</b>`;
  if (lesson.needsItem) return `<b>${icon('wish')} 연습용 아이템 도착!</b>`;
  return preview.map((side,i)=>{
    const number = step===3 ? 4 : i+1;
    const word = side==null ? '기억해 보기' : side===0 ? '왼쪽' : '오른쪽';
    return `<b aria-label="${number}번 ${word}" class="${number===step+1?'now':''}">${number}번 <i>${arrow(side)}</i></b>`;
  }).join('') + (step===1 && preview[1]===null ? '<button id="recall">다시 보기</button>' : '');
}

function handbook() {
  return `<div class="rule-book">
    <section><h3>안전한 길 찾기</h3>
      <p><b>↖ 왼쪽　↗ 오른쪽</b> 번호 순서대로 한 칸씩 뛰어요. 두 발판 중 하나만 안전해요.</p>
      <p><b>✓ 안전　× 무너짐</b> 친구가 확인한 길을 이용하세요. 추락하면 한 구간 아래로, 시간 초과 땐 같은 구간으로 돌아가요. 1구간에서는 그대로 다시 시작해요.</p>
      <h3>특수 발판</h3>
      <p><b>바람</b> 초록불에 뛰어 안전하게 착지하면 다음 길이 1.5초간 보여요.</p>
      <p><b>안개</b> 잠시 기다리면 안전한 쪽이 드러나요.</p>
      <p><b>별</b> 착지하면 시간이 줄어요. 사라지기 전에 다음 점프를 시작하세요.</p>
    </section>
    <section><h3>6번째 발판 선착순</h3>
      <p>가장 먼저 도착하면 아이템을 받아요. 최대 3개까지 다음 구간으로 가져가요.</p>
      ${Object.entries(ITEMS).map(([kind,item])=>`<div class="book-item">${itemIcon(kind)}<p><b>${item.name}</b> ${item.description}</p></div>`).join('')}
      <p>아이템을 쓰는 동안에도 전체 제한 시간은 줄어들어요. 정거장에서 새로 출발하면 보관함은 비워져요.</p>
      <h3>연습과 조작</h3>
      <p>구간 지도에서 4칸씩 힌트를 켜면 완주 별과 도장을 모으면서 길을 익힐 수 있어요.</p>
      <p class="book-keys">← → 이동　·　1 2 3 아이템<br>Esc / P 일시정지·재개　·　R 실패 후 재도전</p>
    </section></div>`;
}

export function bindLesson({save, persist, audio, selected, reduced, beginPractice, busy}) {
  const d = document.getElementById('learn');
  const get = id => d.querySelector('#'+id);
  const entry = document.getElementById('learn-open');
  let lesson, source, section, jumping;
  const titleLabel = () => {
    entry.innerHTML = icon('info')+(save.learned ? '건너는 법' : '첫걸음 연습');
  };
  titleLabel();

  function draw(focus) {
    const [headline, text] = lesson.instruction;
    const finish = {title:'1구간 힌트 연습',story:'다리 건너기',pause:'일시정지로',result:'결과로'};
    get('class-scene').innerHTML = board(lesson, selected());
    get('class-cues').innerHTML = clues(lesson);
    get('class-copy').classList.toggle('miss',lesson.missed);
    get('class-copy').innerHTML = `<h3>${headline}</h3><p>${text}</p>`;
    get('class-count').textContent = `${lesson.step} / ${lessonLength}${lesson.missed ? ' · 다시 시도' : ''}`;
    get('class-actions').innerHTML = lesson.done ?
      `<button id="class-again">${icon('retry')} 한 번 더</button>
      <button id="class-finish">${finish[source]} ${icon('arrow_right')}</button>` :
      lesson.needsItem ? `<button id="class-item">${itemIcon('glasses')} 눈치 안경 사용</button>` :
      `<button data-leap="0">${icon('arrow_left')} 왼쪽</button><button data-leap="1">오른쪽 ${icon('arrow_right')}</button>`;
    if (focus) {
      const target = d.querySelector(lesson.done ? '#class-finish' : lesson.needsItem ? '#class-item' : focus);
      target?.focus({preventScroll:true});
    }
  }

  function turn(tab) {
    section = tab;
    for (const button of d.querySelectorAll('[data-lesson]')) button.setAttribute('aria-pressed',String(button.dataset.lesson===tab));
    get('class-room').hidden = tab!=='demo';
    get('book').hidden = tab!=='book';
    d.scrollTop = 0;
  }

  function show(from, tab='demo') {
    if (d.open || (busy() && from!=='story')) return;
    source = from;
    lesson = new Lesson();
    d.innerHTML = `<header class="class-head">
        <h2 id="class-title">건너는 법</h2>
        <button class="icon-button" id="class-close" aria-label="건너는 법 닫기">${icon('close')}</button>
      </header>
      <div class="class-tabs" role="group" aria-label="도움말">
        <button data-lesson="demo">네 칸 연습</button><button data-lesson="book">발판 · 아이템 · 조작</button>
      </div>
      <section id="class-room">
        <div id="class-scene" aria-hidden="true"></div>
        <div class="class-paper">
          <div class="class-meta"><span>시간 제한 없음 · 기록 제외</span><b id="class-count"></b></div>
          <div id="class-cues"></div><div id="class-copy" aria-live="polite" aria-atomic="true"></div>
          <div id="class-actions"></div>
        </div>
      </section>
      <div id="book">${handbook()}</div>`;
    draw();
    turn(tab);
    d.showModal();
    d.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }

  function jump(side) {
    if (jumping || lesson.done || lesson.needsItem) return;
    const before = d.querySelector('.class-player').getBoundingClientRect();
    const correct = lesson.choose(side);
    draw(`[data-leap="${side}"]`);
    if (!correct) { audio.event('ui_back'); return; }
    if (lesson.done && !save.learned) {
      save.learned = true;
      persist();
      titleLabel();
    }
    if (reduced()) { audio.event(lesson.done ? 'unlock' : 'land_safe'); return; }
    audio.event('jump');
    const hero = d.querySelector('.class-player');
    const after = hero.getBoundingClientRect();
    const x = before.left-after.left, y = before.top-after.top;
    const flight = hero.animate([
      {translate:`${x}px ${y}px`, easing:'ease-out'},
      {translate:`${x*.50}px -21px`, offset:.53, easing:'ease-in'},
      {translate:'0 0', offset:.9}, {translate:'0 2px'}, {translate:'0 0'}
    ], {duration:380});
    jumping = flight;
    flight.onfinish = () => {
      if (jumping !== flight) return;
      jumping = null;
      if (d.open && !document.hidden && section==='demo') audio.event(lesson.done ? 'unlock' : 'land_safe');
    };
  }
  function useItem() {
    if (jumping || !lesson.useGlasses()) return;
    audio.event('hint_show');
    draw('[data-leap="0"]');
  }
  d.onkeydown = e => {
    if (section !== 'demo' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!['ArrowLeft','ArrowRight','1'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    if (e.key==='1') useItem();
    else jump(e.key==='ArrowRight' ? 1 : 0);
  };
  d.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.id==='class-close') d.close();
    else if (button.dataset.lesson) turn(button.dataset.lesson);
    else if (button.dataset.leap !== undefined) jump(Number(button.dataset.leap));
    else if (button.id==='class-item') useItem();
    else if (button.id==='recall') {
      lesson.recalled = true;
      draw('[data-leap="0"]');
    } else if (button.id==='class-again' && !jumping) {
      lesson = new Lesson();
      draw('[data-leap="0"]');
    } else if (button.id==='class-finish' && lesson.done && !jumping) {
      d.close();
      if (source==='story') document.getElementById('story-next').click();
      if (source==='title') beginPractice(0,true);
    }
  };
  d.onclose = () => {
    jumping?.cancel();
    jumping = null;
  };
  entry.onclick = () => show('title');
  document.getElementById('pause-help').onclick = () => show('pause','book');
  document.getElementById('result-help').onclick = () => show('result','book');
  return () => show('story');
}
