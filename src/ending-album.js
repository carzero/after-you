import { artUrl, icon, names, portrait } from './art.js';
import { ENDINGS, endingIds, collected, unread, STAMPS_REQUIRED, FINAL_STAGE } from './endings.js';
import { clearedFinal, coverAvailable, earnedIds, letterCount, secretReady } from './collection.js';
import { badgeSheet, badgeSummary } from './badge-view.js';
import { coverShelf, displayCover, finale, finalePage, rewardName } from './postcards.js';
import './ending-album.css';
import './collection.css';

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
  const stamp = document.getElementById('achievements-open');
  const announced = document.getElementById('result-achievements');
  const pending = () => secretReady(save) && !save.trueEnding;
  let earned = earnedIds(save), resultId, resultPage, reading, page = 0;
  displayCover(save.cover);

  function updateButtons() {
    const summary = badgeSummary(save);
    stamp.innerHTML = `${icon('record')}도전과제<b>${summary.earned.length} / ${summary.total}</b>`;
    stamp.setAttribute('aria-label', `도전과제 ${summary.earned.length}/${summary.total}${summary.fresh.length ? ' · 새 소인 '+summary.fresh.length+'개' : ''}`);
    stamp.classList.toggle('pending-post', !!summary.fresh.length);
    stamp.classList.toggle('gold-post', summary.earned.length === summary.total);
    const count = letterCount(save);
    const fresh = endingIds.some(id => unread(save, id)) || pending();
    entry.classList.toggle('unread', fresh);
    entry.innerHTML = `${icon('invitation')}엔딩 수첩 <b>${count}/${total}</b>`;
    entry.setAttribute('aria-label', `엔딩 수첩 ${count}/${total}${fresh ? ' · 새 엔딩 도착' : ''}`);
    reward.hidden = !resultId;
    if (!resultId) return;
    reward.classList.toggle('new-wish', unread(save, resultId) || pending());
    const caption = collected(save, resultId)
      ? (unread(save, resultId) ? '새 엔딩 열기' : '엔딩 다시 보기')
      : `${marks(save.stamps[resultId])} 도장 ${save.stamps[resultId]}/${STAMPS_REQUIRED}`;
    reward.innerHTML = pending() ? goldLabel() :
      `${icon('invitation')} <strong>${names[resultId]}</strong> ${caption} ${icon('arrow_right')}`;
  }

  function goldLabel() {
    return `${icon('invitation')} ${save.trueEnding ? '진엔딩 다시 보기' : '금빛 봉투 열기'} ${icon('arrow_right')}`;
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

  function notebook(section, title, progress, body, focus) {
    reading = null;
    if (dialog.open) audio.stop();
    const tabs = [['album','답장'],['covers','수집 보상'],['badges','도전과제']];
    const navigation = tabs.map(([id,label]) => {
      const dot = id === 'badges' && section !== id && earned.some(b => !save.seenBadges.includes(b)) ||
        id === 'album' && section !== id && (pending() || endingIds.some(id => unread(save, id)));
      return `<button data-section="${id}" aria-pressed="${id === section}" class="${dot ? 'pending-post' : ''}">${label}</button>`;
    }).join('');
    show(`${title} <span class="album-total">${progress}</span>`,
      `<div class="notebook-tabs" role="group" aria-label="수첩 메뉴">${navigation}</div>${body}`, focus);
  }

  function album(previous) {
    const count = letterCount(save);
    const complete = count === total;
    const clue = !complete ? `같은 참가자로 ${STAMPS_REQUIRED}번 완주하면 답장이 와요. <br>${FINAL_STAGE}구간 이상에서 완주하면 바로 받아요.` :
      !secretReady(save) ? '답장 네 통을 읽고 25구간을 완주해 보세요.' : '네 친구의 답장이 한자리에 모였어요.';
    const footer = secretReady(save) ? `<button id="gold-letter">${goldLabel()}</button>` :
      `<p class="album-foot">${!save.chapterComplete ? '3구간을 완주하면 다른 참가자도 고를 수 있어요.' :
        complete ? `읽은 답장 ${save.seenEndings.length}/4　·　25구간 ${clearedFinal(save) ? '완주' : '도전 중'}` : '답장을 받을 때마다 타이틀 표지도 열려요.'}</p>`;
    notebook('album','엔딩 수첩',`${count} / ${total}`,
      `<div class="album-note ${complete ? 'full-album' : ''}">${complete ? `<b>${icon('wish')} 수집 완료!</b>` : ''}${clue}</div>
      <div class="wish-grid">${endingIds.map(id => card(save, id)).join('')}</div>${footer}`,
      previous === 'secret' ? '#gold-letter' : previous ? `[data-ending="${previous}"]` : null);
  }

  function badges(section) {
    const summary = badgeSummary(save);
    const active = section ?? summary.first;
    const fresh = summary.pages[active].filter(b => summary.fresh.includes(b));
    notebook('badges','도전과제', `${summary.earned.length} / ${summary.total}`, badgeSheet(summary, active),
      `[data-page="${active}"]`);
    if (fresh.length) {
      save.seenBadges.push(...fresh.map(b => b.id));
      persist();
      updateButtons();
      audio.event('stamp');
    }
  }

  function shelf(id) {
    notebook('covers','수집 보상', `${letterCount(save)+Number(save.trueEnding)} / ${total+1}`,
      coverShelf(save), `[data-cover="${id || save.cover}"]`);
  }

  function lastLetter(index) {
    if (!secretReady(save) || !finale[index]) return;
    page = index;
    reading = 'secret';
    const last = index === finale.length - 1;
    if (last && !save.trueEnding) {
      save.trueEnding = true;
      earned = earnedIds(save);
      persist();
      updateButtons();
    }
    const title = last ? '진엔딩 <span class="album-total">비밀 소인 획득</span>' : '다섯 번째 편지';
    show(title, finalePage(index), '.last-nav .primary');
    audio.event(last ? 'unlock' : index ? 'ui_click' : 'envelope_open');
    syncMusic();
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
    </article><div class="letter-links">${back}
      ${pending() ? `<button id="gold-letter">${goldLabel()}</button>` :
        `<button data-shelf="${id}">${icon('wish')} ${rewardName(id)} 표지</button>`}
    </div>`, '#album-back');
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
  stamp.onclick = () => { if (!busy()) badges(); };
  announced.onclick = () => { if (!busy()) badges(resultPage); };
  reward.onclick = () => {
    if (busy()) return;
    if (pending()) lastLetter(0);
    else if (collected(save, resultId)) letter(resultId, false);
    else album();
  };
  dialog.onclick = e => {
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    const {ending, reveal, back, section, cover, shelf:target} = button.dataset;
    if (section === 'album') album();
    if (section === 'covers') shelf();
    if (section === 'badges') badges();
    if (target && coverAvailable(save,target)) shelf(target);
    if (cover && coverAvailable(save,cover)) {
      save.cover = cover;
      displayCover(cover);
      persist();
      shelf(cover);
      audio.event('stamp');
    }
    if (button.dataset.page !== undefined) badges(+button.dataset.page);
    if (button.id === 'gold-letter') lastLetter(0);
    if (button.id === 'last-next') lastLetter(page+1);
    if (button.id === 'last-prev') lastLetter(page-1);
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
    result(id) {
      resultId = id;
      const {pages, earned:next} = badgeSummary(save);
      const added = next.filter(b => !earned.includes(b.id));
      earned = next.map(b => b.id);
      announced.hidden = !added.length;
      if (added.length) {
        resultPage = pages.findIndex(group => group.includes(added[0]));
        announced.innerHTML = `${icon('record')} 도전과제 달성 · ${added[0].title}${added.length>1 ? ' 외 '+(added.length-1)+'개' : ''} ${icon('arrow_right')}`;
      }
      updateButtons();
    },
    syncMusic
  };
}
