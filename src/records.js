import { stageConfig } from './progression.js';
import { api } from './online.js';

export const recordsPanel = `
  <div class="records-switch" role="group" aria-label="기록 종류">
    <button id="personal-open" aria-controls="personal-panel">내 기록</button>
    <button id="online-open" aria-controls="online-panel">온라인 순위</button>
  </div>
  <section id="personal-panel">
    <div class="personal-summary">
      <div>최고 도달 높이<strong id="personal-height"></strong></div>
      <div>완주한 구간<strong id="personal-count"></strong></div>
    </div>
    <h3>구간별 최단 시간</h3>
    <p id="personal-empty">첫 구간을 건너면 완주 시간이 여기에 표시돼요.</p>
    <ol id="personal-times" class="score-list"></ol>
    <small>이 기기에서 연습과 온라인 도전으로 세운 기록이에요.</small>
  </section>
  <section id="online-panel" hidden>
    <p>가장 높이 오른 순서로 표시해요. 다시 오른 구간은 중복 계산하지 않아요.</p>
    <ol id="rankings" class="score-list"></ol>
    <button id="ranking-refresh" class="primary">순위 새로고침</button>
    <small>온라인 도전 최고 기록 · 같은 닉네임을 쓰는 참가자가 있을 수 있어요.</small>
  </section>
  <p id="ranking-status" role="status"></p>`;

function scoreRow(label, value) {
  const row = document.createElement('li');
  const name = document.createElement('span');
  const score = document.createElement('strong');
  name.textContent = label;
  score.textContent = value;
  row.append(name, score);
  return row;
}

export function bindRecords(dialog, save, practiceOnly) {
  const get = id => dialog.querySelector('#' + id);
  const status = get('ranking-status');
  const refresh = get('ranking-refresh');
  let request = 0;
  function showPersonal() {
    const stages = Object.keys(save.best).map(Number).sort((a,b) => b-a);
    get('personal-height').textContent = save.bestHeight + '층';
    get('personal-count').textContent = stages.length + '개';
    get('personal-empty').hidden = stages.length > 0;
    const list = get('personal-times');
    list.replaceChildren(...stages.map(stage => scoreRow(
      `${stage+1}구간 · ${stageConfig(stage).rows}걸음`, (save.best[stage]/1000).toFixed(2) + '초'
    )));
    list.scrollTop = 0;
  }
  async function refreshOnline() {
    const current = ++request;
    const list = get('rankings');
    list.replaceChildren();
    refresh.disabled = true;
    status.textContent = '온라인 순위 불러오는 중…';
    try {
      const {entries} = await api('leaderboard');
      if (current !== request) return;
      list.replaceChildren(...entries.map(entry => scoreRow(`${entry.rank}. ${entry.name}`, entry.height + '층')));
      status.textContent = entries.length ? '최고 도달 높이 TOP 20' : '아직 기록이 없어요. 첫 기록에 도전해 보세요!';
    } catch {
      if (current === request) status.textContent = '온라인 순위를 불러오지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.';
    } finally {
      if (current === request) refresh.disabled = false;
    }
  }
  function show(online) {
    request++;
    get('online-panel').hidden = !online;
    get('personal-panel').hidden = online;
    get('online-open').setAttribute('aria-pressed', String(online));
    get('personal-open').setAttribute('aria-pressed', String(!online));
    status.textContent = '';
    if (online) refreshOnline();
    else showPersonal();
  }
  get('personal-open').onclick = () => show(false);
  get('online-open').onclick = () => show(true);
  get('online-open').disabled = practiceOnly;
  refresh.onclick = refreshOnline;
  dialog.addEventListener('close', () => { request++; });
  return online => {
    show(online && !practiceOnly);
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
