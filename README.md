# Horizon — 수평선 너머의 연대기

1522년 대항해 시대를 무대로 한 가로형 모바일 항해 시뮬레이션. 교역, 탐험, 해전, 세 명의 주인공 이야기.

## 실행

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # dist/ (정적 파일, 하위 경로 배포 가능)
```

## 배포

`main`에 푸시하면 GitHub Actions(`.github/workflows/pages.yml`)가 빌드해 `gh-pages` 브랜치로 올린다.
주소: https://dongminshin-hejpapa.github.io/horizon2_new/

## 클라우드 저장

선장 이름(비밀번호 없음)으로 진행을 클라우드에 저장해 기기를 바꿔도 이어 할 수 있다.
서버는 Google Apps Script 하나로 돈다. 설정 방법은 [server/README.md](server/README.md).
`src/config.ts`의 주소가 비어 있으면 클라우드 기능은 숨겨지고 기기 저장만 쓴다.

## 구성

| 경로 | 내용 |
| --- | --- |
| `src/map` | 실제 해안선 해도 렌더러(타일 캐시), 0.2° 항해 격자, A* 항로 탐색 |
| `src/game/data` | 항구·교역품·선박·인물·발견물 데이터 |
| `src/game/systems` | 시장 경제, 바람, 항해, 교역 항로 자동 운항, 해상 이벤트, NPC 함대, 의뢰, 스토리 |
| `src/battle` | 격자 해전과 일기토 (지연 로딩) |
| `src/ui` | 화면·시설·패널·모달 |
| `src/audio` | 국가·지역별 오리지널 배경음악 14곡과 실시간 합성 엔진 (첫 터치 후 지연 로딩) |
| `src/game/cloud.ts` | 클라우드 저장 동기화 (선장 이름, 자동·수동 저장, 기기 간 충돌 선택) |
| `server/` | 클라우드 저장 서버 (Google Apps Script) |
| `scripts` | 지도 데이터(`npm run map`)와 항구 간 해로 거리표(`npm run seadist`) 생성 |
| `scripts/dev` | 자동 플레이 봇(`npx tsx scripts/dev/sim.ts elena 3000`), 전투·경제·악보(`music-check.ts`) 점검 스크립트 |

지도 데이터: Natural Earth (public domain).
