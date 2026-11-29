# 호야의 공원 모험: 올림픽공원 사진 속 장소 찾기

> 옛 올림픽공원 사진 한 장을 들고, 사진 속 장소를 찾아 **같은 구도로 찍으면** 성공하는 공원 탐험 게임 (웹앱)

2026년도 한국체육산업개발 공공데이터 활용 경진대회 출품작입니다.
한국체육산업개발이 15년간 쌓아 온 **올림픽공원 생태공원 갤러리 사진**을 "여기는 어디일까?" 게임으로 바꾸어, 방문객이 공원을 직접 걸으며 탐험하게 합니다.

- **앱**: https://olympicpark-photo-quest.vercel.app (휴대폰에서 열어 주세요. 위치·카메라를 씁니다)
- **기획안**: [`공공데이터 활용 경진대회 기획안 …(가칭).md`](./공공데이터%20활용%20경진대회%20기획안%20올림픽공원%20사진%20속%20장소%20찾기%20서비스%28가칭%29.md)

### 시연 영상 (47초)

https://github.com/user-attachments/assets/467cb7a2-51fa-434e-9fbd-b7a96884e0be

### 실제 공원에서 작동 테스트 (1분 5초, 2026-11-28)

올림픽공원 백호다리에서 실제로 찍은 화면 녹화입니다. 게임 시작 → 힌트 확인 → 화면의 원본 사진에 맞춰 구도를 잡고 촬영 → **78점 성공(+20코인)** → 시민기록에 올리기까지 이어집니다.

https://github.com/user-attachments/assets/534948c0-fca8-41a5-8aac-89d9be86f514

### 화면

<table>
  <tr>
    <td align="center"><img src="docs/images/readme/04-mission.jpg" width="170" alt="사진 미션: 여기는 어디일까?"><br><b>① 사진 미션</b><br>옛 사진 속 장소는 어디일까?</td>
    <td align="center"><img src="docs/images/readme/05-camera-landscape.jpg" width="520" alt="미션 카메라(가로): 오른쪽 위 원본 사진을 보며 올림픽수영장을 같은 구도로 맞추기"><br><b>② 같은 구도로 찍기</b><br>휴대폰을 가로로 돌려도 OK. 오른쪽 위 원본을 보며 맞추기</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/images/readme/06-result.jpg" width="170" alt="미션 성공: 90점, 올림픽수영장 발견, 20코인"><br><b>③ 성공!</b><br>원본과 내 사진 나란히, 코인 받기</td>
    <td align="center"><img src="docs/images/readme/09-diary-detail.jpg" width="170" alt="사진일기 상세: 올림픽수영장 90점, 원본과 내가 찍은 사진, 시민기록"><br><b>④ 사진일기에 남기기</b><br>장소마다 원본과 내 사진</td>
    <td align="center"><img src="docs/images/readme/10-shop.jpg" width="170" alt="꾸미기 상점: 호야 옷, 공원 장식, 공원 배경"><br><b>⑤ 코인으로 사기</b><br>호야 옷·장식·계절 배경</td>
    <td align="center"><img src="docs/images/readme/11-decorate.jpg" width="170" alt="꾸미기: 봄 배경에 평화의문, 나홀로나무, 벤치, 꽃밭을 놓고 밀짚모자와 조끼를 입은 호야"><br><b>⑥ 내 공원 꾸미기</b><br>장식 배치, 호야 옷 입히기</td>
  </tr>
</table>

<table>
  <tr>
    <td align="center"><img src="docs/images/readme/01-start.jpg" width="120" alt="시작 화면"><br>시작</td>
    <td align="center"><img src="docs/images/readme/02-consent.jpg" width="120" alt="이용 약관 동의"><br>이용 약관 동의</td>
    <td align="center"><img src="docs/images/readme/03-home.jpg" width="120" alt="게임 홈"><br>게임 홈</td>
    <td align="center"><img src="docs/images/readme/08-diary.jpg" width="120" alt="사진일기: 내 장소 앨범"><br>사진일기</td>
    <td align="center"><img src="docs/images/readme/07-mypage.jpg" width="120" alt="마이페이지"><br>마이페이지</td>
  </tr>
</table>

---

## 왜 만들었나

