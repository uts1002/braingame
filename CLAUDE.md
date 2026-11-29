# braingame — 프로젝트 가이드 (CLAUDE.md)

> 이 문서는 Mitchell Hashimoto 의 하네스 엔지니어링 원칙을 따른다.
> 에이전트가 실수할 때마다 방지책을 1줄씩 누적한다 — 삭제하지 않는다.
> Constrain · Inform · Verify · Correct.

자동 생성: 2026-11-29

---

## 1. 프로젝트 개요

- **이름:** braingame (앱 이름: 매일 기억 훈련)
- **목적:** 기억력이 떨어진 아버지가 하루 10분·게임 2개로 하는, 연구 근거 있는 기억력 훈련 PWA
- **주요 사용자:** 70대 전후 어르신 1명 (휴대폰). 가족이 '꼭 기억할 것' 카드를 대신 등록
- **현재 단계:** MVP

---

## 2. 기술 스택

바닐라 HTML/CSS/JS(ES 모듈), 빌드 없음, 서버 없음. localStorage 저장. Service Worker 오프라인 캐시.
정적 HTTPS 호스팅이면 어디든 배포 가능.

---

## 3. 디렉토리 구조

README.md의 '구조' 절 참고. 게임은 `js/games/*.js`에 `{id, name, icon, desc, run(stage)}` 형태로 둔다.

---

## 4. 주요 데이터 모델

`js/store.js`의 `defaults()`가 기준. `levels`(게임별 난이도), `history`(기록), `days`(날짜별 계획·완료),
`pending`(지연 회상 대기 목록), `cards`(간격 반복 카드). 키를 바꾸면 `merge()`로 옛 데이터와 호환시킨다.

---

## 5. 자주 사용하는 명령

```bash
python tools/serve.py        # 개발 서버 (no-cache) http://127.0.0.1:8765
node tools/make-icons.mjs    # 아이콘 재생성
for f in js/*.js js/games/*.js; do node --check "$f"; done   # 문법 검사
```

---

## 6. 인증·권한 모델

없음. 개인 기기 전용.

---

## 7. 디자인 토큰 / 컨벤션

- 어르신용: 기본 글자 21px(크게 24px), 버튼 최소 높이 64px, 한 화면에 할 일 하나, 짧은 문장.
- 색은 `css/style.css` `:root` 토큰만 사용 (종이색 배경 + 짙은 초록 + 호박색 강조).
- 실패를 나무라지 않는 문구. 난이도는 자동 조절(목표 정답률 70~80%).
- 그림 문자는 이모지 12(2019) 이전 것만 — 오래된 폰에서 네모로 깨지지 않게.
- 근거 설명은 과장 금지. 한계를 같이 적는다.

---

## 8. 협업 컨벤션

- **언어:** 응답·UI 한국어. 코드 식별자는 영어.
- **커밋 메시지:** 한국어 요약 한 줄 + 필요 시 본문
- **Co-Authored-By:** `Claude Opus 4.7 (1M context) <noreply@anthropic.com>`

---

## Past Failures (auto-logged)

> 글로벌 hook 이 의미 있는 명령 (build / tsc / deploy / migration 등) 실패 시 1줄씩 자동 누적.
> 사용자는 누적된 항목을 보고 진짜 방지책 (구체적 룰) 으로 다듬는다.

- `app.js`에서 게임 모듈을 `location`이라는 이름으로 import하면 `window.location`을 가려 라우터가 깨진다 → `locationGame`으로 import.
- `python -m http.server`는 브라우저 HTTP 캐시 때문에 고친 파일이 안 보인다 → 개발은 `tools/serve.py`(no-cache), SW는 `fetch(req, {cache:'no-cache'})`.
- 파일을 고친 뒤 배포할 때 `sw.js`의 `VERSION`을 안 올리면 설치된 폰에 반영이 늦다.
- SW가 `ignoreSearch: true`로 캐시를 찾으므로 `?v=` 쿼리로는 새 파일이 안 온다 → 개발 중엔 SW 해제+캐시 삭제 후 새로고침.
- Codex CLI(Windows)는 샌드박스 도우미 실행 실패로 파일 복사를 못 한다 → 생성 경로만 받아 `tools/gen-images.mjs`가 직접 복사.
- 난이도 시작값을 높이면 70대 사용자는 첫날부터 좌절한다(실제 피드백) → 바꿀 땐 시뮬레이션으로 정답률 75~90% 확인.
- UI는 '설명 많이·카드·뱃지·이모지'가 AI스럽다는 피드백 → 화면당 핵심 1개, 설명은 두 줄 이내, 이모지 대신 Codex 그림, 근거는 설정의 접힌 항목에.
- GitHub Pages 커스텀 도메인을 API로 바꾸면 저장소에 CNAME 커밋이 자동으로 생겨 다음 push가 거절된다 → push 전 `git pull --rebase origin main`.
