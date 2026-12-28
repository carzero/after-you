# 먼저 가세요 · AFTER YOU v0.12.0

[온라인 게임 시작](https://after-you.kaelsiem.workers.dev/) · [오프라인 연습판 다운로드](https://github.com/carzero/after-you/raw/refs/heads/handoff/v0.4/downloads/AFTER_YOU_Playtest_v0.12.0.zip) · [소스와 배포 파일](downloads/README.md)

CARZERO STUDIO의 모바일 구름다리 코미디 게임입니다. 안전한 발판을 기억하고 다른 참가자의 움직임을 살펴보세요. 6번째 안전 발판에 먼저 도착하면 기억 쪽지나 눈치 안경을 받습니다. 추락하면 구름 회수반이 한 구간 아래로 데려다줍니다.

첫 출발 때 **황금빛 초대장**이 도착합니다. 1·6·11·16·21구간에서 새 챕터에 들어가며, 25구간을 넘기면 무한 도전이 이어집니다. 장면을 읽는 동안 힌트와 제한 시간은 줄어들지 않습니다. **건너뛰기**를 눌러 바로 출발해도 타이틀의 **이야기**에서 열린 장면을 다시 볼 수 있습니다.

감자, 비둘기, 오리, 토끼로 소원을 빌어 보세요. 같은 참가자로 구간을 5번 완주하면 답장이 도착합니다. 연습과 온라인, 같은 구간 재도전도 도장에 포함됩니다. 25구간 이상을 완주하면 바로 답장이 옵니다. 완주 화면이나 타이틀의 **엔딩 수첩**에서 열어 보세요. 도장과 열어 본 답장은 이 기기의 브라우저에 저장됩니다.

타이틀이 열리면 배경 음악을 재생합니다. 브라우저에서 자동 재생을 제한하면 타이틀의 **음악 재생**을 누르세요. **설정 → 배경 음악**을 꺼 둔 기기에서는 소리 설정을 그대로 유지합니다.

**순위표 → 내 기록**에서 이 기기의 최고 도달 높이와 구간별 최단 시간을 볼 수 있습니다. 3구간을 통과하면 **참가자 · 도전 설정**에서 온라인 순위 도전을 끄고 가장 높이 열린 구간부터 연습할 수 있습니다. 온라인 도전은 1구간부터 시작합니다.

[현재 인계서](docs/HANDOFF.md) · [시작 안내](START_HERE_KO.md) · [Windows 패키지](docs/store/README_KO.md) · [개인정보처리방침](docs/PRIVACY.md)

## 실행

Node.js 24에서 확인했습니다.

```sh
npm ci
npm run dev
```

화면의 출발 버튼 → 잠깐 표시되는 경로 기억 → 왼쪽·오른쪽 버튼 또는 방향키로 이동합니다. NPC가 확인한 안전 발판도 이용할 수 있습니다. 첫 챕터 완료 시 네 캐릭터가 해금됩니다. 진행과 설정은 브라우저의 로컬 저장소에 저장됩니다.

```sh
npm test
npm run build
npm run test:browser
```

브라우저 검증은 기본적으로 `/usr/bin/chromium`을 사용합니다. 다른 환경에서는 `CHROMIUM_PATH`를 지정하세요. `npm run preview`로 빌드 결과를 실행할 수 있습니다. 서비스는 다음 작업에서 다시 시작해야 합니다.

상세 구현 범위·판정 정책·검증·미완료 항목은 [HANDOFF](docs/HANDOFF.md), 기획 원본은 [기획 및 인계서](docs/GAME_PLAN_AND_HANDOFF.md)를 참고하세요.

아트 원본은 `assets/source/art-20261121/`, 실행용 WebP는 `assets/runtime/art-20261121/`에 있습니다. 원본 검증과 실행용 재생성은 `npm run art:prepare`로 수행합니다. 적용 규약은 [ART_MANIFEST](docs/ART_MANIFEST.md)를 참고하세요.

반복 플레이 개선: 같은 방문에서 두 번째 추락부터 ‘연출 건너뛰기’로 결과 화면에 바로 갈 수 있습니다. 실패 판정과 해금 조건은 그대로입니다. 기기의 움직임 줄이기 설정도 따르며, 모바일 가로 화면에서는 게임과 제목을 나란히 배치합니다.

`npm run simulate`는 시드 1–300으로 3스테이지 × 3자동 입력 정책을 비교합니다. `npm run simulate -- --write`로 결과 JSON을 갱신할 수 있습니다. 사람의 플레이테스트 결과는 아니며, 방법과 한계는 [플레이 검증 기록](docs/PLAYTEST.md)에 정리했습니다.


v0.4 온라인판: `npm run build` 후 `npm run serve`로 같은 주소의 게임과 스코어보드 API를 시작합니다. 닉네임으로 도전하며 서버가 이동 기록을 검증해 최고 도달 층수를 비교합니다. 기본 포트 8787, 순위 저장 위치는 DATA_DIR로 지정하세요. 다운로드 HTML은 연습용입니다. 배포 방법/서버 검증 범위는 [ONLINE](docs/ONLINE.md) 참조.

`npm run test:online`으로 독립 브라우저 간 공유 순위를 검사합니다. `npm run export:playtest`로 새 연습용 HTML과 Node 서버 배포 ZIP을 `/workspace/shared/downloads`에 생성합니다. 이 명령은 외부 배포나 환경 게시를 하지 않습니다.

설정 → 배경 테마에서 5개 배경을 선택할 수 있습니다. 기본값은 다섯 스테이지마다 배경만 바뀝니다. 최신 적용 범위와 미사용 원화는 [11월 21일 통합 기록](docs/ART_INTEGRATION_20261121.md)을 참고하세요.

이전 통합 기록 · 2026-11-26 배경·전용 구름 v03·타이틀/결과·착지 직전 포즈·구조 가림·실제 BGM/효과음을 적용했습니다. `docs/INTEGRATION_20261126.md`를 확인하세요. 과거 릴리스는 GitHub의 downloads 폴더에 있습니다.

온라인 게임은 Cloudflare Workers에서 실행됩니다. 순위는 기존 SQLite Durable Object에 보관합니다. [배포와 검증 기록](docs/CLOUDFLARE.md)을 참고하세요.

v0.9.1: 플레이 중 SVG/이미지를 매 프레임 재생성하던 렌더링을 수정했습니다. 기존 배포 PC에서는 CMD 업데이트 ZIP의 UPDATE.cmd로 재배포하세요. 자세한 변경과 검증은 docs/RENDER_FIX_20261126.md를 참고하세요.

v0.9.2: 추락 표시를 늦추고 구름 안착 뒤 1.6초를 더 유지합니다. docs/RESCUE_TIMING_20261126.md 참고.
