import { bindRecords, recordsPanel } from './records.js';
import { ITEMS, itemIcon } from './items.js';
import { RescuePresentation, rescueGameDelta } from './rescue-presentation.js';
import { patchMarkup } from './dom-patch.js';
import './style.css';
import { bindEndings } from './ending-album.js';
import { chapterAt, chapterClear } from './story.js';
import { bindLesson } from './lesson-view.js';
import { nextStepTip, retryTip } from './lesson.js';
import { bindStory } from './story-view.js';
import { Trip, progress, lastStop } from './journey.js';
import { bindJourney } from './journey-view.js';
import { Game, STAGES, PEOPLE, JUMP_MS, FALL_MS } from './game.js';
import { loadSave, storeSave, recordWin, highestPracticeStage, practiceTicket } from './save.js';
import { characterArt, names, artImage, preloadArt, recoveryArt, portrait, icon, sceneArtwork, artUrl } from './art.js';
import { actorX, worldEffects, actingPose } from './art-layout.js';
import { stageConfig, restartStage, heightReached, seededRandom } from './progression.js';
import { THEMES, themeForStage, themeName } from './scene.js';
import { api } from './online.js';
import { AudioBus } from './audio.js';
import { audioUrls, audioTracks } from './audio-assets.js';
import { rescueFrame } from './rescue-transition.js';
import { CAST, performancePose, jumpMotion, waitMotion, stumble, Reactions } from './performance.js';
import { CROSSING_VERSION, windAt } from './crossing.js';
import { ruleGuide, bridgeTile, notice, paintNotice } from './bridge-view.js';
import { castCard, showLine, flourish } from './cast-view.js';
let storage;
try { storage = window.localStorage; } catch { storage = null; }
const save = loadSave(storage), audio = new AudioBus(save.settings,{urls:audioUrls,tracks:audioTracks});
const rescuePresentation=new RescuePresentation();
let reactions;
const landed = new Map(), jumped = new Map(), cracked = new Map(), hesitated = new Map();
let activeTheme = themeForStage(0, save.theme), themeLoading = false, starting = false, artNotice = '';
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = save.settings.reducedMotion || motionPreference.matches;
let sessionFalls = 0, practiceFalls = 0;
let itemToast = null;
const practiceOnly = document.documentElement.hasAttribute('data-practice') || !['http:', 'https:'].includes(location.protocol);
let peak = 0, roundMoves = [], onlineRun = null, onlineNext = null;
let modeChosen = false;
let returnStage = 0, checkpointBusy = false, displayedPhase=null, warnedTimer=false, lastReaction=-Infinity;
let game = null, trip = null, stage = 0, selected = 'potato', userPaused = false, lastTime, resultHandled = false, saveFailed = false;
const $ = id => document.getElementById(id);
document.querySelector('#app').innerHTML = `
<main class="shell">
  <header><a class="wordmark" href="./" aria-label="먼저 가세요 홈">CARZERO <span>STUDIO</span></a><button id="settings-open" class="icon-button" aria-label="설정">${icon('settings')}</button></header>
  <section class="heading"><div class="eyebrow">A LITTLE COURAGE, PLEASE</div><h1>먼저 가세요<span>AFTER YOU</span></h1><p>소원은 간절합니다. 먼저 갈 생각은 없습니다.</p></section>
  <section class="game-card" aria-label="구름다리 게임">
    <div class="hud"><div><small id="chapter-label">CHAPTER 01 · 구름 정거장</small><strong id="stage-label">첫 번째 양보</strong></div><button id="pause" class="icon-button" aria-label="일시정지" disabled>${icon('pause')}</button><div class="timer"><strong id="timer">35</strong><small>남은 시간</small></div></div>
    <div class="scene" id="scene"><div id="scene-art">${sceneArtwork(activeTheme)}</div><div id="board"></div><div id="hint-map" class="hint-map" aria-label="안전 경로 미리보기"></div><div class="flight-sign">${artImage('props/no_flying_v001')}<span>비행 금지</span></div><div id="world-effects" aria-hidden="true"></div><div id="cast-line" role="status" hidden></div><div id="actors"><div id="actor-list"></div><div id="rescue-scene" hidden></div></div><button id="skip-rescue" hidden>연출 건너뛰기 ↗</button><div class="start-island">CLOUD STATION <span>출발</span></div></div>
    <div class="status-line" id="crossing-status"><i class="rule-icon"></i><span class="status-dot"></span><p id="message" role="status" aria-live="polite">두 발판 중 하나는 안전합니다.</p><b class="rule-timer" hidden aria-hidden="true"></b><span id="progress">0 / 8</span></div>
    <section class="item-tray" aria-label="아이템 보관함"><div class="item-slots" id="item-slots"></div><p id="item-status" role="status">6번째 발판에 먼저 도착하면 아이템을 받아요.</p></section><div class="controls"><button id="left" disabled>${icon('arrow_left')}왼쪽</button><button id="right" disabled>오른쪽${icon('arrow_right')}</button></div>
  </section>
  <footer><span>01 — 구름 위의 작은 양보</span><span>← → 키로도 이동</span></footer>
</main>
<div class="veil" id="lobby"><section class="panel lobby-panel" aria-labelledby="lobby-title"><div class="title-duel"><div class="title-brand">CARZERO　STUDIO
  <button id="title-audio" type="button" hidden>${icon('music')}음악 재생</button>
  <button id="title-settings" class="icon-button" aria-label="타이틀 설정">${icon('settings')}</button></div><div class="title-copy"><div class="title-eyebrow">ONE BRIDGE. TOO MUCH POLITENESS.</div><h2 id="lobby-title">먼저<span>가세요.</span></h2><p class="title-tagline">소원은 간절합니다.<br>먼저 갈 생각은 없습니다.</p><button type="button" id="achievements-open" class="title-stamp" aria-haspopup="dialog"></button></div>
<div class="title-stage" aria-hidden="true"></div><button id="practice-again" hidden></button><p id="safety" class="title-safety">떨어져도 괜찮아요. 구름이 받아줍니다.</p><div class="title-routes"><button id="learn-open" aria-haspopup="dialog"></button><button id="journey-open"></button><a class="title-prepare" href="#lobby-options">참가자 · 설정 ↓</a></div></div><div id="lobby-options"><div class="eyebrow">출발 준비</div><p class="climb-rule">추락하면 한 스테이지 아래에서 다시 출발!<br>새 챕터에서는 새 발판의 규칙을 확인하세요.</p><p>6번째 발판에 친구들보다 먼저 도착하면 아이템을 받아요.<br>최대 3개 · 다음 구간에도 보관 · 새 도전에서는 초기화</p><div class="online-entry"><label>닉네임 <input id="nickname" maxlength="16" placeholder="구름손님" value="구름손님" autocomplete="nickname"></label><label class="mode-toggle"><input type="checkbox" id="online-mode" disabled> 온라인 순위 도전</label><small id="connection-status" role="status">온라인 도전 준비 중…</small></div><div id="stages" class="stage-picker"></div><button id="journey-options">${icon('finish_flag')}구간 선택 · 4칸씩 힌트 연습</button><div id="characters" class="character-picker"></div><div id="cast-profile" aria-live="polite"></div></div><div class="title-actions"><button id="start" class="primary">제가 먼저 갈게요 ↗</button><div class="lobby-links"><button id="story-open" class="text-button">${icon('wish')}이야기</button><button id="leaderboard-open" class="text-button" aria-label="순위표 · 스코어보드 보기">${icon('record')}순위표</button><button id="endings-open" class="text-button"></button></div><p id="save-warning" class="save-warning"></p></div></section></div>
<div class="veil" id="result" hidden><section class="panel" aria-labelledby="result-title"><div id="result-art" class="result-art"></div><div class="eyebrow" id="result-eyebrow"></div><h2 id="result-title"></h2><p id="result-text"></p><div id="result-stars" hidden></div><div class="stamp" id="stamp"></div><button id="result-achievements" hidden></button><button id="result-ending" hidden></button><p id="retry-tip" hidden></p><button id="retry" class="primary">한 번 더 건너기 ↗</button><button id="guide-retry" hidden>4칸씩 힌트로 다시 도전</button><button id="next" class="secondary" hidden>다음 스테이지</button><button id="normal-next" hidden></button><div id="retry-tools" hidden><button id="result-help" aria-haspopup="dialog">${icon('info')} 건너는 법</button><label><input type="checkbox" id="quick-return"> 구조 연출 짧게</label></div><button id="replay-stage" class="text-button" hidden>이 스테이지 다시 도전</button><button id="unlock-show" aria-controls="unlock-panel" class="text-button" hidden>참가자 해금 보기</button><div id="unlock-panel" hidden></div><p id="online-result" role="status"></p><button id="network-retry" class="secondary" hidden>기록 전송 다시 시도</button><button id="result-leaderboard" class="text-button">${icon('record')}스코어보드 보기</button><br><button id="home" class="text-button">${icon('home')}정거장으로 돌아가기</button></section></div>
<div class="veil" id="paused" hidden><section class="panel"><div class="eyebrow">TAKE YOUR TIME</div>${artImage('staff/guide','pause-guide')}<h2>잠깐, 숨 고르기</h2><p>다리도 시간도 기다리고 있어요.</p><div id="pause-goals"></div><button id="resume" class="primary">${icon('play')}다시 건너기</button><button id="pause-help" aria-haspopup="dialog">${icon('info')} 발판 · 아이템 · 조작</button><button id="pause-home" class="text-button">${icon('home')}정거장으로 돌아가기</button></section></div>
<dialog id="journey" aria-labelledby="journey-title"></dialog>
<dialog id="learn" aria-labelledby="class-title"></dialog>
<dialog id="story" aria-labelledby="story-title"></dialog>
<dialog id="ending-album" aria-labelledby="album-title"></dialog>
<dialog id="leaderboard" aria-label="구름 위 스코어보드"><div class="dialog-head"><h2>구름 위 스코어보드</h2><button id="leaderboard-close" class="icon-button" aria-label="스코어보드 닫기">${icon('close')}</button></div>${recordsPanel}</dialog><dialog id="settings"><form method="dialog"><div class="dialog-head"><h2>구름 정거장 설정</h2><button class="icon-button" aria-label="설정 닫기">${icon('close')}</button></div><p>편안하게 건너갈 준비를 해요.</p><label><span class="label-title">${icon('music')}배경 음악</span> <input type="checkbox" id="music"></label><label><span class="label-title">${icon('sound')}효과음</span> <input type="checkbox" id="sound"></label><label><span class="label-title">${icon('vibration')}진동</span> <input type="checkbox" id="vibration"></label><label><span class="label-title">${icon('reduce_motion')}움직임 줄이기</span> <input type="checkbox" id="reducedMotion"></label><label><span class="label-title">${icon('retry')}구조 연출 짧게</span> <input type="checkbox" id="shortRescue"></label><label><span class="label-title">${icon('wish')}배경 테마</span><select id="theme-select" aria-label="배경 테마"><option value="auto">높이에 따라 바꾸기</option>${THEMES.map(t=>`<option value="${t.id}">${t.name}</option>`).join('')}</select></label><p id="theme-status" role="status"></p><p id="audio-status" role="status"></p><small>음량은 기기에서 조절해 주세요.<br>진동은 지원하는 기기에서만 작동합니다.<br>기기의 움직임 줄이기 설정도 함께 따릅니다.</small><p class="privacy-link"><a href="https://github.com/carzero/after-you/blob/handoff/v0.4/docs/PRIVACY.md" target="_blank" rel="noopener noreferrer">개인정보처리방침</a> · v${document.querySelector('meta[name="application-version"]').content}</p><button class="primary">설정 완료</button></form></dialog>`;
const favicon = document.createElement('link'); favicon.rel = 'icon'; favicon.type = 'image/webp'; favicon.href = artUrl('branding/app_icon'); document.head.append(favicon);
function persist() { saveFailed = !storeSave(storage, save); $('save-warning').textContent = saveFailed ? '진행 상황을 저장하지 못했어요. 이번 방문 중에는 계속 플레이할 수 있어요.' : ''; }
const endings = bindEndings({save, persist, audio, syncPause, busy: () => starting});
function beginPractice(target, guided) {
  if (starting) return;
  modeChosen = true;
  $('online-mode').checked = false;
  stage = target;
  pickers();
  showMode();
  start(false,guided);
}
const offerLesson = bindLesson({save, persist, audio, selected:() => selected, reduced:() => reducedMotion, beginPractice, busy:() => starting});
const story = bindStory({save, persist, audio, syncPause, busy:() => starting, offerLesson});
const journey = bindJourney({save, audio, syncPause, busy:() => starting, startPractice:beginPractice});
$('practice-again').onclick = () => {
  if (starting || !save.practice) return;
  const ticket = save.practice;
  selected = ticket.character;
  beginPractice(ticket.stage, ticket.guided);
};
function pickers() {
  const ticket = save.practice;
  $('practice-again').hidden = !ticket;
  $('safety').hidden = Boolean(ticket);
  if (ticket) {
    $('practice-again').innerHTML = `${icon('retry')} ${ticket.stage+1}구간 ${ticket.guided ? '힌트' : '일반'} 연습 · ${names[ticket.character]}`;
    $('practice-again').title = '최근 연습 설정으로 새 길에서 출발해요. 아이템은 초기화돼요.';
  }
  $('stages').innerHTML = STAGES.map((s, i) => `<button data-stage="${i}" class="${stage === i ? 'selected' : ''}" ${i > save.unlockedStage ? 'disabled' : ''}>${i > save.unlockedStage ? icon('lock')+'잠김' : `0${i + 1}`}<small>${s.rows}걸음</small></button>`).join('');
  const highest = highestPracticeStage(save);
  if (stage >= STAGES.length && stage !== highest && stage <= lastStop(save)) {
    const chosen = document.createElement('button');
    chosen.className = 'practice-highest selected';
    chosen.dataset.stage = stage;
    chosen.textContent = (stage+1) + '구간 선택됨';
    $('stages').append(chosen);
  }
  if (highest >= STAGES.length) {
    const extra = document.createElement('button');
    extra.className = 'practice-highest';
    extra.dataset.stage = highest;
    extra.classList.toggle('selected', stage === highest);
    extra.textContent = (highest + 1) + '구간부터 연습';
    $('stages').append(extra);
  }
  $('characters').innerHTML = PEOPLE.map(id => `<button data-character="${id}" data-cast="${id}" aria-label="${names[id]}${id !== 'potato' && !save.chapterComplete ? ' · 3구간 완료 후 해금' : ''}" aria-pressed="${selected === id}" ${id !== 'potato' && !save.chapterComplete ? 'disabled' : ''}>${portrait(id)}${id !== 'potato' && !save.chapterComplete ? `<span class="character-lock">${icon('lock')}</span>` : ''}<span>${names[id]}</span></button>`).join('');
  $('cast-profile').innerHTML = castCard(selected);
}
pickers();
$('stages').onclick = e => { const b = e.target.closest('[data-stage]'); if (b && !b.disabled) { modeChosen = true; stage = +b.dataset.stage; pickers(); } };
$('characters').onclick = e => { const b = e.target.closest('[data-character]'); if (b && !b.disabled && !starting) {
    selected = b.dataset.character;
    pickers();
    // The sticky play button can otherwise cover the bottom of the profile.
    const lobby = $('lobby').firstElementChild;
    lobby.scrollTo({top:lobby.scrollHeight,behavior:reducedMotion?'instant':'auto'});
    $('characters').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    const actor = selected, epoch = audio.epoch;
    audio.unlock().then(() => {
      if (!starting && actor === selected && epoch === audio.epoch && !shouldPause() && !game) audio.event('reaction_'+actor);
    });
  } };
