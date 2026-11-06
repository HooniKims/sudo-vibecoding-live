# 수도 메이커 노트

학생 약 30명이 태블릿에서 작은 앱을 만들고, 선생님이 실시간으로 요청을 보고 골라 전시하는 수업 도구입니다. Node 내장 모듈과 MIT QR 단일 파일만 사용합니다. `npm install`이 필요 없습니다.

## 로컬 MOCK 시작

Node 22 이상에서 실행하세요.

```sh
cp .env.example .env
# .env: MOCK=1, TEACHER_PASSWORD=직접정한비밀번호, DATA_DIR=./data
# 로컬 HTTP 테스트에서는 PUBLIC_URL=http://localhost:3210 으로 변경
node server.js
```

- 학생: `http://localhost:3210/` (기본 수업 코드 2026)
- 선생님: `/teacher` → .env에 정한 비밀번호
- 큐레이션: `/show` · QR: `/qr`
- 같은 Wi-Fi의 태블릿으로 접속할 때 `PUBLIC_URL`을 선생님 컴퓨터의 LAN 주소로 바꾸세요. localhost는 태블릿에서 그 태블릿 자신을 가리킵니다.
- MOCK는 1–3초 뒤 기능이 있는 퀴즈·타이머·메뉴 추첨·D-day 예제를 반환합니다. 실제 AI가 아닙니다. 수정은 이전 버전 연결을 유지하는 예제 버전을 만듭니다. 임의 수정 문장을 AI처럼 해석하지는 않습니다.

## NAS 배포 (별도 담당자가 수행)

1. 이 폴더의 `server.js`, `mock-apps.js`, `public/`, `vendor/`, `docker-compose.yml`, `.env.example`을 NAS 프로젝트 폴더에 복사합니다. Dockerfile은 이미지 빌드 방식을 쓸 경우에만 필요합니다. 테스트·캡처·보고서는 실행에 필요하지 않습니다.
2. `.env.example`을 `.env`로 복사합니다. `TEACHER_PASSWORD`는 비워 두지 마세요(빈 값이면 로그인 차단). `UPSTAGE_API_KEY`, 사용 가능한 `UPSTAGE_MODEL`, `CLASS_CODE`를 채우고 `MOCK=0`, `PUBLIC_URL=https://sudoai.alluser.kr`, `DATA_DIR=/data`로 설정합니다. 키는 이 저장소에 넣지 않습니다.
3. `data/`를 만들고 Container Manager가 쓸 권한을 부여합니다. 프로젝트 → 생성에서 이 폴더의 `docker-compose.yml`을 선택하고 실행합니다. node:22-alpine을 내려받은 뒤 소스는 읽기 전용 마운트, `./data:/data`는 쓰기 가능한 볼륨으로 연결됩니다. 재시작 정책은 unless-stopped입니다.
4. DSM 로그인 포털 → 고급 → 역방향 프록시: 원본 `HTTPS sudoai.alluser.kr:443` → 대상 `HTTP 127.0.0.1:3210`. 해당 도메인의 DNS와 인증서를 연결합니다. SSE가 끊기지 않도록 프록시 버퍼링을 끄고 읽기 제한 시간을 충분히 늘립니다. 서버는 heartbeat와 `X-Accel-Buffering: no`를 보냅니다.
5. DSM이 신뢰할 수 있는 `X-Forwarded-For`를 **덮어쓰도록** 설정한 경우 `TRUST_PROXY=1`을 사용합니다. 기본 0은 소켓 IP를 씁니다. 공유 IP에서도 별명이 다르면 별도 사용량 제한으로 계산합니다.
6. `/health`, `/teacher`, QR로 실제 태블릿 접속, 제출 → 실행 → 수정 → 별 담기 → `/show`를 점검합니다. 이 작업에서는 NAS 배포와 실제 Upstage 호출을 하지 않았습니다.

