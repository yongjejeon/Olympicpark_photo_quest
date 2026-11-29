# 앱 ↔ 판정 서버 연결: 구조와 주의점

> 앱의 `judge()`가 판정 서버(`server/app.py`)를 부르는 방식, 그리고 배포 전에 알아야 할 문제와 해결 방향.
> 관련: #22 (배포 + 연결), #23 (결과 화면), PR #24 (연결 코드) · 판정 기준 자체는 `docs/judge-decisions.md`
>
> 작성: 2026-11-24 · 배포(Cloud Run, Vercel) 반영: 2026-11-25

---

## 1. 연결 구조

```
앱 (React)                                   판정 서버 (FastAPI, server/app.py)
 미션 카메라 ─ 촬영 ─▶ judge(mission, photo) ──▶ POST /judge  (missionId, photo)
                     src/lib/api.js         ◀── { score, passed, similarity, layout, hint }
```

| 설정 | 어디에 | 값 |
|---|---|---|
| 판정 서버 주소 | 앱: `VITE_JUDGE_URL` | 내 PC: `.env.local`에 `http://localhost:8000` / 배포: Vercel 환경변수에 Cloud Run 주소 (4장) |
| 허용할 앱 주소 (CORS) | 서버: `ALLOWED_ORIGINS`, `ALLOWED_ORIGIN_REGEX` | 쉼표로 구분한 주소 + 주소 패턴. 기본값 `http://localhost:5173`. 배포 값은 `server/deploy_cloudrun.py` |
| 판정 최대 대기 시간 | 앱: `VITE_JUDGE_TIMEOUT_MS` (선택) | 기본 60000 (60초) |

