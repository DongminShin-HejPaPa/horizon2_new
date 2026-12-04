# 클라우드 저장 서버 (Google Apps Script)

새 서비스에 가입하지 않고, 이미 있는 Google 계정으로 돌리는 작은 저장 서버입니다.
저장 데이터는 내 Google 드라이브의 스프레드시트 **Horizon 클라우드 저장**에 쌓입니다.
한 줄이 선장 한 명이고, 선장 이름과 게임 진행 데이터만 들어갑니다(이메일 같은 개인정보 없음).

## 처음 한 번 설정 (약 5분)

1. https://script.google.com 에 Google 계정으로 들어가 **새 프로젝트**를 만든다.
2. 편집기의 기본 코드를 모두 지우고 `google-apps-script/Code.gs` 내용을 붙여 넣은 뒤 저장한다.
   프로젝트 이름은 아무거나(예: Horizon 저장소).
3. 위쪽 함수 목록에서 **setup**을 고르고 **실행**을 누른다.
   - 권한 검토 → 계정 선택 → "Google에서 확인하지 않은 앱" 화면이 나오면 **고급 → (프로젝트 이름)(으)로 이동 → 허용**.
     내가 만든 스크립트라서 나오는 경고다.
   - 실행 로그에 `Ready: https://docs.google.com/spreadsheets/...`가 나오면 성공.
4. 오른쪽 위 **배포 → 새 배포** → 톱니바퀴에서 **웹 앱** 선택
   - 다음 사용자 인증 정보로 실행: **나**
   - 액세스 권한이 있는 사용자: **모든 사용자**
   - **배포**를 누른다.
5. 나오는 **웹 앱 URL**(`https://script.google.com/macros/s/…/exec`)을 `src/config.ts`의 `DEPLOYED`에 넣고 main에 푸시한다.
   이 주소는 게임 코드에 들어가 공개되므로 비밀이 아니다.

## 나중에 Code.gs를 고칠 때

**배포 → 배포 관리 → 연필(수정) → 버전: 새 버전 → 배포**. 이렇게 하면 URL이 그대로 유지된다.
(새 배포를 만들면 URL이 바뀌어 게임 쪽도 바꿔야 한다.)

## 동작

- `POST` 본문(JSON, `text/plain`)의 `op`: `register`(이름 선점) · `load` · `save`(`base` 리비전이 다르면 `conflict`로 서버 쪽 데이터를 돌려준다) · `check`.
- 이름은 2~16자, 대소문자 구분 없음. 비밀번호가 없으니 이름이 곧 열쇠다.
- 로컬 테스트: `node scripts/dev/mock-cloud.mjs` 후 `VITE_CLOUD_URL=http://localhost:8787 npm run dev`.