[Upstage 공식 API](https://console.upstage.ai/api/chat)의 OpenAI 호환 형식을 사용합니다. POST `{UPSTAGE_BASE_URL}/chat/completions`에 model/messages를 보냅니다. 모델 이름은 환경 변수로 바꿉니다. 오류 시 GET `/models`를 확인하고 상태·모델 ID만 기록합니다. 비밀키·프롬프트·상위 오류 본문을 로그에 기록하지 않습니다. 요청 최대 90초, 진단 최대 10초입니다.

## 수업 진행

- `/qr`을 띄우고 실명 대신 별명을 안내합니다. 별명과 프롬프트는 선생님이 볼 수 있고 고른 작품은 공개 갤러리에 나옵니다. 개인정보를 적지 않게 해 주세요.
- 덱 47장의 수업 코드를 바꿀 때는 `08_모션강의안/slides.js`의 practice 객체와 `.env`의 CLASS_CODE를 같게 맞추세요.
- 먼저 한 기능만 부탁하게 하고, 결과를 직접 눌러 본 뒤 수정하게 합니다. 생성 중에는 대기 순번을 보며 확인할 버튼을 정합니다.
- `/teacher`는 SSE로 요청·상태를 받습니다. 받기 토글로 새 요청을 멈출 수 있습니다. 이미 대기 중인 요청은 계속 처리합니다. ‘별’은 완료 작품에만 붙습니다. 숨긴 작품은 갤러리에서 즉시 빠지고 다시 보이기로 복구할 수 있습니다.
- `/show`는 골라 담고 숨기지 않은 작품만 보여 줍니다. 클릭해 크게 보고 ←/→로 이동, Escape 또는 모아 보기로 돌아갑니다. 앱 iframe 내부에 포커스가 있으면 바깥의 이전/다음 버튼을 쓰세요.
- 학생 세션은 기기의 localStorage 토큰으로 구별합니다. 같은 별명이어도 다른 기기의 작품을 읽거나 수정할 수 없습니다. 별명을 바꾸면 새 노트가 됩니다. 원래 별명·토큰을 잃으면 이전 작품으로 돌아갈 수 없습니다.
- 수업을 마치면 받기를 끄고 NAS에서 `data/classroom.json`을 보관하거나 삭제할 시점을 정하세요. 별명·프롬프트·결과 HTML·사용량 기록이 들어 있습니다. 삭제는 컨테이너를 멈추고 별도 백업 후 운영자가 수행합니다. JSON을 직접 편집하는 동안 서버를 실행하지 마세요.

## 제한과 격리

- 별명+IP당 10분 5회, 프롬프트 300자, 기본 동시 생성 4개, 최대 대기열 200개입니다. 제한에는 수정·실패한 생성도 포함되고 금칙어로 거절한 요청은 포함하지 않습니다.
- 금칙어·전화/주민번호 패턴과 모델 지침은 1차 방어입니다. 모든 우회 표현을 판별하는 분류기는 아니므로 선생님 검토 뒤 전시합니다.
- `/app/<id>`의 CSP는 `sandbox allow-scripts allow-forms allow-modals; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:`에 `form-action 'none'; base-uri 'none'`를 더합니다. iframe도 같은 sandbox이며 allow-same-origin은 없습니다. 외부 fetch·리소스·폼 전송과 원래 사이트의 저장소 접근을 차단합니다. CSP의 fetch 제한이 모든 문서 내비게이션까지 막는 것은 아니므로 생성 지침에도 외부 이동을 금지합니다. 생성 HTML은 신뢰하지 않습니다.
- 완성 앱은 추측하기 어려운 ID로 공개 제공됩니다. 민감한 내용을 넣지 마세요. 공개 갤러리는 큐레이션 작품만 나열하며 미선정 요청·학생 토큰은 보내지 않습니다.
- 데이터는 원자적 임시파일→이름 변경으로 저장합니다. 재시작하면 생성 중이던 작업은 대기열에 다시 들어갑니다. 중단 시 이미 청구된 API 호출이 있다면 다시 생성될 수 있습니다. 이 JSON 저장소는 **컨테이너 한 개**에서 실행하세요.

## 검사

```sh
node test/run.mjs
# MOCK 화면 확인: 위 로컬 서버를 실행한 뒤
node test/capture.mjs
```

자동 테스트는 임시 디렉터리와 별도 포트를 사용하고 끝나면 지웁니다. 30명 동시 제출, 최대 동시성, 제한·필터·인증, SSE, 큐레이션·숨기기, 재시작, CSP, 수정 소유권을 검사합니다. 실제 Upstage 대신 로컬 HTTP 스텁으로 요청 형식·이전 HTML·모델 진단·큰 출력 거부·키 비노출도 확인합니다. 캡처는 Chrome CDP이며 Playwright를 사용하지 않습니다. 자세한 결과는 `REPORT_codex_live.md`, 레퍼런스는 `DESIGN_REFS.md`에 있습니다.
