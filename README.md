# 함정사업부 직무 탐험

채용설명회와 사업부 소개를 위한 모바일·PC 웹 게임 개발 환경입니다. 초기 게임은 설계, 생산, 품질의 일반적인 협업을 세 가지 가상 상황으로 보여줍니다. 회사 고유 업무와 목표는 공식 공개 출처를 검토한 뒤 추가합니다.

완성 HTML은 GitHub 파일 화면의 **Download raw file** 버튼으로 내려받을 수 있습니다. [게임 HTML](dist/index.html)

## 개발

Node.js 24 환경에서 저장소 루트에서 실행합니다.

```sh
npm ci
npm run dev -- --port 3000 --strictPort
npm test
npm run build
```

Cloud에서 기본 npm 캐시에 쓸 수 없다면 `npm --cache /tmp/naval-npm-cache ci`를 사용합니다. 개발 서버의 기본 경로는 `/`입니다.

Codex는 `AGENTS.md`의 개발 지침을 사용합니다. Claude Code는 `CLAUDE.md`에서 같은 지침을 읽습니다. 설치 후 `npm exec -- claude --version`으로 CLI를 확인하고, 인증 가능한 터미널에서 `npm exec -- claude`로 실행합니다. Claude 인증 및 네트워크 연결에는 사용자의 승인된 계정과 실행 환경이 필요합니다.

## 콘텐츠와 배포

1. `src/missions.js`에서 미션을 편집합니다. 공식 채용·회사 소개 자료에 근거한 설명은 해당 출처 URL을 변경 단위로 기록합니다.
2. `npm run build`로 단일 HTML 파일 `dist/index.html`을 생성합니다. 스타일, 스크립트, 배경 이미지를 포함하므로 파일을 브라우저에서 바로 열 수 있습니다.
3. 공개 검토 후 승인된 HTTPS 정적 호스팅에 `dist/index.html`을 배포합니다. 배포 URL로 모바일과 PC에서 첫 미션부터 완료 화면까지 확인한 후 채용담당자가 그 URL을 공유합니다.

현재 플레이는 브라우저 안에서 진행되며 응답, 점수, 개인정보를 서버에 전송하지 않습니다.

## 미션 UI/UX 레퍼런스

- **설계 · OpenRCT2**의 시험 운행에서 배치 후 검증하는 흐름을 참고했습니다. 정비 구역 배치도에서 작업대를 옮기고 통로와 자재 구역을 각각 시험합니다. [OpenRCT2 시험·시뮬레이션 상태](https://github.com/OpenRCT2/OpenRCT2/blob/7b4c5109286229b9b08b2a63f07909e38489d259/src/openrct2/ride/Ride.h)
- **생산 · shapez**의 단계별 가공 흐름을 공정표로 옮겼습니다. 작업 카드를 시간 순서에 놓고, 선행 조건을 어긴 슬롯을 찾아 한 칸씩 앞당길 수 있습니다. [shapez 제작사 저장소](https://github.com/tobspr-games/shapez.io#about)
- **품질 · Papers, Please**의 근거 대조와 판정 흐름을 검사표로 구현했습니다. 기준과 기록의 차이를 표시하고 인계 여부를 결정합니다. [게임 공식 페이지](https://papersplea.se/) · [규칙 비교 방식 참고](https://www.codewars.com/kata/59d582cafbdd0b7ef90000a0)
