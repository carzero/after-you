// A tiny, fixed bridge for teaching. It has no connection to a run, seed or inventory.
const route = [0, 1, 1, 0];
export const lessonLength = route.length;

export class Lesson {
  step = 0;
  missed = false;
  used = false;
  recalled = false;

  get done() { return this.step === lessonLength; }
  get needsItem() { return this.step === 3 && !this.used; }
  get lane() { return route[this.step - 1]; }
  get preview() {
    if (this.step === 0) return route.slice(0,2);
    if (this.step === 1) return [route[0], this.recalled || this.missed ? route[1] : null];
    if (this.step === 3 && this.used) return [route[3]];
    return [];
  }
  useGlasses() {
    if (!this.needsItem) return false;
    this.used = true;
    return true;
  }
  choose(side) {
    if (this.done || this.needsItem || ![0,1].includes(side)) return false;
    this.missed = side !== route[this.step];
    if (!this.missed) this.step++;
    return !this.missed;
  }
  get instruction() {
    if (this.done) return ['네 칸 모두 건넜어요!', '본편에선 6번째 발판에 가장 먼저 도착하면 아이템을 받아요.'];
    if (this.missed) return ['괜찮아요. 같은 칸에서 다시!', [
      '1번 화살표 ↖는 왼쪽이에요. 왼쪽을 눌러 보세요.',
      '2번 화살표는 ↗였어요. 이번엔 오른쪽으로 가 볼까요?',
      '×는 무너진 발판이에요. 친구가 확인한 ✓ 쪽으로 건너세요.',
      '안경으로 찾은 ✦ 표시가 왼쪽에 있어요.'
    ][this.step]];
    if (this.step === 0) return ['화살표 두 개를 기억해요', '번호 순서대로 왼쪽, 오른쪽이에요. 먼저 왼쪽을 눌러 보세요.'];
    if (this.step === 1) return ['두 번째는 어느 쪽이었죠?', '본편에서는 화살표가 잠깐만 보여요. 기억한 쪽으로 한 칸 더 가 보세요.'];
    if (this.step === 2) return ['친구가 길을 찾았어요', '✓는 안전하고 ×는 무너진 발판이에요. 친구를 따라가 보세요.'];
    if (this.needsItem) return ['마지막 길이 안 보일 땐', '아래의 눈치 안경을 눌러 다음 안전 발판을 찾아보세요.'];
    return ['✦ 쪽으로 마지막 점프!', '안경이 안전한 길을 찾았어요. 본편에서는 1초만 보여요.'];
  }
}

// Use only signs the player can already see. Fog may be covering a known tile.
export function nextStepTip(game) {
  if (game.phase !== 'playing' || game.player.state !== 'idle' || game.itemEffect) return '';
  const row = game.player.row + 1;
  if (game.target === 'fog') return '';
  const signs = game.observed[row];
  if (signs?.includes('safe')) return '친구가 확인한 ✓ 발판은 안전해요.';
  if (signs?.includes('broken')) return '× 표시가 없는 쪽으로 건너세요.';
  return game.stage === 0 && row === 0 ? '1번 화살표를 떠올리고 한쪽을 눌러요.' : '';
}

export function retryTip(game) {
  if (game.result === 'timeout') return '친구를 기다리는 동안에도 시간이 흘러요. 처음 몇 칸은 먼저 뛰어 보세요.';
  if (game.result !== 'fall') return '';
  const row = game.player.row;
  if (game.expiredStar) return `${row+1}번 별 발판에서 시간이 다 됐어요. 착지하면 바로 다음 칸을 고르세요.`;
  const advice = {
    wind:'초록불은 점프할 때를 알려 줘요. 방향은 미리 본 화살표를 따라가세요.',
    fog:'안개가 걷힐 때 ✦가 뜨는 쪽을 확인하세요.',
    star:'별 표시는 제한 시간이에요. 안전한 쪽은 미리 본 화살표를 따라가세요.'
  };
  const tip = advice[game.bridge.marks[row]] || (game.inventory.length ?
    '막히면 착지한 뒤 보관함의 아이템을 눌러 보세요.' :
    '다음엔 친구가 확인한 ✓를 따라가거나 ×의 반대쪽을 골라 보세요.');
  return `${row+1}번 ${game.player.side ? '오른쪽' : '왼쪽'} 발판이 무너졌어요. ${tip}`;
}
