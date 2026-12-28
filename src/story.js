import { THEMES } from './scene.js';
import { floorsBefore } from './progression.js';

export const OPENING = {
  id: 'opening', title: '황금빛 초대장',
  beats: [{
    narration: '같은 날 아침, 네 친구의 문 앞에 똑같은 금빛 봉투가 한 통씩 내려앉았어요.',
    speaker: '소원 접수처', line: '소원을 하나씩 들어 드립니다. 구름다리 건너편까지 직접 와 주세요.'
  }]
};

// The story follows the first ascent, independently of the cosmetic theme cycle.
const scripts = [
  [
    ['안내원이 발판 두 개를 가리켰어요. “둘 중 하나만 안전합니다.”',
     'potato', '어느 쪽이 안전한데요?', 'inspect'],
    ['“저도 그게 궁금해요.” 안내원이 한 발 물러서자 비둘기가 날개를 내밀었어요.',
     'pigeon', '먼저 가세요. 전 뒤에서 응원할게요.', 'after_you']
  ],
  [
    ['바람에 날아온 소원 편지가 비둘기의 넥타이에 걸렸어요.',
     'pigeon', '‘출근하지 않아도 월급을 받게 해 주세요.’ 이거 누구 거죠?', 'inspect'],
    ['감자가 달려들자 편지는 벌써 저 멀리 공사장 쪽으로 날아가고 있었어요.',
     'potato', '저거 잡아요! 회사로 배달되면 큰일 나요!', 'jump']
  ],
  [
    ['천둥이 우르릉! 감자의 편지가 공사장 표지판 꼭대기에 걸렸어요.',
     'guide', '걱정 마세요. 여긴 안전이 제일입니다.'],
    ['그 순간 ‘안전 제일’ 표지판이 뚝 떨어졌어요. 토끼가 편지까지 한 손에 받았죠.',
     'rabbit', '안전은 제가 들고 갈게요.', 'relief']
  ],
  [
    ['편지를 되찾은 일행은 번호표를 뽑았어요. 앞에 아무도 없는데 한참을 불러 주지 않았죠.',
     'duck', '짐이 1번인데, 대체 누굴 기다리는 게냐?', 'inspect'],
    ['비둘기가 번호표를 뒤집었어요. 뒷면에 깨알 같은 글씨가 적혀 있었죠.',
     'pigeon', '‘1번 손님께서 직접 종을 쳐 주세요.’', 'after_you']
  ],
  [
    ['딸랑! 오리가 종을 치자 건너편 창구가 활짝 열렸어요.',
     'guide', '이제 다섯 구간만 더 건너면 소원 접수 완료입니다!'],
    ['감자가 접수증 맨 아래 한 줄을 발견했어요. ‘소원의 해석은 접수처에 맡깁니다.’',
     'potato', '잠깐만요. 지금이라도 문구를 좀 고쳐도 될까요?', 'inspect']
  ]
];

export const CHAPTERS = THEMES.map(({id, name}, i) => ({
  id, title:name, number:i + 1, start:i * 5, end:i * 5 + 4,
  beats:scripts[i].map(([narration,speaker,line,pose]) => ({narration,speaker,line,pose}))
}));
export const SCENES = [OPENING, ...CHAPTERS];
export const chapterAt = stage => CHAPTERS[Math.floor(stage / 5)];
export function readStories(raw) {
  if (!Array.isArray(raw)) return [];
  return SCENES.map(s => s.id).filter(id => raw.includes(id));
}
export function canReplay(save, scene) {
  if (scene === OPENING || scene.start === 0 || save.seenStories.includes(scene.id)) return true;
  return save.bestHeight >= floorsBefore(scene.start) ||
    Object.keys(save.best).some(stage => +stage >= scene.start - 1);
}
export function entrance(save, stage) {
  const chapter = chapterAt(stage);
  if (!chapter) return [];
  return [OPENING, chapter].filter(s => !save.seenStories.includes(s.id));
}
export function chapterClear(stage) {
  const chapter = chapterAt(stage);
  if (chapter?.end !== stage) return null;
  const next = chapterAt(stage + 1);
  return next
    ? {title:chapter.title + ' 통과!', text:`다음 목적지 · ${next.title}`}
    : {title:'소원 접수 완료!', text:'네 친구의 답장은 엔딩 수첩에 모여요. 이제 무한 도전이 이어집니다!'};
}
