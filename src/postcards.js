import { artImage, chapterFile, characterArt, icon, names } from './art.js';
import { coverAvailable } from './collection.js';

// Cover choices affect only the station, never the active chapter or the next runner.
const covers = {
  classic: {name:'눈치 싸움', chapter:'ch01', pair:['potato/after_you','pigeon/after_you'], lines:['먼저 가시죠.','아뇨, 먼저요.']},
  potato: {name:'칼퇴근 작전', chapter:'ch05', pair:['potato/relief','duck/inspect'], lines:['저 퇴근합니다!','결재는 받았느냐?']},
  pigeon: {name:'바람 배달부', chapter:'ch02', pair:['pigeon/inspect','rabbit/after_you'], lines:['우편물 왔어요.','저 좀 부쳐 주세요.']},
  duck: {name:'별밤의 왕국', chapter:'ch04', pair:['duck/after_you','pigeon/relief'], lines:['왕국에 오신 걸…','입장료는 빵이죠?']},
  rabbit: {name:'구름 체육관', chapter:'ch01', pair:['rabbit/relief','potato/inspect'], lines:['한 세트 더!','계단도 운동이죠?']},
  together: {name:'다 같이 퇴근', chapter:'ch05', lines:['다들 탔죠?','오늘은 같이 가요!']}
};

const crew = () => `<span class="post-crew">${['potato','duck','pigeon','rabbit'].map(id => characterArt(id,'finished')).join('')}</span>`;
const worker = () => artImage('rescue/worker_v01','post-worker');
const sky = chapter => artImage(chapterFile(chapter,'sky'),'post-sky');

function picture(id) {
  const {chapter, pair} = covers[id];
  const actors = pair ? pair.map((file,i) => artImage('characters/'+file, i ? 'title-pigeon' : 'title-potato')).join('') :
    worker() + crew();
  return `${id === 'classic' ? '' : sky(chapter)}${artImage(chapterFile(chapter,'start'),'title-island')}${actors}`;
}

export function displayCover(id) {
  const duel = document.querySelector('.title-duel');
  duel.dataset.jacket = id;
  const cover = covers[id];
  duel.querySelector('.title-stage').innerHTML = picture(id) + `<span class="title-bubble first">${cover.lines[0]}</span>
    <span class="title-bubble second">${cover.lines[1]}</span><span class="title-pressure">${id === 'classic' ? '눈 치 싸 움' : cover.name}</span>`;
}

export function coverShelf(save) {
  return `<p class="shelf-caption" role="status">타이틀에 <strong>「${covers[save.cover].name}」</strong> 적용 중</p>
    <div class="shelf-grid">${Object.entries(covers).map(([id, cover]) => {
      const open = coverAvailable(save, id), active = save.cover === id;
      const hint = id === 'together' ? '비밀 편지 읽기' : names[id]?.split(' ').at(-1) + ' 엔딩';
      return `<button data-cover="${id}" data-jacket="${id}" aria-pressed="${active}" ${open ? '' : 'disabled'}>
        <span class="shelf-view" aria-hidden="true">${open ? picture(id) : icon('lock')}</span>
        <span class="shelf-name">${open ? cover.name : hint}${active ? icon('safe_check') : ''}</span>
      </button>`;
    }).join('')}</div><p class="album-foot">답장을 받으면 표지가 열려요. 원하는 표지를 눌러 보세요.</p>`;
}

export function rewardName(id) { return covers[id].name; }

// The fifth writer is revealed only after both milestones have been met.
export const finale = [
  {title:'반송함 맨 아래', chapter:'ch04', art:() => artImage('ui/invitation','last-mail') + artImage('characters/potato/inspect','post-clerk'),
    text:'네 답장을 포개자 뒷면의 글씨가 이어졌어요. ‘아직 배달되지 않은 소원이 한 통 있습니다.’',
    line:'받는 사람… 우리 넷?', next:'봉투 뒤집기'},
  {title:'늘 아래에 있던 친구', chapter:'ch02', art:() => worker() + artImage('integration/rescue/cloud','post-cloud'),
    text:'보낸 사람은 구름 회수반이었어요. 편지에는 도장을 꾹 눌러 찍은 자국이 수백 개나 있었죠.',
    line:'저도 딱 한 번, 누가 받아 주면 좋겠어요.', next:'다리 아래로'},
  {title:'이번엔 우리가', chapter:'ch05', art:() => worker() + crew() + artImage('rescue/cushion_v01','post-net'),
    text:'토끼가 양팔을 쭉 폈어요. 비둘기와 오리가 구름을 당기자 감자가 위를 향해 외쳤죠.',
    line:'먼저 가세요. 이번엔 우리가 받을게요!', next:'다 같이 받아 주기'},
  {title:'먼저 가세요', chapter:'ch05', art:() => crew() + artImage('rescue/cushion_v01','post-net') + worker() + artImage('rescue/cushion_front_v01','post-rim'),
    text:'포옥! 구름 회수반이 처음으로 구름에 안겼어요. 감자가 마지막 서류에 도장을 찍었죠. ‘다섯 명 전원, 무사히 귀가.’',
    line:'“내일도 떨어지실 거죠?”　“그럼요!”'}
];

export function finalePage(index) {
  const scene = finale[index];
  const last = index === finale.length - 1;
  return `<article class="last-letter" data-page="${index}">
    <div class="post-scene" aria-hidden="true">${sky(scene.chapter)}
      <div class="post-sparks">✧　✦　 ✧　　 ✦</div>${scene.art()}
      <span>${last ? '진엔딩' : '특별 우편'}　${index+1} / ${finale.length}</span>
    </div>
    <div class="last-story"><h3>${scene.title}</h3><p>${scene.text}</p>
    <blockquote>${last ? scene.line : '“'+scene.line+'”'}</blockquote></div>
  </article>
  <div class="last-nav">
    <button id="last-prev" aria-label="이전 장면" ${index ? '' : 'disabled'}>${icon('arrow_left')}</button>
    ${last ? `<button class="primary" data-shelf="together">${icon('wish')} ‘다 같이 퇴근’ 표지 보기</button>` :
      `<button class="primary" id="last-next">${scene.next} ${icon('arrow_right')}</button>`}
  </div><button id="album-back" data-back="secret">${icon('back')} 수첩으로</button>`;
}