올림픽공원은 9경과 조형물 220여 점 같은 볼거리가 많고, 한국체육산업개발은 2011년부터 공원 사진을 쌓아 왔습니다. 하지만 이 자산은 **보기만 하는 콘텐츠**로 머물러 있습니다.

| 문제 | 이 서비스가 바꾸는 것 |
|---|---|
| 공원 콘텐츠가 사진 소개 위주라 방문객이 **참여할 거리**가 없음 | 기관 사진을 "여기는 어디일까?" 게임으로 바꿔, 사진 한 장을 들고 공원을 **직접 걸으며 탐험**하게 함 |
| 생태공원 갤러리 데이터는 활용신청 **244건**으로, 대관정보(2,761건)에 비해 거의 쓰이지 않음 | 갤러리 사진을 구역·랜드마크별로 라벨링해 **게임 미션 데이터**로 되살림 |
| 방문객이 찍은 사진은 개인 기기와 SNS에 흩어져 **공원 기록으로 남지 않음** | 같은 장소를 같은 구도로 찍은 사진을 **시민 기록**으로 모아, 시기별 공원의 변화를 보여 주는 데이터로 쌓음 |

활용신청 수는 공공데이터포털 기준 (2026.11.18.). 자세한 배경은 기획안 2장에 있습니다.

---

## 어떻게 노나요

```
시작 → 이용 약관 동의(위치·카메라) → 첫 방문 가이드(호야와 함께 둘러보기, 마치면 10코인)
      → 게임 홈 ── 탐험 시작 ──▶ 사진 미션 "여기는 어디일까?"
                                                              │  힌트(구역 지도·내 위치·장소 이름) · 다른 사진(1코인)
                                                              ▼
                                                     앱 안 카메라로 같은 구도 촬영 (1·2·3배 줌)
                                                              ▼
                                              판정 서버가 원본과 비교해 성공 여부 판정
                                                              ▼
                              성공: 탐험 코인 20 + 사진일기 저장 + 시민 기록 공유(선택)
                              실패: 호야가 다시 찍는 방법을 알려 줌 → 다시 찍기
```

| 화면 | 하는 일 |
|---|---|
| 첫 방문 가이드 | 호야가 홈 → 사진 미션 → 상점 → 꾸미기 → 사진일기를 실제 화면에서 한 문장씩 안내. 마치면 방문 기념 10코인 |
| 게임 홈 | 탐험가 칭호, 내 장소 n / 전체, 오늘의 사진 미션, 탐험 시작 |
| 사진 미션 · 카메라 · 결과 | 원본 사진 보기 → 앱 안 카메라로 촬영(줌, 가로 화면 가능) → 판정 → 코인 받기 |
| 사진일기 | 찾은 장소 앨범, 원본과 내 사진 나란히, 같은 장소의 시민 기록 |
| 상점 · 꾸미기 | 탐험 코인으로 호야 옷·공원 장식·계절 배경 구매, 호야 옷 입히기, 내 공원 꾸미기 |
| 마이페이지 | 칭호(입문~전설 6단계), 탐험 요약, 달력, 날짜별 기록, 탐험 가이드 다시 보기 |

**탐험 코인**: 미션 성공 20코인(같은 미션은 처음 성공할 때 한 번), 첫 방문 가이드를 마치면 10코인, `다른 사진`으로 넘기기 1코인. 상점 물건은 20~100코인 ([`docs/coins.md`](docs/coins.md)).

자세한 화면 설계와 결정 사항은 [`docs/ui-design.md`](docs/ui-design.md)에 있습니다.

---

## 판정은 어떻게 하나

원본은 2011년부터 찍은 사진이라 계절(눈·꽃·단풍)과 세월이 지금과 다릅니다. 그래서 "겉모습이 비슷한가"가 아니라 **화면 배치(구도)가 같은가**만 봅니다.

- 두 사진을 AI 이미지 모델(DINOv2)로 16×16칸으로 나눠, 칸마다 원본의 같은 자리 근처에 같은 것이 있는지 비교합니다.
- 배치 점수 **0.46 이상이면 성공** (화면 점수 50점 이상). 실패하면 "같은 방향을 보고", "서 있는 위치를 옮겨" 같은 힌트를 줍니다.
- 기준은 2026-11-28 공원에서 직접 찍은 사진 114장(14개 미션)으로 맞췄습니다: 정답 각도 88% 통과, 다른 곳에서 찍으면 약 5%만 통과.
- 자세한 결정과 실험: [`docs/judge-decisions.md`](docs/judge-decisions.md)

