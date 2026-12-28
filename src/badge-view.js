import { icon } from './art.js';
import { achievements, sections } from './collection.js';

export function badgeSummary(save) {
  const pages = achievements(save);
  const all = pages.flat();
  const earned = all.filter(b => b.done);
  const fresh = earned.filter(b => !save.seenBadges.includes(b.id));
  const first = pages.findIndex(page => page.some(b => fresh.includes(b)));
  return {pages, earned, fresh, first:Math.max(0,first), total:all.length};
}

function postmark(b, fresh) {
  return `<li data-badge="${b.id}" class="${b.done ? 'stamped' : ''}">
    <span class="badge-seal">${icon(b.icon)}</span>
    <div><b>${b.title}${fresh ? '<em>신규</em>' : ''}</b><span>${b.clue}</span>
      ${!b.done && b.goal>1 ? `<progress aria-label="${b.title}" max="${b.goal}" value="${b.amount}"></progress>` : ''}
    </div><strong>${b.done ? icon('safe_check')+' 달성' : b.goal>1 ? b.amount+'/'+b.goal : '미달성'}</strong>
  </li>`;
}

export function badgeSheet(summary, page) {
  const tabs = summary.pages.map((group, i) => {
    const pending = group.some(b => summary.fresh.includes(b));
    return `<button data-page="${i}" aria-pressed="${page===i}" class="${pending && page!==i ? 'pending-post' : ''}">
      ${sections[i]} <b>${group.filter(b=>b.done).length}/${group.length}</b></button>`;
  }).join('');
  const caption = summary.earned.length === summary.total ? '도전과제 완료! 타이틀에 금빛 도장이 찍혔어요.' :
    page===1 ? '4칸씩 힌트 없이 완주하면 솜씨 기록이 남아요.' : '도전과제는 이 기기의 기록으로 달성해요.';
  return `<div class="badge-groups" role="group" aria-label="도전과제 분류">${tabs}</div>
    <ul class="badge-list" aria-label="${sections[page]} 도전과제">${summary.pages[page].map(b => postmark(b,summary.fresh.includes(b))).join('')}</ul>
    <p class="album-foot">${caption}</p>`;
}
