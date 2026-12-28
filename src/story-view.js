import { artImage, characterArt, icon, names } from './art.js';
import { OPENING, SCENES, entrance, canReplay } from './story.js';
import './story.css';

const two = value => String(value).padStart(2,'0');
const range = scene => `${scene.start + 1}–${scene.end + 1}구간`;
const tag = scene => scene === OPENING ? '프롤로그' : `제${scene.number}장　·　${range(scene)}`;
const illustrations = {
  opening: () => `<div class="gold-mail">${artImage('ui/invitation')}<b>소원 초대장</b></div>
    <div class="story-company">${Object.keys(names).map(id => characterArt(id,'idle')).join('')}</div>`,
  ch01: () => artImage('props/no_flying_v001','story-sign'),
  ch02: () => artImage('ui/invitation','story-flight'),
  ch03: () => '<b class="story-works">안전 제일</b>',
  ch04: () => '<b class="story-ticket">대기 번호<strong>001</strong></b>',
  ch05: () => '<b class="story-stamp">소원<br>접수처</b>'
};
function stageArt(scene) {
  const opening = scene === OPENING;
  return `<div class="story-art" aria-hidden="true">
    ${opening ? '' : artImage('chapters/'+scene.id+'/entry', 'story-location')}
    <div class="story-glints"><i>✦</i><i>✧</i><i>✦</i><i>✧</i></div>
    ${illustrations[scene.id]()}<div class="story-actor"></div>
  </div>`;
}
function row(scene, save) {
  const unlocked = canReplay(save,scene);
  const badge = scene === OPENING ? icon('invitation') : two(scene.number);
  const state = !unlocked ? '잠김' : save.seenStories.includes(scene.id) ? '다시 보기' : '읽기';
  return `<button class="story-stop" data-story-id="${scene.id}" ${unlocked ? '' : 'disabled'}>
    <span class="story-number">${badge}</span>
    <span class="story-place"><b>${scene.title}</b><span>${scene === OPENING ? '프롤로그' : range(scene)}</span></span>
    <span class="story-status">${state}${icon(unlocked ? 'arrow_right' : 'lock')}</span></button>`;
}