function shouldPause() {
  return userPaused || document.hidden || $('settings').open || $('leaderboard').open || $('ending-album').open || $('story').open || $('journey').open || themeLoading;
}
function wantsTitleMusic() {
  return !game && !starting && !$('lobby').hidden && !shouldPause() && save.settings.music;
}
// Loading and browser permission can finish in either order, even after the game starts.
function updateTitleMusic() {
  const wanted = wantsTitleMusic();
  if (wanted && audio.context?.state === 'running') audio.music(0, 'title');
  $('title-audio').hidden = !wanted || (audio.context?.state === 'running' &&
    (audio.loading.has('bgm_title') || audio.bgm?.id === 'bgm_title'));
}
async function syncTitleMusic() {
  if (!wantsTitleMusic()) { $('title-audio').hidden = true; return; }
  const context = audio.activate();
  let error = '';
  if (context) {
    context.onstatechange = updateTitleMusic;
    const track = audio.load('bgm_title');
    updateTitleMusic();
    try { await track; }
    catch { error = '타이틀 음악을 불러오지 못했어요. 음악 재생을 눌러 다시 시도해 주세요.'; }
  }
  if (!game && !starting) $('audio-status').textContent = error || audio.notice;
  updateTitleMusic();
}
// Mouse activation occurs on press, touch activation often only on release.
function enableAudio(event) {
  if (event.repeat || !(save.settings.sound || save.settings.music)) return;
  if (audio.context?.state !== 'running' || (save.settings.sound && !audio.ready)) audio.unlock();
}
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) {
  document.addEventListener(type, enableAudio, {capture:true, passive:true});
}
$('title-audio').onclick = syncTitleMusic;
window.addEventListener('pageshow', event => { if (event.persisted) syncTitleMusic(); });
syncTitleMusic();
preloadArt(activeTheme).catch(() => {});
function syncPause() {
  const paused = shouldPause();
  game?.setPaused(paused);
  if (paused) { audio.stop(); $('skip-rescue').hidden = true; }
  if (game) render();
  else syncTitleMusic();
  if ($('ending-album').open) endings.syncMusic();
  if ($('story').open) story.syncMusic();
}
async function start(continuing = false, guided = false) {
  if (starting) return;
  // Snapshot the choice before audio and connection checks resolve.
  const newOnlineRun = !continuing && !practiceOnly && !$('lobby').hidden && $('online-mode').checked;
  modeChosen = true;
  starting = true; $('start').disabled = $('retry').disabled = $('next').disabled = true;
  audio.stop();
  try {
    // No route, hint clock or new ranking run exists while the first story is open.
    const sounds = audio.unlock();
    if (!continuing || game.result === 'success') {
      const target = newOnlineRun ? 0 : continuing && onlineRun ? onlineNext.stage : stage;
      await story.enter(target);
    }
    await sounds;
    $('audio-status').textContent=audio.notice;
    if (!continuing) {
      onlineRun = null; onlineNext = null; peak = 0; practiceFalls = 0;
      if (newOnlineRun) { onlineNext = await api('runs', {name: $('nickname').value.trim() || '구름손님', character:selected, crossing:CROSSING_VERSION}); onlineRun = onlineNext.runId; }
    }
    if (onlineRun) stage = onlineNext.stage;
    const nextTheme = themeForStage(stage, save.theme);
    await preloadArt(nextTheme); await audio.prepare(nextTheme); activeTheme = nextTheme; artNotice = '';
    const random = onlineRun ? seededRandom(onlineNext.seed) : Math.random;
    roundMoves = []; checkpointBusy = false;
    rescuePresentation.reset(); landed.clear(); jumped.clear(); cracked.clear(); hesitated.clear(); reactions = new Reactions();
    game = new Game({stage, character:selected, random, legacyNpcs:Boolean(onlineRun && !onlineNext.character),
      crossing:!onlineRun || onlineNext.crossing === CROSSING_VERSION, items:onlineRun?onlineNext.items:continuing?game?.itemState():undefined}); itemToast=null;
    trip = new Trip(game, guided && !onlineRun);
    if (!onlineRun) {
      save.practice = practiceTicket(save,{stage,character:selected,guided:trip.guided});
      persist();
    }
    $('pause-goals').textContent = trip.summary;
    $('pause-goals').insertAdjacentHTML('beforeend', ruleGuide(game.bridge));
    displayedPhase=null;warnedTimer=false;lastReaction=-Infinity; resultHandled = false; userPaused = false; lastTime = undefined;
    for (const id of ['lobby','result','paused']) $(id).hidden = true;
    $('online-result').textContent = '';
    $('result-text').textContent = '';
    $('stage-label').textContent = `${String(stage+1).padStart(2,'0')} · ${trip.stop?.title ?? game.config.title}`;
    $('pause').disabled = false; audio.event('envelope_open'); audio.event('hint_show'); syncPause(); render();
  } catch (e) {
    const message = '출발을 준비하지 못했어요. 잠시 후 다시 눌러 주세요.';
    $('save-warning').textContent = message; $('online-result').textContent = message;
  } finally {
    starting = false; $('start').disabled = $('retry').disabled = $('next').disabled = false;
    if (!game) syncTitleMusic();
  }
}
$('start').onclick = () => start();
function continueClimb(guided) {
  if (starting || $('result').hidden || checkpointBusy) return;
  stage = returnStage;
  start(true,guided);
}
$('retry').onclick = $('next').onclick = () => continueClimb(trip.guided);
$('guide-retry').onclick = () => {
  if (!onlineRun && !$('guide-retry').hidden) continueClimb(true);
};
$('normal-next').onclick = () => {
  if (!onlineRun && !$('normal-next').hidden) continueClimb(false);
};
function home() {
  if (stage > lastStop(save) && stage !== highestPracticeStage(save)) stage = 0;
  rescuePresentation.reset(); audio.stop();
  game = null; trip = null; userPaused = false; onlineRun = null; onlineNext = null;
  $('skip-rescue').hidden = true; $('result').hidden = $('paused').hidden = true;
  $('lobby').hidden = false; $('pause').disabled = true; $('left').disabled = $('right').disabled = true;
  pickers(); $('start').focus(); syncTitleMusic();
}
$('replay-stage').onclick=()=>start(false,trip.guided);
$('unlock-show').onclick = () => {
  const panel = $('unlock-panel');
  panel.hidden = !panel.hidden;
  $('unlock-show').setAttribute('aria-expanded', String(!panel.hidden));
  if (panel.hidden) return;
  panel.innerHTML = PEOPLE.map(id => `<div>${portrait(id)}<span>${names[id]}</span>${icon('unlock')}</div>`).join('');
  panel.scrollIntoView({block:'nearest'});
  audio.event('unlock');
};
$('home').onclick = $('pause-home').onclick = home;
$('pause').onclick = () => { if (game && (!game.result||rescuePresentation.holding)) { userPaused = true; $('paused').hidden = false; syncPause(); } };
$('resume').onclick = () => { userPaused = false; $('paused').hidden = true; lastTime = undefined; audio.unlock(); syncPause(); };
$('item-slots').onclick=e=>{const button=e.target.closest('[data-item-slot]');if(button&&game?.useItem(+button.dataset.itemSlot)){roundMoves.push({at:game.clock,type:'item',index:+button.dataset.itemSlot});render();}};
function move(side) { if (game?.move(side)) { trip.onMove(game); artNotice = ''; roundMoves.push({at:game.clock,side}); render(); } }
$('left').onclick = () => move(0); $('right').onclick = () => move(1);
$('skip-rescue').onclick = () => { if(sessionFalls>=2&&!game?.paused&&(rescuePresentation.skip()||game?.skipRescue()))render(); };
document.addEventListener('keydown', e => {
  if (!game || starting || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented ||
      document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const key = e.key.toLowerCase();
  if (!$('result').hidden) {
    if (key === 'r' && !$('retry').hidden) $('retry').click();
    return;
  }
  if (key === 'escape' || key === 'p') {
    e.preventDefault();
    $(userPaused ? 'resume' : 'pause').click();
  } else if (!game.paused) {
    if (key === 'arrowleft' || key === 'arrowright') {
      e.preventDefault();
      move(key === 'arrowleft' ? 0 : 1);
    } else if (/^[123]$/.test(key)) {
      document.querySelector(`[data-item-slot="${Number(key)-1}"]`)?.click();
    }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && (!game.result||rescuePresentation.holding)) { userPaused = true; $('paused').hidden = false; }
  lastTime = undefined; syncPause();
});
$('settings-open').onclick = () => { $('settings').showModal(); syncPause(); };
$('settings').onclose = () => { lastTime = undefined; syncPause(); };
for (const key of Object.keys(save.settings)) {
  $(key).checked = save.settings[key];
  $(key).onchange = () => {
    save.settings[key] = $(key).checked; audio.stop(); persist(); applySettings();
    if (key==='music'||key==='sound') {
      if ($(key).checked) audio.unlock();
      audio.event($(key).checked?'ui_toggle_on':'ui_toggle_off');
    }
  };
}
$('quick-return').onchange = () => {
  $('shortRescue').checked = $('quick-return').checked;
  $('shortRescue').onchange();
  $('retry').focus({preventScroll:true});
};
function applySettings() {
  $('quick-return').checked = save.settings.shortRescue;
  reducedMotion = save.settings.reducedMotion || motionPreference.matches;
  document.body.classList.toggle('reduced-motion', reducedMotion);
  if (game) render();
}
motionPreference.addEventListener('change', applySettings);
applySettings();
function result() {
  if (resultHandled) return; resultHandled = true; audio.event('finish',{outcome:game.result});
  const success = game.result === 'success';
  const newlyUnlocked=success&&stage===2&&!save.chapterComplete;
  const milestone = success && chapterClear(stage);
  const previous = trip.stop ? progress(save,game.stage) : [];
  if (success) recordWin(save,game.stage,game.activeTime,game.player.id,trip);
  peak = Math.max(peak, heightReached(game)); save.bestHeight = Math.max(save.bestHeight, peak);
  returnStage = restartStage(stage, game.result);
  if (!onlineRun) save.practice = practiceTicket(save,{stage:returnStage, character:selected, guided:trip.guided});
  persist();
  endings.result(success ? game.player.id : null);
  journey.result(trip,success,previous);
  $('retry-tip').hidden = $('retry-tools').hidden = success;
  $('retry-tip').textContent = retryTip(game);
  $('normal-next').hidden = !trip.guided || !chapterAt(returnStage);
  $('normal-next').textContent = `${returnStage + 1}구간은 일반 연습으로`;
  $('result-art').innerHTML = success ? characterArt(selected, 'finished') : game.result === 'fall' ? recoveryArt(selected, true) : characterArt(selected, 'idle');
  const profile = CAST[game.player.id];
  $('result-eyebrow').dataset.cast = game.player.id;
  $('result-eyebrow').textContent = success ? (milestone ? 'CHAPTER COMPLETE' : profile.win) :
    game.result === 'fall' ? profile.parcel : '소원 접수처 · 영업 종료';
  $('result-title').textContent = success ? (newlyUnlocked ? '참가자 전원 해금!' : milestone?.title ?? '무사히 도착했어요') : (game.result === 'timeout' ? '접수 시간이 끝났어요.' : '구름 회수 완료');
  practiceFalls = !onlineRun && game.result==='fall' ? practiceFalls+1 : 0;
  $('guide-retry').hidden = practiceFalls<2 || trip.guided || !chapterAt(returnStage);
  const hintSeconds = Number((stageConfig(returnStage,!onlineRun || onlineNext.crossing===CROSSING_VERSION).hint / 1000).toFixed(2));
  $('result-text').textContent = success
    ? `최고 ${peak}층 · ${(game.activeTime / 1000).toFixed(2)}초\n${returnStage + 1}구간으로 올라갑니다. 다음 힌트 ${hintSeconds}초!`
    : game.result === 'fall'
      ? `${game.expiredStar?'별 발판이 사라졌어요. 시간이 다 되기 전에 뛰어 보세요!':'푹신한 구름이 받아줬어요!'}\n${stage + 1}구간 → ${returnStage + 1}구간에서 다시 출발해요.\n최고 ${peak}층 기록은 남아 있어요.`
      : `시간이 끝났어요. ${returnStage + 1}구간에서 다시 출발해요.\n최고 ${peak}층 기록은 남아 있어요.`;
  if (trip.guided && success && chapterAt(returnStage)) {
    $('result-text').textContent = `최고 ${peak}층 · 힌트 연습 완료\n${returnStage + 1}구간도 네 칸씩 보여 드려요.`;
  }
  if (milestone) $('result-text').textContent += '\n' + milestone.text;
  if(newlyUnlocked) $('result-text').textContent+='\n네 참가자를 선택할 수 있어요. 도전은 계속됩니다!';
  $('unlock-show').hidden=!newlyUnlocked; $('unlock-show').setAttribute('aria-expanded','false'); $('unlock-panel').hidden=true;
  $('replay-stage').hidden=!success||!!onlineRun;
  if (saveFailed) $('result-text').textContent += '\n기록을 저장하지 못했어요. 이번 방문 중에는 기록이 유지돼요.';
  $('stamp').innerHTML = `${artImage('ui/stamp','stamp-art')}<span>${success ? `${peak}층 도달!` : '무사히 반송 완료'}</span>`;
  $('next').hidden = !success; $('retry').hidden = success;
  $('retry').innerHTML = `${icon('retry')}${returnStage + 1}구간에서 다시 출발`;
  $('next').innerHTML = `${icon('arrow_right')}${returnStage + 1}구간으로 계속 올라가기`;
  $('online-result').textContent = onlineRun ? '온라인 기록 확인 중…' : `연습 기록 · 이 브라우저 최고 ${save.bestHeight}층`;
  $('network-retry').hidden = true;
  $('result').hidden = false; $('pause').disabled = true; (success ? $('next') : $('retry')).focus({preventScroll:true});
  $('result').firstElementChild.scrollTop = 0;
  if (onlineRun) settleOnline();
}
async function settleOnline() {
  if (checkpointBusy || !onlineRun || !game?.result) return;
  checkpointBusy = true; $('retry').disabled = $('next').disabled = true; $('network-retry').hidden = true;
  const current = game, id = onlineRun;
  try {
    const reply = await api(`runs/${id}/checkpoint`, {token: onlineNext.token, moves: roundMoves, end: current.clock, skipped: current.player.state === 'rescued'});
    if (game !== current || onlineRun !== id) return;
    onlineNext = reply; returnStage = reply.stage; peak = reply.peak;
    $('online-result').textContent = `온라인 스코어보드에 최고 ${reply.peak}층 기록 확인!`;
    $('retry').disabled = $('next').disabled = false;
  } catch (e) {
    if (game !== current || onlineRun !== id) return;
    $('online-result').textContent = '기록을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
    $('network-retry').hidden = false;
  } finally { if (game === current) checkpointBusy = false; }
}
$('network-retry').onclick = settleOnline;
const showRecords = bindRecords($('leaderboard'), save, practiceOnly);
function openRankings() {
  showRecords(game ? Boolean(onlineRun) : $('online-mode').checked);
  syncPause();
}
document.addEventListener('click',e=>{if(game?.result||game?.paused||$('ending-album').open||$('story').open||$('journey').open||e.target.closest('#story,#journey,#characters,#learn'))return;if(e.target.closest('button')&&!e.target.closest('#left,#right,#start,#retry,#next'))audio.event('ui_click');});
$('leaderboard-open').onclick = $('result-leaderboard').onclick = openRankings;
$('leaderboard-close').onclick = () => $('leaderboard').close();
$('leaderboard').onclose = () => { lastTime = undefined; syncPause(); };
function showMode() {
  const online = $('online-mode').checked;
  $('nickname').disabled = !online;
  $('stages').hidden = online;
  $('connection-status').textContent = practiceOnly ? '다운로드 연습판 · 온라인 순위에는 등록되지 않아요.' : online ? '온라인 도전 · 1층부터 출발해요' : '연습 모드 · 기록은 이 기기에만 저장돼요.';
}
$('online-mode').onchange = () => { modeChosen = true; showMode(); };
if (practiceOnly) {
  $('nickname').closest('label').hidden = true;
  $('online-mode').closest('label').hidden = true;
  showMode();
} else {
  api('health').then(data => {
    const ready = data.version === 1;
    $('online-mode').disabled = !ready;
    $('online-mode').checked = ready && !modeChosen;
    showMode();
  }).catch(() => { showMode(); $('connection-status').textContent = '연습 모드 · 지금은 온라인 도전을 이용할 수 없어요.'; });
}
$('theme-select').value = save.theme;
$('theme-select').onchange = async () => {
  const preference = $('theme-select').value, previous = save.theme;
  themeLoading = true; $('theme-select').disabled = true; syncPause();
  $('theme-status').textContent = '새 배경을 준비하고 있어요…';
  try {
    const theme = themeForStage(game?.stage ?? stage, preference);
    await preloadArt(theme); await audio.prepare(theme); activeTheme = theme; save.theme = preference; persist(); artNotice = '';
    $('theme-status').textContent = `${themeName(theme)} 배경을 선택했어요.`;
    updateScene();
  } catch {
    $('theme-select').value = previous;
    artNotice = '배경을 불러오지 못해 이전 배경을 유지해요.';
    $('theme-status').textContent = artNotice;
  } finally {
    themeLoading = false; $('theme-select').disabled = false; lastTime = undefined; syncPause();
  }
};
function updateScene() {
  if ($('scene').dataset.theme !== activeTheme) {
    $('scene-art').innerHTML = sceneArtwork(activeTheme); $('scene').dataset.theme = activeTheme;
    document.querySelector('.landmark-label').textContent = themeName(activeTheme);
    document.querySelector('footer span').textContent = '배경 · ' + themeName(activeTheme);
  }
}
updateScene();
function render() {
  if (!game) return;
  const g = game, player = g.player;
  updateScene();
  const events = g.drainEvents();
  const voice = reactions.observe(g,events);
  const speech = reactions.lineAt(g);
  showLine($('cast-line'),speech);
  trip.observe(g,events);
  const hint = trip.hint(g);
  if(rescuePresentation.observe(events)){audio.stop();audio.event('cloud_catch');}
  const holdingRescue=rescuePresentation.holding;
  for(const e of events){
    if(e.type==='item_awarded')itemToast={text:`6번째 발판 선두 도착! ${ITEMS[e.kind].name} 획득`,until:g.clock+2400};
    if(e.type==='item_full')itemToast={text:'보관함이 가득 찼어요. 아이템은 최대 3개예요.',until:g.clock+2400};
  }
  const itemDisabled=g.paused||g.phase!=='playing'||player.state!=='idle'||!!g.itemEffect;
  patchMarkup($('item-slots'),Array.from({length:3},(_,index)=>{
    const kind=g.inventory[index],item=ITEMS[kind];
    return `<button data-item-slot="${index}" ${!kind||itemDisabled?'disabled':''} aria-label="${item?`${item.name} 사용 · ${item.description}`:'빈 아이템 칸'}">${item?itemIcon(kind):'<span class="empty-item">＋</span>'}<span>${item?.name??'빈 칸'}</span></button>`;
  }).join(''));
  $('item-status').textContent=g.phase === 'hint' && trip.stop ? trip.summary : g.itemEffect?`${ITEMS[g.itemEffect.kind].name} 사용 중 · 제한 시간은 계속 흘러요.`:itemToast&&g.clock<itemToast.until?itemToast.text:g.inventory.length?'아이템을 눌러 사용해요 · 다음 구간에도 가져가요.':'6번째 발판에 먼저 도착하면 아이템을 받아요.';
  if(displayedPhase==='hint'&&g.phase==='playing')audio.event('hint_end');
  displayedPhase=g.phase;
  if(g.phase==='playing'&&!g.paused&&player.state==='idle'&&g.clock-lastReaction>=8000&&![...audio.nodes].some(n=>!n.music)){lastReaction=g.clock;audio.event('reaction_'+selected);}
  if(g.phase==='playing'&&g.remaining<=10000&&!warnedTimer){warnedTimer=true;audio.event('timer_warning');}
  for (const event of events) {
    if (event.type === 'land_safe') landed.set(event.actor, event.time);
    if (event.type === 'jump') jumped.set(event.actor, event.time);
    if (event.type === 'hesitate') hesitated.set(event.actor, event.time);
    if (event.type === 'tile_crack') {
      const key = event.row*2+event.side; if (!cracked.has(key)) cracked.set(key,event.time);
      if (event.player) sessionFalls += 1;
    }
  }
  $('skip-rescue').hidden = sessionFalls < 2 || (g.phase !== 'rescuing'&&!holdingRescue) || g.paused;
  const height = $('scene').clientHeight, bottom = 78;
  const spacing = Math.min(76, Math.max(28, (height - bottom - 40) / 4));
  const camera = Math.max(-1, player.row - (player.state === 'fall'||holdingRescue ? 1 : 0));
  // Keep the trailing row above the dialogue even on long landscape boards.
  const tileY = row => bottom + (row - camera) * (row < camera ? Math.min(42, spacing) : spacing);
  const startPlatform = document.querySelector('.scene-start'), finishPlatform = document.querySelector('.scene-finish');
  startPlatform.style.bottom = `${tileY(-1)-25}px`;
  startPlatform.hidden = camera > 2; document.querySelector('.start-island').hidden = camera > 2 || !!speech;
  finishPlatform.style.bottom = `${tileY(g.config.rows)}px`; finishPlatform.hidden = tileY(g.config.rows) > height-40;
  const signal = g.signal();
  let drift = reducedMotion ? 0 : signal?.drift ?? 0;
  if (!reducedMotion && g.target==='wind' && player.state==='jump') {
    const remaining = (player.until-g.clock)/JUMP_MS;
    drift = windAt(g.bridge,player.until-JUMP_MS-g.stoodAt).drift * remaining**2;
  }
  const offsetAt = row => drift * Math.max(0,1-Math.abs(row-player.row-1));
  let tiles = '';
  for (let row = Math.max(0, camera); row < Math.min(g.config.rows, camera + 5); row++) {
    const layer = {signal,hint,theme:activeTheme,cracked,y:tileY(row),height:Math.min(35, spacing*.62),drift};
    for (const side of [0,1]) tiles += bridgeTile(g,row,side,layer);
  }
  patchMarkup($('board'),tiles);
  $('hint-map').hidden = !hint;
  $('hint-map').classList.toggle('two-lines', !!hint && hint.length > 10 && hint.filter(side => side !== null).length > 10);
  const preview = g.phase==='hint' && g.bridge.count ? `<aside class="preview-rule">${ruleGuide(g.bridge)}</aside>` : '';
  patchMarkup($('hint-map'), hint ? `<small>${g.itemEffect?ITEMS[g.itemEffect.kind].name+' · 안전한 길':trip.previewLabel}</small><div>${hint.map((side, row) => side===null?'':`<span ${g.bridge.marks[row]?`data-rule="${g.bridge.marks[row]}"`:''}><b>${row + 1}</b>${side === 0 ? '↖' : '↗'}</span>`).join('')}</div>${preview}` : '');
  let signature = '';
  if (!reducedMotion && player.row >= 0 && (player.state === 'fall' || player.state === 'idle')) {
    const crackedTile = player.state === 'fall';
    const age = crackedTile ? FALL_MS - (player.until-g.clock) : g.clock-landed.get(player.id);
    signature = flourish(player.id,crackedTile?'crack':'land',age,actorX(player,0,g.observed),tileY(player.row)+11);
  }
  patchMarkup($('world-effects'), g.actors.flatMap((actor, i) => {
    if (actor.state === 'rescued') return [];
    const x = actorX(actor, i, g.observed);
    return worldEffects(g.clock, jumped.get(actor.id), landed.get(actor.id), reducedMotion).map(effect => `<div class="world-effect ${effect.kind}" style="left:calc(${x}% + ${offsetAt(actor.row)}px);bottom:${tileY(actor.row)+5}px;opacity:${effect.opacity}">${artImage(`vfx/${effect.kind}_v01`)}</div>`);
  }).join('') + signature);
  patchMarkup($('actor-list'), g.actors.map((actor, i) => {
    if (actor.state === 'rescued' || actor.state === 'finished' && !actor.player) return '';
    let row = actor.row, jumpHeight = 0, angle = 0, opacity = 1;
    if (actor.state === 'jump') {
      const t = 1 - (actor.until - g.clock) / JUMP_MS;
      const motion = jumpMotion(actor.id,t,reducedMotion);
      row += t; jumpHeight = motion.lift; angle = motion.tilt;
    }
    if (actor.state === 'idle' && actor.waits) {
      const motion = waitMotion(actor.intent, g.clock-hesitated.get(actor.id), reducedMotion);
      jumpHeight = motion.lift;
      angle = motion.tilt;
    }
    let y = tileY(row) + 10 + jumpHeight;
    if (actor.state === 'fall') {
      const t = FALL_MS - (actor.until - g.clock);
      if (t >= 1050) { if (actor.player) return ''; y = 30; }
      else {
        const motion = stumble(actor.id,t,reducedMotion);
        y += motion.lift; angle = motion.tilt;
      }
    }
    const rescue=actor.state==='fall'?rescueFrame(FALL_MS-(actor.until-g.clock),reducedMotion):null;
    const x = actorX(actor, i, g.observed, row - actor.row);
    const pose = g.phase === 'hint' ? 'idle' : performancePose(actor,actingPose(actor,g.clock,landed.get(actor.id),g.observed));
    const idle = actor.state === 'idle' && ['hint','playing'].includes(g.phase);
    const caption = actor.row < 0 && idle && !actor.player && !speech ? `<small>${CAST[actor.id].start}</small>` : '';
    const alarm = pose === 'hover';
    const tell = !actor.player && idle && actor.waits ? ({watch:'…',bluff:'!',bow:'…',stretch:'!',inspect:'?'})[actor.intent] : '';
    const signal = alarm || tell ? `<b class="tell ${alarm?'alarm':''}" aria-hidden="true">${alarm?'?!':tell}</b>` : '';
    return `<div class="actor ${actor.player ? 'player' : 'npc'} ${actor.state}" data-actor="${actor.id}" data-cast="${actor.id}" data-intent="${actor.intent || ''}" style="left:calc(${x}% + ${offsetAt(row)}px);bottom:${y}px;opacity:1;transform:translateX(-50%) rotate(${angle}deg);z-index:${actor.player ? 54 : 50 - Math.round(row * 2)}"><div class="actor-visual" style="opacity:${opacity};visibility:${rescue&&!rescue.actorVisible?'hidden':'visible'}">${actor.player ? '<span class="you">나</span>' : ''}${characterArt(actor.id,pose,idle?{clock:g.clock,index:i,reducedMotion}:undefined)}${caption}${signal}</div>${rescue&&rescue.cloudOpacity>0?`<div class="actor-cloud" style="opacity:${rescue.cloudOpacity};transform:translateY(${rescue.cloudY}px)">${artImage('integration/rescue/cloud')}</div>`:''}</div>`;
  }).join(''));
  const recoveryActive = holdingRescue || (player.state === 'fall' && FALL_MS - (player.until - g.clock) >= 1050 && !g.result);
  $('rescue-scene').hidden = !recoveryActive;
  if (recoveryActive) {
    const transition=rescueFrame(holdingRescue?FALL_MS:FALL_MS-(player.until-g.clock),reducedMotion);
    $('rescue-scene').style.zIndex='55';
    $('rescue-scene').dataset.cast=player.id;
    const rescued=recoveryArt(player.id,false,reducedMotion).replace('class="recovery-person"',`class="recovery-person" style="visibility:${transition.actorVisible?'visible':'hidden'}"`);
    patchMarkup($('rescue-scene'),rescued+`<div class="rescue-cover" style="opacity:${transition.cloudOpacity};transform:translateY(${transition.cloudY}px)">${artImage('integration/rescue/cloud')}</div>${transition.actorVisible?`<div class="rescue-caption">${CAST[player.id].catch}</div>`:''}`);

  }
  $('timer').textContent = String(Math.ceil(g.remaining / 1000)).padStart(2, '0');
  $('timer').classList.toggle('urgent', g.remaining < 10000);
  peak = Math.max(peak, heightReached(g));
  const chapter = chapterAt(g.stage);
  $('chapter-label').textContent = (trip.guided ? '힌트 연습 · ' : '') + `${chapter ? chapter.title : '무한 도전'} · 최고 ${peak}층`;
  $('progress').textContent = `${Math.max(0, Math.min(g.config.rows, player.row + 1))} / ${g.config.rows}`;
  const message = artNotice || (g.paused ? '잠시 쉬어가는 중이에요.' : holdingRescue ? '구름이 받아줬어요! 잠깐 숨을 고르는 중이에요.' : g.phase === 'hint' ? `반짝이는 길을 기억하세요 · ${Math.max(1, Math.ceil((g.config.hint - g.clock) / 1000))}` : g.phase === 'rescuing' ? (player.until - g.clock > 800 ? '엇, 발판이 갈라졌어요!' : '구름 회수반 출동!') : g.phase === 'result' ? '오늘도 양보해 주셔서 감사합니다.' : player.state === 'jump' ? '한 걸음, 조심조심.' : nextStepTip(g) || '왼쪽일까요, 오른쪽일까요?');
  paintNotice($('crossing-status'),g.paused || artNotice ? null : notice(g,signal),message);
  $('left').disabled = $('right').disabled = g.paused || g.phase !== 'playing' || player.state !== 'idle' || !!g.itemEffect;
  if (g.phase === 'result' && !resultHandled && !holdingRescue) audio.stop();
  for (const event of events) {
    if (event.type !== 'finish' && !(g.result && event.type==='rescue')) audio.event(event.type,{player:event.player});
    if (event.type === 'tile_crack' && event.player && save.settings.vibration) navigator.vibrate?.(60);
  }
  if (voice && !g.paused && !g.result) {
    audio.event('reaction_'+voice);
    lastReaction = g.clock;
  }
  if (g.phase === 'result'&&!holdingRescue) result();
}
function frame(time) {
  if (game) {
    if (lastTime !== undefined) {const delta=time-lastTime;rescuePresentation.advance(delta,game.paused);game.advance(rescueGameDelta(game,delta));}
    if (save.settings.shortRescue && !game.paused && game.phase === 'rescuing' &&
        game.clock >= game.player.until - FALL_MS + 600) game.skipRescue();
    lastTime = time;
    if (!game.paused && ['hint','playing'].includes(game.phase)) audio.music(game.activeTime,activeTheme);
    render();
  } else lastTime = undefined;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

$('title-settings').onclick=()=>$('settings-open').click();
