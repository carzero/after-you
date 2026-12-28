import { floorsBefore } from './progression.js';

// A trip uses only the choices and landings the player could see. Its goals never
// change the route, the simulation clock or the server checkpoint format.
const lead = n => ({label:`친구보다 먼저 길 찾기 ${n}회`, earned:trip => trip.leads >= n});
const follow = n => ({label:`친구가 확인한 길 ${n}번 따라가기`, earned:trip => trip.follows >= n});
const steady = n => ({label:`착지 후 1초 안에 ${n}번 연속 점프`, earned:trip => trip.longest >= n});
const rush = (n,seconds) => ({label:`${seconds}초 안에 ${n}번째 칸 도착`, earned:trip => trip.landings[n-1] <= seconds * 1000});
const noItems = {label:'아이템 없이 완주', earned:trip => !trip.usedItem};

export const STOPS = [
  ['첫 번째 양보', 16, lead(1)],
  ['눈치의 기술', 18, follow(1)],
  ['비행 금지 구역', 20, noItems],
  ['출발 종이 울리면', 22, rush(4,6)],
  ['막차를 잡아라', 24, steady(3)],

  ['날아든 봉투', 26, follow(1)],
  ['우체통 앞 줄서기', 28, lead(6)],
  ['넥타이에 걸린 소원', 27, noItems],
  ['반송 주소 불명', 26, steady(4)],
  ['오늘의 마지막 속달', 25, rush(6,7)],

  ['우르릉 출근길', 27, rush(5,6)],
  ['공사 중 우회로', 28, follow(2)],
  ['노란 경고등', 26, steady(5)],
  ['표지판을 받아라', 25, lead(10)],
  ['안전 제일', 24, noItems],

  ['대기 번호 001', 25, lead(12)],
  ['별이 뜰 때까지', 26, follow(2)],
  ['텅 빈 의자들', 24, noItems],
  ['번호표 뒷면', 23, rush(8,9)],
  ['종을 울려라', 22, steady(6)],

  ['열린 창구', 24, steady(7)],
  ['도장은 여기에', 25, follow(2)],
  ['깨알 같은 약관', 23, lead(14)],
  ['마지막 정정 기회', 22, rush(10,10)],
  ['소원을 접수합니다', 20, noItems]
].map(([title,seconds,goal], stage) => ({stage,title,seconds,goal}));

export function progress(save, stage) {
  const stop = STOPS[stage];
  const time = save.best[stage];
  const clear = Boolean(time) || stage < save.unlockedStage || save.bestHeight >= floorsBefore(stage+1);
  return [clear, time <= stop.seconds*1000, clear && save.missions.includes(stage)];
}
export const countStars = stars => stars.filter(Boolean).length;
export const totalStars = save => STOPS.reduce((n,s) => n + countStars(progress(save,s.stage)),0);
export function lastStop(save) {
  // Reached height includes practice rounds and legacy saves without split times.
  return STOPS.reduce((highest, {stage}) =>
    stage <= save.unlockedStage || save.bestHeight >= floorsBefore(stage) || save.best[stage-1]
      ? stage : highest, 0);
}
export function readMissions(raw) {
  return Array.isArray(raw) ? STOPS.map(s => s.stage).filter(n => raw.includes(n)) : [];
}

export class Trip {
  constructor(game, guided = false) {
    this.stop = STOPS[game.stage];
    this.guided = Boolean(this.stop && guided);
    this.leads = this.follows = this.tailwinds = this.streak = this.longest = 0;
    this.usedItem = false;
    this.landings = [];
    // Practice reuses the initial public preview, four arrows at a time.
    if (this.guided) {
      this.route = game.hintRoute();
      this.windowStart = 0;
      this.showGroup(0);
    }
  }
  onMove(game) {
    if (game.observed[game.player.row+1].every(side => side === 'unknown')) this.leads++;
    else this.follows++;
    if (!this.landings.length) return;
    const ready = this.landings.at(-1);
    this.streak = game.activeTime - ready <= 1000 ? this.streak+1 : 0;
    this.longest = Math.max(this.longest,this.streak);
  }
  observe(game, events) {
    for (const event of events) {
      if (!event.player) continue;
      if (event.type === 'tailwind') this.tailwinds++;
      if (event.type === 'item_used') this.usedItem = true;
      if (event.type !== 'land_safe') continue;
      this.landings.push(event.time - game.playStart);
      const next = event.row+1;
      if (this.guided && next % 4 === 0 && next < this.route.length) this.showGroup(next);
    }
  }
  showGroup(start) {
    this.windowStart = start;
    this.group = this.route.map((side,row) => row >= start && row < start+4 ? side : null);
  }
  hint(game) {
    if (!this.guided || game.itemEffect) return game.hintRoute();
    if (game.phase === 'hint') return this.group;
    if (game.phase !== 'playing') return null;
    const since = this.landings[this.windowStart-1] ?? 0;
    return game.activeTime - since < 2000 ? this.group : null;
  }
  get previewLabel() {
    if (!this.guided) return '길을 기억하세요 · 전체 경로';
    const last = Math.min(this.route.length,this.windowStart+4);
    return `나눠 보기 · ${this.windowStart+1}–${last}번 발판`;
  }
  get goalMet() { return Boolean(this.stop && !this.guided && this.stop.goal.earned(this)); }
  get summary() {
    if (!this.stop) return '무한 도전 · 최고 높이에 도전하세요.';
    if (this.guided) return '4칸씩 힌트 · 완주 별과 엔딩 도장을 모아요.';
    return `${this.stop.seconds}초 이내 · ${this.stop.goal.label}`;
  }
}