export function bindStory({save, persist, audio, syncPause, busy, offerLesson}) {
  const dialog = document.getElementById('story');
  const open = document.getElementById('story-open');
  let queue = [], index = 0, finish = null;
  const get = id => dialog.querySelector('#'+id);

  // Leaving a chapter while its track decodes must never restart it over the game.
  async function syncMusic() {
    if (!dialog.open || document.hidden || !save.settings.music || !audio.activate()) return;
    const theme = queue[0]?.number ? queue[0].id : 'title';
    const epoch = audio.epoch;
    try {
      await audio.load('bgm_'+theme);
      if (epoch === audio.epoch && dialog.open && !document.hidden) audio.music(0, theme);
    } catch { /* Text, controls and the next stage remain available offline. */ }
  }

  function display(markup, focus) {
    dialog.innerHTML = markup;
    dialog.scrollTop = 0;
    if (!dialog.open) {
      dialog.showModal();
      syncPause();
    } else {
      audio.stop();
      syncMusic();
    }
    dialog.querySelector(focus).focus({preventScroll:true});
  }

  function library(previous) {
    queue = [];
    const total = SCENES.filter(scene => canReplay(save, scene)).length;
    dialog.dataset.scene = 'map';
    display(`<div class="story-map">
      <div class="album-heading"><div><div class="post-label">CLOUD EXPRESS</div>
        <h2 id="story-title">이야기 지도 <span class="album-total">${total} / ${SCENES.length}</span></h2>
      </div><button id="story-close" class="icon-button" aria-label="이야기 지도 닫기">${icon('close')}</button></div>
      <p>${total === SCENES.length ? '여섯 장면이 모두 열렸어요. 다시 갈 곳을 골라 보세요.' : '새 챕터에 도착하면 다음 이야기가 열려요.'}</p>
      <div class="story-stops">${SCENES.map(scene => row(scene,save)).join('')}</div>
    </div>`, previous ? `[data-story-id="${previous}"]` : '#story-close');
  }

  function drawBeat() {
    const scene = queue[0], beat = scene.beats[index];
    const more = index + 1 < scene.beats.length;
    const caption = more ? '다음' : queue.length > 1 ? queue[1].title + (queue[1].number <= 3 ? '으로' : '로') : finish ? '다리 건너기' : '지도로';
    const actor = dialog.querySelector('.story-actor');
    if (scene !== OPENING) {
      actor.innerHTML = beat.speaker === 'guide' ? artImage('staff/guide') : characterArt(beat.speaker,beat.pose);
    }
    dialog.dataset.beat = index;
    get('story-copy').innerHTML = `<p>${beat.narration}</p>
      <div class="story-voice"><b>${names[beat.speaker] ?? (beat.speaker === 'guide' ? '구름 안내원' : beat.speaker)}</b>
      <blockquote>“${beat.line}”</blockquote></div>`;
    get('story-next').innerHTML = `${caption} ${icon('arrow_right')}`;
    get('story-back').disabled = !index;
    get('story-page').textContent = `${two(index+1)} / ${two(scene.beats.length)}`;
    const canLearn = Boolean(finish && scene.number === 1 && !more && !save.learned);
    get('story-page').hidden = canLearn;
    get('story-lesson').hidden = !canLearn;
  }

  function present() {
    const scene = queue[0];
    index = 0;
    dialog.dataset.scene = scene.id;
    const action = finish ? '<button id="story-skip">건너뛰기 »</button>' :
      `<button id="story-return">${icon('back')} 지도</button>`;
    display(`<section class="story-frame">
      ${stageArt(scene)}
      <div class="story-heading"><div class="story-kicker">${tag(scene)}</div>${action}
        <h2 id="story-title">${scene.title}</h2></div>
      <div class="story-paper">
        <div id="story-copy" aria-live="polite" aria-atomic="true"></div>
        <div class="story-nav">
          <button id="story-back" aria-label="이전 대사">${icon('arrow_left')}</button>
          <span id="story-page"></span><button id="story-lesson" hidden>먼저 연습</button><button id="story-next"></button>
        </div>
      </div></section>`, '#story-next');
    drawBeat();
    audio.event('envelope_open');
  }

  function remember(scenes) {
    const fresh = scenes.filter(scene => !save.seenStories.includes(scene.id));
    if (fresh.length) {
      save.seenStories.push(...fresh.map(scene => scene.id));
      persist();
    }
  }
  function close() {
    const done = finish;
    finish = null;
    queue = [];
    audio.stop();
    dialog.close();
    syncPause();
    done?.();
  }
  function skip() {
    if (finish) remember(queue);
    close();
  }
  function next() {
    const scene = queue[0];
    if (index + 1 < scene.beats.length) {
      index++;
      drawBeat();
      const speaker = scene.beats[index].speaker;
      audio.event(speaker === 'guide' ? 'stamp' : 'reaction_'+speaker);
      return;
    }
    remember([scene]);
    queue.shift();
    if (queue.length) present();
    else if (finish) close();
    else library(scene.id);
  }

  dialog.addEventListener('cancel', event => { event.preventDefault(); skip(); });
  dialog.onclick = event => {
    const b = event.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.storyId) {
      const scene = SCENES.find(s => s.id === b.dataset.storyId);
      if (scene && canReplay(save,scene)) { queue = [scene]; present(); }
    } else if (b.id === 'story-next') next();
    else if (b.id === 'story-lesson') offerLesson();
    else if (b.id === 'story-back' && index) { index--; drawBeat(); audio.event('ui_back'); }
    else if (b.id === 'story-return') library(queue[0].id);
    else if (b.id === 'story-close' || b.id === 'story-skip') skip();
  };
  open.onclick = () => { if (!busy()) library(); };
  return {
    syncMusic,
    enter(stage) {
      queue = entrance(save,stage);
      if (!queue.length) return;
      return new Promise(resolve => { finish = resolve; present(); });
    }
  };
}