---

## 구조

```
휴대폰 브라우저 (React 웹앱, Vercel)
 ├─ 사진일기·코인·칭호·꾸미기 ── 휴대폰 안에 저장 (IndexedDB, localStorage). 로그인 없음
 ├─ POST /judge ──────────────▶ 판정 서버 (FastAPI, Google Cloud Run)
 │                                 원본 사진과 비교해 결과·힌트를 돌려줌
 ├─ 시민 기록 공유·조회 ──────▶ 같은 서버 ──▶ Supabase (공개: 같은 장소의 시민 사진)
 └─ 성공 기록 보관 ───────────▶ 같은 서버 ──▶ Supabase (비공개: 성공 사진 + 찍은 위치)
```

**서버에 저장하는 것** (그 밖의 기록은 모두 휴대폰 안에만 있음)

| 무엇 | 언제 | 누가 볼 수 있나 |
|---|---|---|
| 시민 기록 사진 | 결과 화면에서 `기록으로 남기기`를 고른 사진만 | 같은 장소를 찾은 다른 방문객 (위치는 공유하지 않음) |
| 성공 기록 (사진 + 찍은 위치 + 미션·점수·시각) | 이용 약관 동의에서 **사진·위치 보관(선택)**에 동의한 사람만 | 팀만 (비공개, 판정 개선·운영 통계용) |

- 이름, 기기 번호처럼 사람을 알아볼 수 있는 값은 받지 않고, 사진 속 촬영 정보(EXIF)는 지운 뒤 저장합니다.
- 판정에 쓴 사진은 판정이 끝나면 버립니다. 동의한 경우에만 위 성공 기록으로 따로 보관합니다.

| 부분 | 기술 | 위치 |
|---|---|---|
| 웹앱 | React 19, React Router, Vite, Tailwind CSS 4 | `src/` |
| 판정 서버 | Python 3.13, FastAPI | `server/` |
| 시민 기록·성공 기록 | Supabase (Postgres + Storage) | `server/shared_photos.py`, `server/success_records.py`, `supabase/` |
| 배포 | Vercel (앱), Google Cloud Run (서버) | `vercel.json`, `server/deploy_cloudrun.py` |

- 앱과 서버 연결, 배포: [`docs/judge-connect.md`](docs/judge-connect.md)

---

## 활용 데이터

