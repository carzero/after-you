# Microsoft Store 제출 · AFTER YOU

제출 파일은 `AFTER_YOU_Store_1.0.11.0_x64.msix`입니다. `.msixupload`도 같은 MSIX를 포함하는 제출 컨테이너로 함께 제공합니다. 둘 중 하나만 Partner Center의 **제출 → 패키지**에 업로드하세요. 일반 게임 실행 ZIP을 올리는 것이 아닙니다.

## 제품 연결

사용자가 제공한 Partner Center 화면의 값으로 설정했습니다. 업로드 전에 화면의 **복사 버튼**으로 얻은 값과 아래 두 값이 같은지 확인하세요. 불일치하면 `deploy/microsoft-store/identity.json`을 수정한 후 다시 패키징해야 합니다.

- Package Identity Name: `Carzero.44873CDC3E8F`
- Publisher: `CN=99365CE3-28E4-4942-9E0A-91393500C01C`
- PublisherDisplayName: `카제로 Carzero`
- Store 패키지 버전은 `1.0.11.0`이며 게임 콘텐츠는 `0.17.0`입니다.
- 아키텍처: x64
- 대상: Windows 10 2004 / 빌드 19041 이상, Windows 11

## 앱 구성

최신 게임 웹 파일을 MSIX 안에 포함합니다. 인터넷이 없어도 연습 모드로 실행할 수 있습니다. 인터넷이 연결되면 `https://after-you.kaelsiem.workers.dev`의 기존 API를 사용해 온라인 순위를 겨룹니다. 앱과 웹 브라우저의 저장 공간은 별개입니다. 웹에서 해금한 기록은 앱으로 자동 이전되지 않습니다.

Windows 기본 .NET Framework 4.8을 사용합니다. Microsoft Edge WebView2 Runtime이 필요하며 Windows 11과 대부분의 Windows 10 PC에 설치되어 있습니다. 없는 경우 공식 설치 안내를 표시합니다. 이번 파일에는 WebView2 전체 브라우저 런타임을 재배포하지 않습니다.

온라인 API만 C#에서 지정 서버로 전달합니다. 다른 임의 주소를 프록시하지 않습니다. 게임 파일은 패키지 내부에서 읽고, 개인 진행 기록은 사용자별 WebView2 프로필에 저장합니다. 파일 시스템·장치 권한은 게임에 노출하지 않습니다. F11로 전체 화면을 전환합니다.

## 검증 범위

1.0.11.0은 11월 27일 제출 후보 1.0.2.0의 x64 실행 파일과 WebView2 라이브러리를 그대로 사용합니다. 1.0.2.0의 SHA-256이 저장소 검증 기록과 같은지 먼저 확인했습니다. 게임 웹 파일과 버전 정보를 교체하고 Microsoft MSIX SDK의 `makemsix pack`으로 패키징했습니다. SDK 소스는 microsoft/msix-packaging 커밋 `25a65f5c`입니다.

패키지 아이덴티티와 한글 표시 이름, 파일별 블록 해시, CRC, 배포할 웹 파일 289개 및 업로드 컨테이너의 내용물을 검증했습니다. Windows에서 빌드한 파일은 저장소 루트에서 `python scripts/verify-msix.py build/store/AFTER_YOU_Store_1.0.11.0_x64.msix`로 검사할 수 있습니다.

**Windows 설치와 실행, Windows App Certification Kit(WACK)는 이 Linux 환경에서 검증하지 못했습니다.** 이번 작업에는 스토어 제출이 포함되지 않습니다.

스토어 업로드용 MSIX는 **미서명** 상태입니다. Microsoft Store에서 제출을 처리하고 서명합니다. 이 파일을 더블클릭하여 로컬 설치하면 서명 오류가 날 수 있습니다. 제출 파일에 임의의 테스트 인증서를 넣지 않았습니다.

## 업로드 전 남은 작업

1. 실제 Windows PC에서 실행 확인. 소스 빌드 후 `build/store/publish/AfterYou.Windows.exe`를 실행해 게임 시작·저장·아이템·전체 화면·온라인 순위를 확인하세요. 패키지 설치 경로에서의 검증과 WACK도 권장합니다.
2. Partner Center의 제품 설명, 지원 연락처, 개인정보처리방침 URL 및 IARC 등급 설문을 작성하세요. 문의처와 방침 링크는 이 문서 하단에서 확인할 수 있습니다.
3. `runFullTrust` 사유를 요청하면 아래 내용을 바탕으로 기재하세요.

> 로컬에 포함된 캐주얼 게임을 Windows 데스크톱 창과 WebView2에서 실행하기 위해 사용합니다. 관리자 권한을 요청하지 않으며, 로컬 게임 파일을 읽고 사용자별 게임 진행 상황을 저장합니다. 온라인 기능은 지정된 게임 서버의 순위 API만 사용합니다. 마이크·카메라·위치 등의 장치 권한은 요청하지 않습니다.

## 소스에서 다시 만들기

소스 ZIP을 압축 해제하고 `deploy/microsoft-store/BUILD_STORE.cmd`를 실행하세요. 인터넷 연결이 필요합니다. .NET 10 SDK가 없으면 공식 설치 스크립트로 사용자 폴더에 다운로드합니다. Windows MakeAppx 도구도 Microsoft NuGet 패키지에서 다운로드합니다. 관리자 권한은 요구하지 않습니다.

루트 저장소에서는 `npm ci`, `npm run build` 후 `deploy/microsoft-store/BUILD_STORE.cmd`를 실행합니다. 소스 ZIP에는 이미 빌드된 `dist/`가 들어 있습니다.

생성 위치: `build/store/AFTER_YOU_Store_1.0.11.0_x64.msix`와 `.msixupload`

다음 릴리스는 `identity.json`에서 Store 버전을 올려 주세요. 다음 버전 예시는 `1.0.12.0`입니다. Store의 네 번째 버전 숫자는 0으로 유지하세요. 새 게임 콘텐츠는 먼저 `dist/`를 갱신하고 `identity.json`의 `gameVersion`도 맞춰 주세요.

## 표시 이름 수정

예약된 이름은 **먼저 가세요**입니다. Package/Properties/DisplayName과 Application/VisualElements/DisplayName을 모두 이 값과 정확히 일치시켰습니다. 영문 부제는 예약되지 않았으므로 패키지 표시 이름에는 넣지 않습니다. 1.0.11.0에도 이 이름을 유지했습니다.

## 개인정보처리방침 URL

https://github.com/carzero/after-you/blob/handoff/v0.4/docs/PRIVACY.md

이 공개 페이지를 스토어의 개인정보처리방침 URL에 입력할 수 있습니다. 운영자: 카제로 Carzero, 문의: kaelsiem@naver.com. 1.0.2.0 패키지에는 설정 화면의 개인정보처리방침 링크를 추가했습니다.
