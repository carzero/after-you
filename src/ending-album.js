import { artUrl, icon, names, portrait } from './art.js';
import { ENDINGS, endingIds, collected, unread, STAMPS_REQUIRED, FINAL_STAGE } from './endings.js';
import './ending-album.css';

const serial = id => String(endingIds.indexOf(id) + 1).padStart(2, '0');
function marks(count) {
  return `<span class="wish-marks" aria-hidden="true">${Array.from({length:STAMPS_REQUIRED}, (_, i) =>
    `<i class="${i < count ? 'inked' : ''}">${i < count ? icon('wish') : ''}</i>`).join('')}</span>`;
}

function card(save, id) {
  const open = collected(save, id), fresh = unread(save, id);
  const state = fresh ? '새 엔딩' : open ? '다시 보기' : `도장 ${save.stamps[id]}/${STAMPS_REQUIRED}`;
  return `<button type="button" class="wish-card" data-ending="${id}" ${open ? '' : 'disabled'}
    aria-label="${names[id]} · ${state}">
    <span class="wish-face"><span class="wish-number">Nº ${serial(id)}</span>
      ${portrait(id)}<span class="wish-seal">${icon(open ? 'safe_check' : 'lock')}</span>
    </span>
    <strong>${names[id]}</strong>
    <span class="wish-state ${fresh ? 'new-wish' : ''}">${open ? '' : marks(save.stamps[id])}${state}${open ? icon('arrow_right') : ''}</span>
  </button>`;
}

export function bindEndings({save, persist, audio, syncPause, busy}) {
  const dialog = document.getElementById('ending-album');
  const entry = document.getElementById('endings-open');
  const reward = document.getElementById('result-ending');
  const total = endingIds.length;
  const count = () => endingIds.filter(id => collected(save, id)).length;
  let resultId, reading;

  function updateButtons() {
    const fresh = endingIds.some(id => unread(save, id));
    entry.classList.toggle('unread', fresh);
    entry.innerHTML = `${icon('invitation')}엔딩 수첩 <b>${count()}/${total}</b>`;
    entry.setAttribute('aria-label', `엔딩 수첩 ${count()}/${total}${fresh ? ' · 새 엔딩 도착' : ''}`);
    reward.hidden = !resultId;
    if (!resultId) return;
    reward.classList.toggle('new-wish', unread(save, resultId));
    const caption = collected(save, resultId)
      ? (unread(save, resultId) ? '새 엔딩 열기' : '엔딩 다시 보기')
      : `${marks(save.stamps[resultId])} 도장 ${save.stamps[resultId]}/${STAMPS_REQUIRED}`;
    reward.innerHTML = `${icon('invitation')} <strong>${names[resultId]}</strong> ${caption} ${icon('arrow_right')}`;
  }

  function show(title, body, focus) {
    dialog.innerHTML = `<div class="album-heading">
      <div><div class="post-label">CLOUD POST OFFICE</div><h2 id="album-title">${title}</h2></div>
      <button type="button" id="album-close" class="icon-button" aria-label="엔딩 수첩 닫기">${icon('close')}</button>
    </div>${body}`;
    if (!dialog.open) {
      dialog.showModal();
      syncPause();
    }
    dialog.scrollTop = 0;
    const target = dialog.querySelector(focus || '#album-close');
    const story = dialog.querySelector('article');
    if (story) {
      story.id = 'letter-text';
      target.setAttribute('aria-describedby', story.id);
    }
    target.focus({preventScroll:true});
  }

  function album(previous) {
    reading = null;
    if (dialog.open) audio.stop();
    const complete = count() === total;
    const details = complete
      ? '네 친구의 소원이 모두 이뤄졌어요. 언제든 편지를 다시 열어 보세요.'
      : `같은 참가자로 ${STAMPS_REQUIRED}번 완주하면 엔딩이 열려요. <br>${FINAL_STAGE}구간 이상을 완주하면 바로 열려요.`;
    show(`엔딩 수첩 <span class="album-total">${count()} / ${total}</span>`,
      `<div class="album-note ${complete ? 'full-album' : ''}">${complete ? `<b>${icon('wish')} 수집 완료!</b>` : ''}${details}</div>
      <div class="wish-grid">${endingIds.map(id => card(save, id)).join('')}</div>
      <p class="album-foot">${!save.chapterComplete ? '3구간을 완주하면 다른 참가자로도 도전할 수 있어요.' : '도장과 엔딩은 이 기기에만 저장돼요.'}</p>`,
      previous ? `[data-ending="${previous}"]` : null);
  }

  function letter(id, reveal) {
    if (!collected(save, id)) return;
    const story = ENDINGS[id];
    reading = reveal ? id : null;
    const title = `${names[id]} <span class="album-total">Nº ${serial(id)}</span>`;
    const back = `<button type="button" id="album-back" data-back="${id}">${icon('back')} 수첩으로</button>`;
    if (!reveal) {
      show(title, `<article class="wish-letter" data-recipient="${id}">
        <div class="wish-stationery">
          ${portrait(id)}<div class="post-label">나의 소원</div>
          <blockquote>“${story.wish}”</blockquote>
        </div><div class="wish-envelope">${icon('invitation')}</div>
      </article><button class="primary" id="letter-open" data-reveal="${id}">답장 열기 ${icon('arrow_right')}</button>${back}`, '#letter-open');
      return;
    }
    if (unread(save, id)) {
      save.seenEndings.push(id);
      persist();
      updateButtons();
    }
    show(title, `<article class="ending-page">
      <img class="ending-art" src="${artUrl('story/endings/' + story.art)}" alt="${story.alt}">
      <h3>${story.title}</h3><p>${story.story}</p><blockquote>${story.line}</blockquote>
    </article>${back}`, '#album-back');
    audio.event('envelope_open');
    syncMusic();
  }

  async function syncMusic() {
    if (!reading || !dialog.open || document.hidden || !save.settings.music || !audio.activate()) return;
    const epoch = audio.epoch;
    try {
      await audio.load('bgm_ending');
      if (audio.epoch === epoch && reading && dialog.open && !document.hidden) audio.music(0, 'ending');
    } catch { /* The illustrated letter stays readable even if the music is offline. */ }
  }

  entry.onclick = () => { if (!busy()) album(); };
  reward.onclick = () => {
    if (busy()) return;
    if (collected(save, resultId)) letter(resultId, false);
    else album();
  };
  dialog.onclick = e => {
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    const {ending, reveal, back} = button.dataset;
    if (ending) letter(ending, false);
    if (reveal) letter(reveal, true);
    if (back) album(back);
    if (button.id === 'album-close') dialog.close();
  };
  dialog.onclose = () => {
    reading = null;
    audio.stop();
    syncPause();
  };
  updateButtons();
  return {
    result(id) { resultId = id; updateButtons(); },
    syncMusic
  };
}
