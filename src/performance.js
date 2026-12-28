// All cues use simulation time. They never sample the route or consume the round RNG.
export const CAST = {
  potato: {
    short:'감자', pose:'inspect', motto:'일단 결재부터 받을까요?',
    habit:'신중하게 길을 살펴요. 마감 10초 전부터는 지각할까 봐 서둘러요.',
    start:'시계 확인 중', wait:'이 다리, 산재 적용되나요?', first:'출근 도장 쾅!',
    close:'휴, 하마터면 야근할 뻔!', crack:'잠깐, 가방에 노트북이!', fall:'가방부터 받아 주세요!',
    catch:'가방 무사! 저도 무사!', parcel:'구름 택배 · 사무실로 반송', win:'오늘은 정시 퇴근!'
  },
  pigeon: {
    short:'비둘기', pose:'after_you', motto:'아뇨, 전 정말 괜찮습니다.',
    habit:'옆에 친구가 있으면 두 번 양보해요. 길을 확인하면 재빨리 따라가요.',
    start:'먼저 가세요', wait:'먼저 가시죠. 제가 뒷문을 닫죠.', first:'뒤에 오시는 분, 천천히!',
    close:'역시 양보하길 잘했군요.', crack:'여기, 비행 금지였죠?', fall:'날개는 장식입니다!',
    catch:'날개 한 번 안 폈습니다.', parcel:'항공 배송 금지 · 구름편', win:'이번만 제가 먼저 갑니다.'
  },
  duck: {
    short:'오리', pose:'inspect', motto:'짐이 앞장서마. 마음으로.',
    habit:'새 길 앞에서 한 번 폼을 잡고 물러서요. 뜸을 들일수록 대담해져요.',
    start:'짐을 따르라', wait:'짐이 먼저… 아니, 그대부터!', first:'보았느냐, 왕의 발걸음!',
    close:'다 계획에 있었느니라.', crack:'왕관이 먼저 간다!', fall:'왕관을 잡아라!',
    catch:'왕관이 먼저 도착했구나.', parcel:'왕실 특송 · 왕관 동봉', win:'오늘은 온 나라가 휴일이다!'
  },
  rabbit: {
    short:'토끼', pose:'relief', motto:'상체는 준비 끝! 다리는…',
    habit:'짧은 점프로 앞장서요. 세 칸마다 낯선 길 앞에서 다시 몸을 풀어요.',
    start:'준비 운동 중', wait:'하나, 둘! 다리야, 힘내!', first:'짧아도 강하다!',
    close:'지금 무릎 떨린 거 못 봤지?', crack:'다리 운동을 빼먹었어!', fall:'상체가 너무 무거워!',
    catch:'내일부터 하체 운동 두 배!', parcel:'중량 주의 · 양손으로 운반', win:'하체 운동도 끝!'
  }
};

export function performancePose(actor, base) {
  if (base !== 'after_you' || actor.player || actor.state !== 'idle') return base;
  if (actor.intent === 'bluff' || actor.intent === 'bow') return 'after_you';
  if (actor.id === 'potato' || actor.intent === 'inspect') return 'inspect';
  return actor.id === 'rabbit' ? 'relief' : base;
}

// Each trajectory starts and ends on the same registered foot position.
// A short anticipation, airborne pose and descent share the 420 ms input lock.
export function jumpMotion(id, t, reduced) {
  if (reduced) return {lift:0, tilt:0};
  const arc = 4*t*(1-t);
  switch (id) {
    case 'pigeon': return {lift:arc*(36+5*t),tilt:-7*Math.sin(2*Math.PI*t)};
    case 'duck': return {lift:arc*28,tilt:11*Math.sin(2*Math.PI*t)};
    case 'rabbit': return {lift:arc*16,tilt:-4*arc};
    default: return {lift:arc*(29-9*t),tilt:6*arc};
  }
}
// A companion's little false start or bow stays anchored to its current tile.
export function waitMotion(intent, elapsed, reduced) {
  if (reduced || !Number.isFinite(elapsed) || elapsed >= 520) return {lift:0,tilt:0};
  const t = elapsed / 520, beat = Math.sin(Math.PI*t);
  switch (intent) {
    case 'bluff': return {lift:7*beat*beat,tilt:11*Math.sin(2*Math.PI*t)};
    case 'bow': return {lift:-2*beat,tilt:15*beat};
    case 'watch': return {lift:0,tilt:-8*beat};
    case 'stretch': return {lift:4*Math.sin(2*Math.PI*t)**2,tilt:6*Math.sin(2*Math.PI*t)};
    default: return {lift:0,tilt:0};
  }
}

export function stumble(id, elapsed, reduced) {
  const t = Math.min(1,elapsed/600);
  const falling = Math.max(0,Math.min(1,(elapsed-600)/450));
  const flutter = Math.sin(t*Math.PI*5) * (1-t);
  const up = Math.sin(Math.PI*t);
  const drop = 108*falling*falling;
  if (reduced) return {lift:-drop,tilt:0};
  switch (id) {
    case 'pigeon': return {lift:12*up+6*flutter-drop,tilt:13*flutter-24*falling};
    case 'duck': return {lift:14*up-drop,tilt:-14*up+44*falling};
    case 'rabbit': return {lift:6*up-drop,tilt:5*flutter-12*falling};
    default: return {lift:8*up-drop,tilt:10*flutter+30*falling};
  }
}

export class Reactions {
  // Compare actual cracks with the player's landing in either event order.
  constructor() {
    this.cracks = new Map();
    this.landing = null;
    this.current = null;
    this.lastVoice = -Infinity;
  }
  observe(game,events) {
    const hero = game.player.id;
    let voice;
    const say = (actor,kind,time,priority,ms) => {
      if (this.current && time < this.current.until && priority <= this.current.priority) return;
      this.current = {actor,kind,priority,until:time+ms};
      if (kind === 'crack' || (kind === 'close' && time-this.lastVoice > 1500)) {
        this.lastVoice = time;
        voice = actor;
      }
    };
    for (const e of events) {
      if (e.type === 'hesitate' && e.reason !== 'inspect') {
        if (!this.current || e.time > this.current.until+1700) say(e.actor,'wait',e.time,0,1500);
      } else if (e.type === 'land_safe' && e.player) {
        this.landing = e;
        const crack = this.cracks.get(e.row);
        if ((crack && e.time-crack.time <= 850) || game.remaining <= 3000)
          say(hero,'close',e.time,3,1500);
        else if (e.row === 0) say(hero,'first',e.time,1,1300);
      } else if (e.type === 'tile_crack') {
        if (e.player) say(hero,'crack',e.time,4,600);
        else {
          this.cracks.set(e.row,e);
          if (this.landing?.row === e.row && e.time-this.landing.time <= 850)
            say(hero,'close',e.time,3,1500);
          else if (game.phase === 'playing') say(e.actor,'fall',e.time,2,1300);
        }
      } else if (e.type === 'fall' && e.player) say(hero,'fall',e.time,5,450);
    }
    return voice;
  }
  lineAt(game) {
    if (!this.current || game.clock >= this.current.until || game.phase === 'result' || game.phase === 'hint') return null;
    return this.current;
  }
}