- **`VITE_JUDGE_URL`이 없으면 가짜 판정**을 쓴다 (0.8초 뒤 무작위 점수, 실패 시 힌트). 판정 서버를 켜지 않은 팀원도 화면 작업을 계속할 수 있고, 결과 화면을 만들 때 성공·실패를 빠르게 번갈아 볼 수 있다.
- 앱은 `score`, `passed`, `hint`만 쓴다. `similarity`, `layout`은 기준 조정·디버깅용.
- 사진은 앱에서 긴 변 1280px JPEG로 줄인 뒤 보낸다 (#18). 서버는 판정 후 버리고 아무것도 저장하지 않는다. 위치 좌표는 서버로 보내지 않는다.
- `.env.local`은 git에 올라가지 않는다 (`.gitignore`의 `*.local`). 바꾼 뒤에는 앱(`npm run dev`)을 다시 켜야 적용된다.

### 내 PC에서 진짜 판정으로 시험하기
```
# 1. 판정 서버 (앱 주소를 허용해서)
set ALLOWED_ORIGINS=http://localhost:5173
server\.venv\Scripts\python.exe -m uvicorn app:app --app-dir server --port 8000

# 2. .env.local
VITE_JUDGE_URL=http://localhost:8000

# 3. 앱
npm run dev
```
- 사진만 따로 시험하려면 http://localhost:8000/docs → `POST /judge` → Try it out.
- 앱에서 지금 나온 미션 번호는 미션 사진을 마우스 오른쪽 클릭 → "새 탭에서 이미지 열기" → 주소의 `m번호`.

---

## 2. 판정이 오래 걸리거나 멈추는 문제

### 원인

| 원인 | 언제 | 기다림 |
|---|---|---|
| ① 서버가 잠듦 | Cloud Run은 **한동안(보통 15분 안팎) 요청이 없으면 서버를 0대로 줄인다** (그래서 비용이 없다). 다음 요청이 오면 자동으로 다시 켠다 | 켜지는 시간 (배포 후 측정, 5장) |
| ② 켜질 때 모델·데이터를 다시 받음 | 서버는 켜질 때마다 새로 시작해서, 그때 모델(85MB)을 인터넷에서 받으면 느리다 | ①의 대부분 → 1번으로 해결 |
| ③ 네트워크·서버 오류 | 공원의 약한 신호, 서버 오류 | 끝이 없을 수 있음 |

브라우저의 `fetch`는 기본으로 아주 오래(몇 분) 기다린다. 시간 제한이 없으면 서버가 응답하지 않을 때 사용자는 "사진 확인 중..."만 계속 보게 된다 → 시간 제한을 넣었다 (아래 5번).

### 해결 방향

시간 제한은 기다림을 **끊을 뿐** 서버를 빠르게 만들지 않는다. 근본 해결은 **안 잠들게 + 빨리 깨게 + 기다림을 숨기기**, 시간 제한은 마지막 안전장치다.

| # | 해결책 | 효과 | 이슈 |
|---|---|---|---|
| 1 | **모델과 기준 데이터를 서버 이미지에 미리 넣기** (빌드할 때 받아 두기) | 다시 시작해도 내려받지 않고 읽기만 → 내 PC Docker 기준 시작 약 7초. ②의 근본 해결 | ✅ #22 (`server/Dockerfile`) |
| 2 | ~~하루 한 번 자동으로 `/health` 호출~~ | Hugging Face(48시간 뒤 잠듦)용이었다. Cloud Run은 15분 안팎이면 잠들어서 하루 한 번으로는 소용없다 → **만들었다가 지움** | — |
| 3 | **장소 찾기 화면에 들어올 때 `/health` 미리 호출** (`wakeJudge()`) | 사용자가 장소를 찾고 각도를 맞추는 동안 서버가 깨어난다. Cloud Run에서는 이것이 주된 대책 | ✅ #22 |
| 3-1 | (필요하면) 서버 1대를 항상 켜 두기 `--min-instances 1` | 잠들지 않음. 대신 켜 둔 시간만큼 요금이 나온다 → 시연·심사 기간에만 잠깐 켜는 용도 | 필요 시 |
| 4 | **기다림을 설명하고, 같은 사진으로 다시 시도** | "서버를 깨우고 있어요"와 "판정 중"을 구분해서 표시. 실패하면 다시 찍지 않고 같은 사진으로 재시도 | #23 |
| 5 | **시간 제한** 60초 후 중단, "판정 서버가 응답하지 않아요. 잠시 후 다시 시도해 주세요" | 끝없는 로딩 방지 (안전장치) | ✅ PR #24 |

배포 후 측정할 것: 판정 1회 시간, 잠든 서버의 첫 판정 시간 → 측정값으로 시간 제한(60초)을 다시 정한다.

### 1번 "이미지에 미리 넣기"란
"이미지"는 사진이 아니라 서버를 실행하려고 **한 번 준비해서 저장해 두는 설치 묶음**(Docker 이미지)이다. 설치 순서를 적은 `server/Dockerfile`에 "모델 미리 받기"를 넣어 두면, 깨어날 때 다시 받지 않고 읽기만 한다. 기준 데이터(`references.npz`)도 이미지 안에 들어간다. 사람이 주기적으로 할 일은 없고, 서버 코드나 기준 데이터를 바꿔 다시 배포할 때만 새로 만든다 (4장).

---

## 3. 에러 문구

| 상황 | 앱에 보이는 문구 |
|---|---|
| 서버에 연결 못 함 (꺼짐, 주소 틀림, CORS 거절) | 판정 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요 |
| 60초 안에 응답 없음 | 판정 서버가 응답하지 않아요. 잠시 후 다시 시도해 주세요 |
| 판정할 수 없는 미션 (404) | 판정할 수 없는 미션입니다: m번호 |
| 사진이 너무 큼 (413) | 사진이 너무 큽니다 (최대 10MB) |
| 이미지가 아님 (415) | 이미지 파일이 아닙니다 |

- 서버는 **사진을 끝까지 받은 뒤** 미션 번호를 확인한다. 먼저 거절하면 보내는 쪽 연결이 끊겨 앱에는 진짜 이유 대신 "연결하지 못했어요"가 떴다 (PR #24에서 수정).
- 필수 값 누락(422)일 때 FastAPI는 이유를 글자가 아니라 목록으로 보낸다 → 그대로 쓰면 화면에 `[object Object]`가 뜬다. 이유가 글자일 때만 서버 문구를 쓰고, 아니면 "판정하지 못했어요 (422)"로 보이게 했다 (PR #24).
- 위 문구들은 PR #24에서 가짜 서버(응답 없음, 422, 꺼짐)와 진짜 판정 서버로 각각 확인했다. 응답 없음은 시험용 제한 3초에서 약 5초 뒤 멈췄다 (요청 준비 시간 포함).
- CORS로 거절되면 브라우저는 이유를 앱에 알려 주지 않는다 → "연결하지 못했어요"로 보인다. 배포 후 이 문구가 뜨면 먼저 `ALLOWED_ORIGINS`를 확인한다.

---

## 4. 배포 (#22)

### 지금 배포된 곳 (2026-11-25, 판정 서버는 2026-11-29 judge:v8)

| | 어디 | 주소 |
|---|---|---|
| 앱 | Vercel (GitHub `main`에 합치면 자동으로 다시 배포) | https://olympicpark-photo-quest.vercel.app |
| 판정 서버 | Google Cloud Run, 서울 (`asia-northeast3`), 프로젝트 `olympicpark-judge`, 서비스 `judge` | https://judge-1056844439429.asia-northeast3.run.app |

- Vercel 환경변수: `VITE_JUDGE_URL` = 판정 서버 주소. 바꾸면 Vercel에서 다시 배포해야 앱에 반영된다 (빌드할 때 앱 안에 들어가는 값).
- 서버 설정: 2 CPU, 메모리 2GB, 한 대가 동시에 4건까지, 최대 2대, 안 쓰면 0대. 허용 주소(CORS)는 정식 주소 + `olympicpark-photo-quest…vercel.app` 미리보기 주소 + 내 PC(5173, 5174).

### 판정 서버가 하는 일 (2026-11-29, `judge:v8`)

| 주소 | 하는 일 | 파일 | 잠금 |
|---|---|---|---|
| `GET /health` | 깨우기·상태 (미션 수, 기준값) | `app.py` | 없음 |
| `POST /judge` | 사진 판정 | `app.py`, `judge_core.py` | 없음 |
| `POST /photos`, `GET /missions/{id}/photos` | 시민 기록 공유·보기 (#13) | `shared_photos.py` | 없음 (공개 버킷 `shared-photos` + 표 `shared_photos`) |
| `POST /records` | 성공 사진 + 위치 보관, '사진·위치 보관' 동의한 사람만 앱이 보냄 (#84) | `success_records.py` | 없음 (비공개 버킷 `success-records`, 저장만 하고 지우기·읽기 주소는 없음) |
| ~~`/field-test/*`~~ | 현장 시험 사진 모으기 (TEST 화면, #79). **2026-11-29 지움** | `field_test_photos.py` | 암호 `X-Test-Passcode` (비공개 버킷 `field-test`) |

비밀 값 (모두 Google Secret Manager → Cloud Run 환경변수, 저장소에는 없음):
- `supabase-secret-key` → `SUPABASE_SECRET_KEY` (+ 일반 환경변수 `SUPABASE_URL`)
- ~~`field-test-passcode` → `FIELD_TEST_PASSCODE`~~ (TEST 화면 암호, 2026-11-29 지움)

버킷은 처음 저장할 때 서버가 비공개로 만든다 (`success-records`). 예전 TEST 사진 버킷 `field-test`(114장)는 서버 기능은 지웠지만 사진은 지우지 않고 남겨 두었다.

### 판정 서버를 다시 배포하는 법
서버 코드(`app.py`, `judge_core.py`, `shared_photos.py`, `success_records.py`)나 기준 데이터(`references.npz`)를 바꿨을 때:
```
# Docker Desktop 켜고, gcloud 로그인 된 상태에서 (태그는 매번 새로: v3, v4, ...)
server\.venv\Scripts\python.exe server\deploy_cloudrun.py --tag v3
```
묶음 만들기 → 이미지 빌드 → 서울 저장소(Artifact Registry)에 올리기 → Cloud Run 배포까지 한 번에 한다. 주소는 바뀌지 않는다.

- **배포는 이미지만 바꾼다.** 서비스에 저장된 설정(허용 주소, `SUPABASE_URL`, Supabase 키 연결)은 그대로 남는다.
- 이미지는 올렸는데 마지막 배포만 실패했을 때: `--tag v3 --no-build` (다시 빌드하지 않고 배포만)
- 허용할 앱 주소를 바꿀 때: 스크립트 위쪽의 `ALLOWED_ORIGINS`·`ALLOWED_ORIGIN_REGEX`를 고치고 `--origins`
- 지금 서비스: 이미지 **`judge:v8`** + 환경변수 `LAYOUT_MIN=0.46` (2026-11-29, 리비전 judge-00015). 이력: v2 시민 기록 API(#13) → v3 시민 기록 페이지 나누기(#54) → v4 TEST 사진 모으기(#79) → v5 TEST 목록 동시에 읽기(#82) → v6 성공 기록 `/records`(#84) → v7 배치만 판정(#86) → 기준 0.46 (환경변수만, `docs/judge-decisions.md` 15장) → **v8 TEST 기능 삭제(#101)**, TEST 암호 환경변수·비밀 삭제. Supabase 키는 Google Secret Manager의 `supabase-secret-key` (`docs/issue-13-implementation.md`)
  - 기준만 바꾸기: `gcloud run services update judge --region asia-northeast3 --update-env-vars LAYOUT_MIN=0.46` → `/health`의 `layout_min`으로 확인
- 새 비밀 값을 연결할 때: `gcloud run services update judge --update-secrets ENV이름=비밀이름:latest`. 서비스 계정(`…-compute@developer.gserviceaccount.com`)에 그 비밀의 `secretmanager.secretAccessor` 권한이 있어야 한다. 비밀 값은 대화·코드에 쓰지 말고 터미널에서 직접 넣는다
- 윈도우 주의: `gcloud.cmd`는 명령 창을 거치며 `^`를 지워 버린다 (허용 주소의 구분자 `^@^`, 정규식의 `^`). 스크립트는 SDK 안의 파이썬으로 `gcloud.py`를 직접 실행해 이 문제를 피한다. 손으로 칠 때는 PowerShell에서 작은따옴표로 감싼다.

### 왜 Hugging Face가 아니라 Cloud Run인가
- 처음 계획은 Hugging Face Spaces(무료 CPU 서버)였다. 2026-11-25 올리려 하자 **"Docker Space를 무료 CPU에서 돌리려면 PRO 구독(월 약 $9)이 필요하다"**며 거절됐다 (정책 변경).
- 선택지: HF PRO 결제 / **Google Cloud Run** / 내 PC + 터널(PC를 계속 켜 둬야 함) / 메모리 512MB 무료 서버(모델이 들어가지 않아 모델을 줄여야 함) → **Cloud Run 선택**.
- Cloud Run을 고른 이유: 이미 만든 Docker 이미지를 그대로 쓴다. 쓴 만큼만 요금이 나오고 매달 무료 사용량이 있어 우리 규모(판정 수백 번)는 무료 범위다. 서울 지역이라 가깝다.
- 단점: 결제 카드 등록이 필요하다 (예산 알림 설정 권장). 15분 안팎 안 쓰면 잠든다 → 미리 깨우기(2장 3번).

### 배포할 때 주의점

| 주의점 | 내용 | 해결 방향 |
|---|---|---|
| **미션 원본 사진** ✅ 해결 (PR #25) | 원본은 `/data/photos/...`로 보였는데 **개발 서버에서만** 열렸다. `data/photos`(282장, 190MB)는 git에 없어서 배포 앱에서 사진이 깨졌다 (배포처럼 띄워 확인) | 사용 사진 187장(지금은 179장만 게임에 씀, #80)을 긴 변 1600px 이하로 줄여 `public/photos/`에 넣음 (53MB, 17장만 크기 축소·170장은 그대로 재압축, 화질 차이 없음). 주소는 `missionPhotoSrc()`, 라벨링이 바뀌면 `scripts/build_public_photos.py` 다시 실행 |
| **화면 주소 새로고침** | Vercel에서 `/game` 같은 주소를 새로고침하면 404 (배포 후 확인함) | `vercel.json`에 모든 주소를 `index.html`로 보내는 설정 |
| **CORS와 Vercel 미리보기 주소** ✅ | Vercel은 PR마다 미리보기 주소가 따로 생긴다. `ALLOWED_ORIGINS`에 정식 주소만 넣으면 미리보기에서는 판정이 안 된다 | 주소 패턴 `ALLOWED_ORIGIN_REGEX`로 허용. 다른 사이트 주소는 거절되는 것까지 확인 |
| **Vercel 프로젝트 이름** | 허용 주소 패턴이 `olympicpark-photo-quest`로 시작하는 주소다. Vercel이 저장소 이름대로 `olympicpark_photo_quest`(밑줄)를 제안하므로 바꿔야 한다 | 이름 `olympicpark-photo-quest`로 만듦 |
| **HTTPS** ✅ | 휴대폰의 카메라·위치는 HTTPS 주소에서만 동작한다. `http://`인 서버를 HTTPS 앱에서 부르면 브라우저가 막는다 | Vercel·Cloud Run 모두 HTTPS. `localhost`만 예외 |
| **휴대폰 시험** | 배포 전에는 서버와 앱이 내 PC(`localhost`)에만 있어서 휴대폰으로 시험할 수 없었다 | 배포됨 → 위 앱 주소로 시험 |
| **PWA** | 기획은 PWA(홈 화면 설치)지만 아직 설정이 없다 (`vite-plugin-pwa`, 매니페스트 없음). 현장 테스트에는 HTTPS 웹으로 충분 | 기획안 일정상 11/28~29 |

---

## 5. 아직 확인하지 않은 것

- **브라우저에서 직접 눌러 보는 확인.** PR #24의 확인은 앱의 `judge()` 코드를 스크립트로 불러 진짜 서버를 호출한 것이다 (같은 방향 51점 통과, 반대 방향 45점 실패 + 힌트, 없는 미션 문구). 화면에서 사진 선택 → 점수 표시까지는 사람이 확인해야 한다.
- 배포 서버 판정 시간: 깨어 있을 때 1.4~2.5초 (PC에서 큰 PNG 시험 사진을 보낸 시간 포함, 2026-11-25). 앱은 1280px JPEG로 줄여 보내므로 더 짧을 것.
- 배포 서버 판정 결과는 내 PC와 같다: m185 같은 방향 51점 통과, 반대 방향 45점 실패 + 방향 힌트.
- 잠든 서버의 첫 판정 시간: 아직 측정하지 않음.
- 휴대폰(실제 카메라, 실제 GPS)에서의 전체 흐름.