| 데이터 | 제공 기관 | 출처 | 형태 |
|---|---|---|---|
| 한국체육산업개발(주)_올림픽공원 생태공원 갤러리 | 한국체육산업개발(주) | [올림픽공원 누리집 생태공원 갤러리](https://www.ksponco.or.kr/olympicpark/gallery.es?mid=a20404000000&bid=0024), [공공데이터포털](https://www.data.go.kr) (문화공공데이터광장 연계 오픈API) | 사진 원본 + 제목·설명 |

**어떻게 가공했나** (게시물 268건, 사진 282장 → 게임용 **170장**)
1. **수집**: 게시물별 사진 원본, 제목·설명, 촬영일(EXIF)을 받음 (`scripts/collect_gallery.py`)
2. **라벨링**: 사진에 위치 정보(GPS)가 없어서, 팀원이 설명 속 장소명과 사진 속 랜드마크를 보고 **구역(A~K 11개)**과 랜드마크를 배정함 (`tools/labeler`)
3. **선별**: 인물이 식별되는 사진, 장소를 특정할 수 없는 사진, 근접 촬영 사진은 제외. 공원에서 직접 써 본 뒤 지금 풍경과 맞출 수 없는 사진(눈 덮인 겨울 등)도 제외
4. **계절 분류**: 촬영일로 연도와 계절을 나눔
5. **미션 데이터**: 사진별 구역·랜드마크·설명·촬영일·계절·사용 여부 → `data/missions.json`, 웹용 사진 → `public/photos/`

**어디에 쓰나**

| 기능 | 쓰는 데이터 |
|---|---|
| 사진 미션 "여기는 어디일까?" | 원본 사진. 같은 구역이 연달아 나오지 않게 구역으로 고름 |
| 힌트 보기 | 구역(지도 위 표시)과 장소 이름, 같은 지도에 내 위치 |
| 판정 | 원본 사진과 방문객이 찍은 사진을 비교 |
| 결과·사진일기 | 원본과 내 사진을 나란히, 원본 사진 설명 |
| 시민 기록 | 같은 장소를 같은 구도로 다시 찍은 시민 사진을 모음 → 시기별 경관 비교 자료 |

- 자세한 과정: [`docs/data-pipeline.md`](docs/data-pipeline.md), 라벨링 기준: [`docs/labeling-guide.md`](docs/labeling-guide.md)

---

## 직접 실행하기

### 앱만 (가짜 판정)

```bash
npm install
npm run dev          # http://localhost:5173
```

판정 서버 주소(`VITE_JUDGE_URL`)가 없으면 **가짜 판정**(무작위 결과)으로 동작해서, 서버 없이도 모든 화면을 볼 수 있습니다.
위치 권한은 `localhost`나 HTTPS에서만 동작합니다.

### 진짜 판정까지

```bash
# 1. 판정 서버 (Python 3.13)
python -m venv server/.venv
server/.venv/Scripts/pip install -r server/requirements.txt     # macOS·Linux: server/.venv/bin/pip
set ALLOWED_ORIGINS=http://localhost:5173                        # macOS·Linux: export
server/.venv/Scripts/python -m uvicorn app:app --app-dir server --port 8000

# 2. 설정 파일: 견본을 복사해서 값 채우기
cp .env.example .env.local        # Windows: copy .env.example .env.local
#    .env.local 안에서 VITE_JUDGE_URL=http://localhost:8000

# 3. 앱 다시 켜기
npm run dev
```

필요한 설정값 이름과 설명은 [`.env.example`](.env.example)에 있습니다. 진짜 값은 `.env.local`에만 넣고 git에 올리지 않습니다.
시민 기록 기능까지 쓰려면 서버에 `SUPABASE_URL`, `SUPABASE_SECRET_KEY` 환경변수가 필요합니다 (팀 내부 값).

### 확인

```bash
node --test tests/*.test.mjs    # 테스트
npm run lint                    # 린트 (oxlint)
npm run build                   # 배포용 빌드 → dist/
```

---

## 실제로 써 보고 바꾼 점

2026-11-28 팀장이 올림픽공원에서 앱을 직접 쓰며 사진을 모은 뒤 바꾼 것입니다 ([`docs/field-feedback.md`](docs/field-feedback.md)).

| 현장에서 느낀 점 | 바꾼 것 |
|---|---|
| 제대로 찍어도 3장 중 1장이 떨어짐 | 판정 기준 0.50 → 0.46 (정답 통과 67% → 88%) |
| 지금 풍경과 맞출 수 없는 미션 사진이 있음 | 미션 9장 제외 (179 → 170) |
| 멀리서 당겨 찍은 원본 구도를 맞추기 어려움 | 카메라 줌 (1·2·3 버튼, 두 손가락 벌리기) |

---

## 향후 계획

| 계획 | 내용 |
|---|---|
| 선택형 로그인 | 지금은 로그인 없이 기록을 휴대폰에만 저장해, 브라우저 기록을 지우거나 폰을 바꾸면 사라짐. 원하는 사람만 로그인해 기록을 이어 가게 함 |
| 앱처럼 설치 | 홈 화면에 추가해 앱처럼 쓰는 PWA, 이후 앱스토어 출시 검토 |
| 장소 해설 확장 | 올림픽공원 **수목정보**·**장미광장** 공공데이터로 찾은 장소의 나무·꽃 해설을 더함 |
| 기관에 데이터 환원 | 사진의 구역·계절 분류 결과와, 시민 기록으로 모인 시기별 경관 비교 자료를 기관에 제공함 |

---

## 팀

| 이름 | GitHub | 맡은 일 |
|---|---|---|
| 전용제 | [@yongjejeon](https://github.com/yongjejeon) | 기획안, 사진 데이터 수집·라벨링 도구, 판정 서버 설계·실험·배포, 앱↔서버 연결, 공통 디자인 기반, 사진 미션 → 카메라 → 결과(카메라 줌), 탐험 코인, 현장 테스트와 판정 기준 재조정 |
| 양경모 | [@kae-mi](https://github.com/kae-mi) | 사진일기(장소 앨범·시민기록 수첩), 시민 기록 저장·조회 API(Supabase), 상점, 공원 장식 자유 배치·계절 배경 연동, 첫 방문 탐험 가이드 |
| 서승준 | [@HTML-is-a-programming-language](https://github.com/HTML-is-a-programming-language) | 초기 장소 찾기(미션 카드·위치 저장), 시민 기록 공유 동의, 마이페이지(요약·달력·기록), 꾸미기(홈 배치·캐릭터 착용), 계절별 공원 배경 |
| 홍수진 | [@hongsujin2eeZyo](https://github.com/hongsujin2eeZyo) | Figma UI 디자인과 화면 흐름(워크플로우) 설계, 시작 화면·이용 약관 동의, 게임 홈, 디자인 색상 정리, 홈 움직임·위치 권한 다시 요청, 탐험가 칭호, 사진 오류 안내, README |

사진 라벨링(구역·랜드마크 배정)은 네 명이 나눠서 했습니다.

---

## 폴더

```
src/
  pages/            화면 (홈, 사진 미션, 카메라, 결과, 사진일기, 상점, 꾸미기, 마이페이지 …)
  components/game/  공통 게임 부품 (버튼, 칩, 게임 창, 탭바, 아이콘 …)
  components/gate/  시작 화면, 이용 약관 동의, 첫 방문 가이드
  components/mission/ 힌트 팝업, 판정 중 화면, 코인 날아가기 …
  lib/              화면이 아닌 로직 (판정 API, 사진일기, 코인, 칭호, 미션 고르기 …)
  assets/           그림 (호야, 아이콘, 배경)
server/             판정 서버 + 시민 기록·성공 기록 API
data/               미션 목록 (missions.json), 라벨링 파트
public/photos/      미션 원본 사진 (웹용 크기)
scripts/            사진 수집·분할·병합·웹용 변환
tools/labeler/      라벨링 도구 (로컬 웹)
supabase/           시민 기록 테이블 마이그레이션
tests/              테스트 (node:test)
docs/               설계·결정·구현 기록
```

---

## 문서

| 문서 | 내용 |
|---|---|
| [`docs/ui-design.md`](docs/ui-design.md) | 화면 설계, 흐름, 정한 것과 남은 질문 |
| [`docs/ui-figma.md`](docs/ui-figma.md) | Figma 디자인 값 (색, 글꼴, 크기, 그림 파일) |
| [`docs/mission-flow.md`](docs/mission-flow.md) | 사진 미션 → 카메라 → 결과 흐름 |
| [`docs/judge-connect.md`](docs/judge-connect.md) | 앱 ↔ 판정 서버 연결, 배포 |
| [`docs/judge-decisions.md`](docs/judge-decisions.md) | 판정 방법·기준을 정한 이유와 실험 숫자 |
| [`docs/field-feedback.md`](docs/field-feedback.md) | 실제 공원에서 써 보고 바꾼 점 |
| [`docs/fix-log.md`](docs/fix-log.md) | 고친 문제와 이유 |
| [`docs/coins.md`](docs/coins.md) | 탐험 코인 규칙 |
| [`docs/data-pipeline.md`](docs/data-pipeline.md) | 사진 데이터 구축 과정 |
| `docs/issue-*-implementation.md` | 이슈별 구현 기록 |

---

## 출처와 라이선스

- **코드**: 2026년도 한국체육산업개발 공공데이터 활용 경진대회 출품작입니다. 저작권은 팀에 있으며, **허락 없이 복사·배포·사용할 수 없습니다**.
- **사진**: 한국체육산업개발(주) 올림픽공원 생태공원 갤러리 (공공누리 제2유형: 출처표시 + 상업적 이용금지). 코드와 별개로 이 조건을 따릅니다.
- 기획 배경의 숫자: 공공데이터포털 활용신청 수 (2026.11.18.), [내 손안에 서울](https://mediahub.seoul.go.kr/archives/1504409) (조형물 220여 점)
