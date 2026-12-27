export const STAMPS_REQUIRED = 5;
export const FINAL_STAGE = 25;

export const ENDINGS = {
  potato: {
    wish: '출근하지 않아도 월급을 받게 해 주세요.',
    title: '출근은 없어졌습니다',
    story: '월급 봉투에 발령장이 들어 있었어요. ‘구름다리 민원실로 발령함. 근무지는 자택.’',
    line: '“감자님, 다리 민원 들어왔습니다.”',
    art: 'potato_v001', alt: '서류가 쌓인 집에서 민원 전화를 받는 감자'
  },
  pigeon: {
    wish: '제가 다가가도 사람들이 피하지 않으면 좋겠어요.',
    title: '모두가 다가옵니다',
    story: '잠깐 받침대에 올라 넥타이를 고쳤어요. 내려오려는데 기념사진을 찍으려는 줄이 광장 끝까지 늘어섰죠.',
    line: '“잠깐만요. 저 조형물 아닌데요.”',
    art: 'pigeon_v001', alt: '사람들이 사진을 찍으러 모여든 광장의 비둘기'
  },
  duck: {
    wish: '이 왕관에 어울리는 진짜 왕이 되고 싶어요.',
    title: '왕이 되었습니다',
    story: '첫 어전 회의에 신하들이 둥둥 떠 왔어요. 왕국의 국경은 욕조 테두리였죠.',
    line: '“폐하, 목욕 시간이옵니다.”',
    art: 'duck_v002', alt: '욕조의 고무 오리들 사이에서 왕관을 쓴 오리'
  },
  rabbit: {
    wish: '다리를 쭉 늘려서 단숨에 건너게 해 주세요.',
    title: '다리가 길어졌습니다',
    story: '왼발이 오른발에게 양보했어요. 오른발도 질 수 없었죠. “아뇨, 먼저 가세요.”',
    line: '“첫걸음부터 꼬였습니다.”',
    art: 'rabbit_v001', alt: '너무 길어진 두 다리가 서로 꼬여 버린 토끼'
  }
};

export const endingIds = Object.keys(ENDINGS);
export const collected = (save, id) => save.stamps[id] === STAMPS_REQUIRED;
export const unread = (save, id) => collected(save, id) && !save.seenEndings.includes(id);

// Old saves contain times but no reliable record of who crossed the bridge.
export function endingProgress(raw) {
  const stamps = {};
  for (const id of endingIds) {
    const value = raw?.stamps?.[id];
    stamps[id] = Number.isSafeInteger(value) && value >= 0 ? Math.min(value, STAMPS_REQUIRED) : 0;
  }
  const seenEndings = endingIds.filter(id => collected({stamps}, id) &&
    Array.isArray(raw?.seenEndings) && raw.seenEndings.includes(id));
  return { stamps, seenEndings };
}

export function stampWin(save, id, stage) {
  if (!endingIds.includes(id) || collected(save, id)) return;
  save.stamps[id] = stage + 1 >= FINAL_STAGE ? STAMPS_REQUIRED : save.stamps[id] + 1;
}
