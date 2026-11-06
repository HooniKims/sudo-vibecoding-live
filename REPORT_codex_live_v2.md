# 태블릿 실습 v2 결과 보고서

2026-11-06. `BRIEF_codex_live_v2.md` 전체를 반영했다. 로컬 구현·MOCK/스텁 테스트·캡처·로컬 git 커밋 범위이며 NAS 배포·원격 push는 하지 않았다.

## 구현

### 내 앱 가져가기

결과 상단과 ‘내가 만든 앱’의 **완료된 각 카드**에 링크 복사·내 폰으로 QR·HTML 저장을 넣었다. 링크는 `PUBLIC_URL/app/<id>`이고 운영 설정에서는 `https://sudoai.alluser.kr/app/<id>`다. 클립보드가 실패하면 주소를 자동 선택한 입력칸을 띄운다. QR은 기존 vendor 파일로 오프라인 생성하며 집에서 열기 안내를 넣었다.

`GET /app/<id>/download`는 attachment 헤더와 UTF-8 filename*으로 `별명_앱제목_v번호.html`을 내려준다. 파일명 금칙문자를 치환하고 한글을 정규화한다. 내려받은 HTML에는 CSP meta와 allow-same-origin 없는 srcdoc iframe이 들어간다. [CSP 표준](https://www.w3.org/TR/CSP3/#delivery-html-meta-element)상 sandbox는 meta에서 지원하지 않으므로, iframe의 sandbox로 저장소·부모 접근 격리를 보완하고 CSP는 외부 fetch·리소스·폼을 제한한다. 기존 `/app/<id>`의 응답 CSP는 유지했다.

학생 하단에는 수업 후 링크·파일로 열기 안내와 ‘기록을 비우면 링크는 종료되지만 저장 파일은 남는다’는 안내를 함께 넣었다. 선택 사항인 직접 열린 앱 위의 띠는 추가하지 않았다. 생성 앱 동작을 유지했다.

### 몰릴 때 처리

- 최근 완료 **10건 평균**, 자료 없으면 **40초**. 기본 대기는 `ceil(대기 순번 / MAX_PARALLEL) × 평균`이며 현재 실행 묶음의 경과 시간을 빼서 갱신한다.
- 학생은 순번·앞 인원·남은 시간, 생성 중 30–50초 안내·경과 시간, 백오프 중 ‘잠시 기다리는 중’을 본다. 2.5초 폴링 + 1초 로컬 표시 갱신이다. 캡처 테스트에서 실제 ‘21초 → 18초’ 감소를 확인했다.
- 교사는 최근 평균, 현재 대기 인원, 마지막 학생 예상 완료 시각을 SSE로 본다. 생성 중인 경우 2.5초마다 새 스냅샷도 보낸다.
- 생성·응답 읽기·백오프를 합쳐 기본 **120초**. 429·5xx만 2초→4초 백오프 후 최대 2회 자동 재시도한다. 슬롯은 유지하며 총 최대 3호출이다. 실패·시간 초과는 학생 재시도 버튼으로 이어진다.
- 기본 동시 4개, 별명+IP당 10분 5회, 대기열 상한 200 유지. 한 학생의 queued/running/retrying이 있으면 새 생성·수정을 409로 막는다. 같은 별명+IP에서 새 기기 토큰으로 입장한 경우도 중복으로 본다.
- 재시작 시 queued는 보존하고 running/retrying은 queued로 재편입한다.
- README에 MAX_PARALLEL 4/6/8의 30명 계획표, 토큰 요금·계정 한도, 받기 잠시 멈추기 운영법을 추가했다. 평균 40초·재시도 없음 기준 마지막 완료는 각각 약 5분20초 / 3분20초 / 2분40초이며 보장값은 아니다. [Upstage 공식 요금](https://www.upstage.ai/pricing/api)과 [한도 안내](https://console.upstage.ai/docs/guides/rate-limits)를 연결했다.

### 기록·카드 정리

카드 삭제는 별도의 확인창과 되돌릴 수 없음 체크 뒤 실행된다. 해당 카드·앱을 지우고, 대기 작업은 큐에서 빼며 진행 중 호출은 취소한다. 다른 버전은 남긴다. 이미 제출된 수정은 이전 HTML 스냅샷으로 처리해 원본 삭제에 의해 깨지지 않게 했다.

수업 기록 비우기는 확인 체크와 **수업 코드 재입력**을 요구한다. 모든 요청·앱·학생 토큰·사용량 기록을 비우고 진행 중·대기 작업도 취소한다. 요청 받기 상태·서버 설정·교사 로그인은 유지한다. 취소된 작업의 늦은 응답이 삭제한 카드를 되살리지 않도록 처리했다. 학생의 무효 토큰과 선택 중이던 삭제 앱은 화면에서도 정리하고 다시 입장하도록 안내한다.

## 검증 결과

| 검사 | 결과 |
|---|---|
| `npx -y node@22 test/run.mjs` | **57개 통과 / 실패 0**, Node v22.23.4 |
| 동시 제출 | 학생 30명, 동시 생성 최대 4개 확인 |
| ETA | 기본 40초, 최근 10건만 평균, 여러 대기 묶음, 경과에 따른 감소 |
| 중복·제한 | 한 학생의 진행 요청 중복 차단, 기존 사용량·입력·인증·필터 유지 |
| 재시도 | 로컬 429 스텁 두 번 실패 후 성공, 5xx 최대 횟수, 지수 백오프 간격·retrying 상태 |
| 타임아웃 | 로컬 지연 스텁에서 총 제한 후 실패·재시도 안내 |
| 다운로드 | attachment/한글 파일명/CSP meta/sandbox wrapper, 삭제 후 앱·다운로드 404 |
| 삭제·초기화 | 인증·확인·수업 코드, 설정 보존, 토큰/사용량 삭제·영속화, queued/running 취소 후 부활 없음 |
| 재시작 | 완료·큐레이션·소유권·제한 보존, 진행·대기 요청 재처리 |
| `test/v2-capture.mjs` | 실제 브라우저 공유·복사 성공/실패·QR·다운로드·대기·삭제·비우기 흐름 통과 |
| `test/offline-check.mjs` | **6개 통과 / 실패 0**: 저장본 JS·카드 클릭, 저장소/부모 접근 차단, CSP fetch 차단, opaque origin |
| `test/webkit-check.mjs` | macOS WKWebView의 **실제 첨부 다운로드 통과**, 한글 파일명·CSP 저장 확인 |

실제 Upstage 호출은 **0회**다. 모든 서버는 `IGNORE_DOTENV=1`과 임시 DATA_DIR, MOCK 또는 로컬 HTTP 스텁으로 실행했다. 타임아웃·백오프 간격은 테스트 프로세스에만 짧은 값으로 전달했고 운영 기본값 120초·2/4초는 유지했다.

### iPad Safari 확인 범위

Chrome의 1180×820 태블릿 에뮬레이션에서 링크를 눌러 실제 HTML 첨부를 내려받고 로컬 파일을 다시 열었다. 별도로 macOS WebKit 엔진에서 같은 첨부 다운로드를 실행해 통과했다. 다만 **iPad 실기기와 iOS 시뮬레이터가 없어 iPad Safari의 다운로드 확인창·파일 앱 동선은 직접 검증하지 못했다**. macOS WebKit 검증을 iPad 실기기 검증으로 표시하지 않았다. README에는 iPad의 다운로드/파일에 저장 동선을 남겼다. 관련 근거: [WebKit download 구현 이슈](https://bugs.webkit.org/show_bug.cgi?id=167341).

## 캡처

`shots/v2/`에 아래 **8장**을 저장해 직접 열어 봤다.

- 1180×820: `tablet_takeaway_1180x820.png`, `tablet_link_fallback_1180x820.png`, `tablet_app_qr_1180x820.png`, `tablet_saved_html_1180x820.png`, `tablet_queue_eta_1180x820.png`
- 1920×1080: `teacher_eta_stats_1920x1080.png`, `teacher_clear_confirm_1920x1080.png`, `teacher_card_delete_1920x1080.png`

`capture-results.json`: 가로 넘침·화면 밖 가로 요소·48px 미만 조작 영역·다이얼로그 잘림·JS 예외 **0건**. 페이지의 자연스러운 세로 스크롤은 허용한다. QR 캡처는 macOS Vision으로 해독해 개별 앱 URL과 일치함을 확인했다. QR의 로컬 주소는 테스트 서버 주소이고 운영에서는 기존 PUBLIC_URL을 따른다.

추가 증거: `offline-security.json`, `webkit-download.json`, `qr-decoded.jsonl`, `saved-app.html`. saved-app은 가상 별명·MOCK 예제뿐이며 실제 학생 데이터가 아니다.

## .env 보호

**실제 `.env`는 변경하지 않았다.** 작업 시작·종료의 내용 해시와 수정 시각이 모두 같음을 확인했고 해시·비밀값은 보고서나 저장소에 기록하지 않았다. 결과는 `shots/v2/env-protection.json`의 boolean으로 보관했다. `.env.example`과 코드의 모델 기본값만 현재 브리프에 맞춰 solar-pro4로 갱신했다. 이것으로 실제 `.env`를 덮어쓰지 않는다.

## NAS에 다시 올릴 파일

필수 교체/추가:

1. `server.js`
2. **새 파일** `queue-policy.js`, `download.js`
3. `public/common.js`, `public/index.html`, `public/student.js`, `public/style.css`, `public/teacher.html`, `public/teacher.js`
4. 이미지 빌드를 쓰는 경우 `Dockerfile` (새 서버 모듈 COPY 추가)

운영 참고: `README.md`, `REPORT_codex_live_v2.md`, `.env.example`. 기존 `mock-apps.js`, `vendor/`, 폰트, show/qr 화면 파일과 docker-compose.yml은 그대로 사용한다. 새 모듈 두 개가 빠지면 시작되지 않는다.

**기존 NAS의 `.env`와 `data/`는 보존**하고 위 소스만 교체한 뒤 컨테이너를 재시작한다. 이미지 빌드 방식이면 새 Dockerfile로 재빌드한다. 기록 비우기를 누르지 않는 한 기존 JSON 자료는 새 버전에서 유지된다. 배포 후 운영자가 iPad Safari 실제 저장과 공유 링크의 집 접속을 점검할 수 있도록 전달한다.

## Git

이 저장소의 로컬 브랜치에 v2를 커밋하고 요청한 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`를 붙였다. 원격 push·NAS 배포는 하지 않았다. 최종 커밋 ID는 완료 응답에서 확인할 수 있다.
