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

## 구성

| 경로 | 내용 |
| --- | --- |
| `src/map` | 실제 해안선 해도 렌더러(타일 캐시), 0.2° 항해 격자, A* 항로 탐색 |
| `src/game/data` | 항구·교역품·선박·인물·발견물 데이터 |
| `src/game/systems` | 시장 경제, 바람, 항해, 교역 항로 자동 운항, 해상 이벤트, NPC 함대, 의뢰, 스토리 |
| `src/battle` | 격자 해전과 일기토 (지연 로딩) |
| `src/ui` | 화면·시설·패널·모달 |
| `scripts` | 지도 데이터(`npm run map`)와 항구 간 해로 거리표 생성 |

지도 데이터: Natural Earth (public domain).
