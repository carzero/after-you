import { endingIds, collected, FINAL_STAGE } from './endings.js';
import { STOPS, progress, totalStars } from './journey.js';

export const letterCount = save => endingIds.filter(id => collected(save, id)).length;
export const clearedFinal = save => progress(save, FINAL_STAGE - 1)[0];
export const secretReady = save => clearedFinal(save) &&
  endingIds.every(id => collected(save,id) && save.seenEndings.includes(id));

export function coverAvailable(save, id) {
  if (id === 'classic') return true;
  if (id === 'together') return save.trueEnding && secretReady(save);
  return endingIds.includes(id) && collected(save, id);
}

// Only bests which cannot be inferred from old stamps, heights or stars need new storage.
const skills = {leads:10, follows:4, tailwinds:3};
export function recordSkills(save, trip) {
  if (!trip || trip.guided) return;
  for (const [key, goal] of Object.entries(skills)) {
    if (trip[key] > save.skillBest[key]) save.skillBest[key] = Math.min(trip[key], goal);
  }
}

// Each page is a set of four postmarks. The last one keeps its name private.
export const sections = ['여정', '솜씨', '수집'];
export function achievements(save) {
  const letters = letterCount(save);
  const missions = STOPS.filter(s => progress(save, s.stage)[2]).length;
  const stars = totalStars(save);
  const skill = save.skillBest;
  function badge(id, icon, title, clue, amount, goal = 1) {
    return {id, icon, title, clue, amount:Math.min(+amount, goal), goal, done:amount >= goal};
  }
  return [
    [
      badge('first', 'finish_flag', '제가 먼저 갈게요', '첫 구간 완주', progress(save, 0)[0]),
      badge('friends', 'unlock', '네 자리 예약', '3구간을 완주해 네 친구 해금', save.chapterComplete),
      badge('office', 'invitation', '접수 마감 직전', '25구간 완주', clearedFinal(save)),
      badge('high', 'arrow_right', '구름 위의 구름', '최고 500층 도달', save.bestHeight, 500)
    ],
    [
      badge('lead', 'play', '뒤는 맡겨요', '한 구간에서 먼저 길 찾기 10회', skill.leads, skills.leads),
      badge('follow', 'back', '먼저 가세요', '한 구간에서 친구 따라가기 4회', skill.follows, skills.follows),
      badge('wind', 'wish', '바람 특급', '한 구간에서 바람 보너스 3회', skill.tailwinds, skills.tailwinds),
      badge('mission', 'chapter_complete', '능숙한 배달부', '서로 다른 구간의 미션 10개 달성', missions, 10)
    ],
    [
      badge('post', 'invitation', '우편함이 덜컥', '첫 엔딩 받기', letters),
      badge('album', 'record', '소원 수집가', '네 친구의 엔딩 모으기', letters, endingIds.length),
      badge('sky', 'wish', '별이 쏟아진다', '본편의 별 모두 모으기', stars, STOPS.length*3),
      badge('secret', save.trueEnding ? 'home' : 'lock', save.trueEnding ? '다 같이 퇴근' : '비밀 소인',
        save.trueEnding ? '다섯 번째 편지 끝까지 읽기' : secretReady(save) ? '금빛 봉투를 끝까지 열어 보세요.' : '엔딩 수첩에 단서가 있어요.', save.trueEnding)
    ]
  ];
}
export const earnedIds = save => achievements(save).flat().filter(b => b.done).map(b => b.id);

export function restoreCollection(save, raw) {
  save.skillBest = {};
  for (const [key, goal] of Object.entries(skills)) {
    const n = raw?.skillBest?.[key];
    save.skillBest[key] = Number.isSafeInteger(n) && n > 0 ? Math.min(n, goal) : 0;
  }
  save.trueEnding = raw?.trueEnding === true && secretReady(save);
  save.cover = coverAvailable(save, raw?.cover) ? raw.cover : 'classic';
  save.seenBadges = Array.isArray(raw?.seenBadges) ? earnedIds(save).filter(id => raw.seenBadges.includes(id)) : [];
  return save;
}
