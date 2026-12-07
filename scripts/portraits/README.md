# 인물 초상화 만들기

`prompts.json`에 남은 40명(3~42번)의 프롬프트가 있다. 만든 그림은 `out/NN-id.png`로 저장된다.

- `gemini-web.mjs` — 내 Chrome에서 Gemini 웹을 자동으로 돌린다 (사용법은 파일 맨 위).
- `gemini-api.mjs` — Gemini API로 만든다. 더 안정적이다 (API 키 필요, 장당 몇십 원).
- 게임에 넣기: 저장소 루트에서 `python3 scripts/portraits/import.py scripts/portraits/out` →
  `src/assets/portraits/<id>.webp`가 생긴다. 얼굴이 잘리면 `scripts/dev/portrait.py <id> <그림> <cx> <cy> <크기>`로 다시 자른다.
