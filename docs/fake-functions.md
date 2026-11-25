# 가짜 함수와 더미 데이터 사용법

> 서버와 저장 기능이 완성되기 전에도 각자 화면을 만들 수 있도록 넣어 둔 **가짜 함수**와 **더미 데이터** 안내.
> 화면을 만드는 사람은 "2. 화면에서 쓰는 법"을, 함수를 실제로 구현하는 사람은 "4. 진짜 함수로 바꾸기"를 보면 된다.

---

## 1. 한눈에 보기

모든 화면은 아래 두 파일의 함수만 부른다. 지금은 가짜 값을 돌려주고, 담당자가 **안쪽만** 실제 구현으로 바꾼다.
함수 이름, 받는 값, 돌려주는 값은 바꾸지 않는다. 그래서 화면 코드는 나중에 고칠 필요가 없다.

| 파일 | 함수 | 돌려주는 값 | 가짜 동작 | 실제 구현 |
|---|---|---|---|---|
| `src/lib/api.js` | `judge(mission, photoBlob)` | `{ score, passed, hint }` | 0.8초 뒤 0~100점 무작위, 50점 이상 성공, 실패면 `hint` | 개발 2 (#7) |
| | `sharePhoto(missionId, photoBlob)` | `{ photoUrl }` | 서버 대신 메모리에 추가 | 개발 2 (#13) |
| | `getCommunityPhotos(missionId)` | `[{ photoUrl, createdAt }]` | 더미 + 이번에 공유한 사진, 최신순 최대 20개 | 개발 2 (#13) |
| `src/lib/records.js` | `saveDiary(entry)` | 저장된 항목의 `id` | 메모리에 저장, **위치 없으면 에러** | 개발 3 (#6 이슈 1) |
| | `updateDiaryShared(id, shared)` | 없음 | 일기 항목의 `shared` 변경 | 개발 3 (#6 이슈 1) |
| | `getDiary()` | `[DiaryEntry]` 최신순 | 더미 6개 + 저장한 항목 | 개발 3 (#6 이슈 1) |
| | `getSuccessCount()` | 숫자 | 서로 다른 `missionId` 개수 | 개발 3 (#6 이슈 1) |
| | `photoSrc(photo)` | `<img src>`용 주소 | Blob이면 임시 주소, 문자열이면 그대로 | 바꿀 필요 없음 |

모든 함수는 `async`라서 `await`로 부른다 (`photoSrc`만 예외).

> ⚠ 가짜 버전은 **메모리에만** 저장한다. 새로고침하면 더미 데이터 상태로 돌아간다. 저장이 유지되는지는 진짜 함수로 바꾼 뒤에 확인한다.

---

## 2. 화면에서 쓰는 법

### 2.1 장소 찾기: 촬영 → 판정 → 저장 → 공유 (개발 1, #4 · 공유 질문 #14)

```jsx
import { judge, sharePhoto } from '../lib/api.js'
import { saveDiary, updateDiaryShared } from '../lib/records.js'

// 위치 받기: 동의하지 않거나 못 잡으면 reject → 촬영하지 않고 안내
function getLocation() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 10000 },
    )
  })
}

// 촬영 버튼을 눌렀을 때
async function onCapture(mission, photoBlob) {
  let location
  try {
    location = await getLocation()
  } catch {
    alert('위치 권한을 허용해야 사진을 찍을 수 있어요')
    return
  }

  const { score, passed } = await judge(mission, photoBlob)
  if (!passed) return { score, passed } // 실패: 일기 저장 안 함, 공유 질문 안 함

  const diaryId = await saveDiary({
    missionId: mission.id,
    myPhoto: photoBlob,
    score,
    shared: false,
    location,
    capturedAt: new Date().toISOString(),
  })
  return { score, passed, diaryId } // 성공 화면에서 공유 질문을 띄울 때 diaryId를 넘긴다
}

// 성공 화면에서 [네, 남길게요]를 눌렀을 때
async function onShare(missionId, photoBlob, diaryId) {
  await sharePhoto(missionId, photoBlob)
  await updateDiaryShared(diaryId, true)
}
// [아니요]를 누르면 아무 함수도 부르지 않는다
```

- 위치는 HTTPS 주소나 `localhost`에서만 받을 수 있다. 휴대폰에서 PC의 IP 주소(`http://192.168...`)로 접속하면 위치 요청이 막힌다.
- 가짜 `judge`는 점수가 무작위라 성공과 실패 화면을 둘 다 보려면 몇 번 눌러 보면 된다.

### 2.2 사진 일기 화면 (개발 3, #6 이슈 2)

```jsx
import { useEffect, useState } from 'react'
import { getDiary, photoSrc } from '../lib/records.js'

export default function DiaryPage() {
  const [entries, setEntries] = useState([])

  useEffect(() => {
    getDiary().then(setEntries)
  }, [])

  return entries.map((e) => (
    <img key={e.id} src={photoSrc(e.myPhoto)} alt="" />
  ))
}
```

- **사진은 항상 `photoSrc(e.myPhoto)`로 넣는다.** 더미는 이미지 주소, 실제 저장은 Blob이라서 바로 `src`에 넣으면 실제 버전에서 깨진다.
- **날짜별로 묶을 때는 한국 시간 기준 날짜를 쓴다.** `capturedAt.slice(0, 10)`은 저장된 형식에 따라 UTC 날짜가 나올 수 있다(밤 9시 이후 사진이 다음 날로 묶임).
  ```js
  const day = new Date(e.capturedAt).toLocaleDateString('sv-SE') // "2026-11-23"
  ```
- 원본 사진, 장소명, 원본 촬영일은 일기에 없다. `missionId`로 `data/missions.json`에서 찾는다 (2.5 참고).

### 2.3 이 장소의 시민 기록 (개발 3, #6 이슈 4)

```jsx
import { getCommunityPhotos } from '../lib/api.js'

const photos = await getCommunityPhotos('m003') // [{ photoUrl, createdAt }, ...] 최신순
```

- 더미 데이터에서 사진이 있는 미션: `m003` 3장, `m043` 2장, `m195` 1장
- 그 외 미션(예: `m019`)은 0장이라 빈 화면 문구("아직 남겨진 기록이 없어요...")를 시험할 수 있다.

### 2.4 찾은 장소 수 (~~스탬프 #9~~)

스탬프는 없앴다 (2026-11-25, `docs/ui-design.md`). `getSuccessCount()`는 "내 장소 n / 187"의 n으로 쓴다.

```jsx
import { getSuccessCount } from '../lib/records.js'

const found = await getSuccessCount() // 서로 다른 장소 수 (같은 장소 두 번 성공해도 1)
```

- 같은 미션을 여러 번 성공해도 1번만 센다. 더미 데이터에 `m003`이 두 번 있어서 일기는 6개, 성공 횟수는 5다.
- 0개, 10개 화면을 보려면 잠깐 `const count = 0`처럼 바꿔서 확인하고, 커밋 전에 되돌린다.

### 2.5 미션 데이터와 원본 사진

```jsx
import missions from '../../data/missions.json'
import { missionPhotoSrc } from '../lib/missionPhotos.js'

const playable = missions.filter((m) => m.status === 'confirmed' && m.zone)
const mission = missions.find((m) => m.id === 'm003')
const originalSrc = missionPhotoSrc(mission.photo) // "/photos/m003.jpg"
```

- 앱에 보이는 원본 사진은 `public/photos/`에 있다 (사용 사진 187장, 긴 변 1600px, 약 54MB, git에 포함). **개발 서버와 배포 앱 모두** 같은 주소로 열린다.
- 라벨링이 바뀌어 사용 사진이 달라지면 `python scripts/build_public_photos.py`를 다시 실행한다.
- 원본 크기 사진(`data/photos/`, 282장 190MB)은 git에 없고 각자 PC에만 있다. 판정 기준 데이터를 만들 때(`server/precompute.py`)와 위 스크립트를 돌릴 때만 필요하다. 없으면 `python scripts/collect_gallery.py --photos-only`로 받는다.
- 주소는 직접 만들지 말고 `missionPhotoSrc()`를 쓴다. 사진 위치가 바뀌어도 이 함수만 고치면 된다.
- ⚠ 라벨링 결과가 아직 `missions.json`에 합쳐지지 않으면 `confirmed` 사진이 0장이다. 팀장이 `python scripts/merge_parts.py --write`를 실행해야 한다.
- 게임 중에는 `title`, `description`을 보여주지 않는다 (장소명이 들어 있음, #4).

---

## 3. 더미 데이터

| 파일 | 내용 |
|---|---|
| `src/mocks/diaryEntries.json` | 사진 일기 6개. 날짜 3일(11/21~23), 공유 O/X 섞임, `m003` 두 번 성공 |
| `src/mocks/communityPhotos.json` | 시민 기록 6개 (`m003` 3, `m043` 2, `m195` 1) |
| `public/mock/diary/d001~d006.jpg` | "내가 찍은 사진" (원본을 살짝 자르고 밝기를 바꾼 가짜 사진, 긴 변 800px) |
| `public/mock/community/c001~c003.jpg` | 시민 기록 사진 (같은 방식) |

- 사진 주소는 `/mock/diary/d001.jpg`처럼 쓴다 (`public/`은 주소에서 빠짐).
- 더미 사진은 원본을 자른 것이라 실제 재촬영보다 원본과 훨씬 비슷하다. **판정 기준 점수를 정하는 데 쓰지 않는다** (#7).

사진 일기 항목 형식:

```json
{
  "id": "d001",
  "missionId": "m003",
  "myPhoto": "/mock/diary/d001.jpg",
  "score": 84,
  "shared": true,
  "location": { "lat": 37.51772, "lng": 127.11921 },
  "capturedAt": "2026-11-21T14:12:05+09:00"
}
```

`location`은 필수다. 위치는 기기에만 저장하고 서버로 보내지 않는다.

---

## 4. 진짜 함수로 바꾸기

### 4.1 규칙

1. **같은 파일, 같은 함수의 안쪽만 바꾼다.** 함수 이름, 받는 값, 돌려주는 값의 형식은 그대로 둔다.
2. 형식을 꼭 바꿔야 하면 먼저 팀에 말하고 #6의 "연결 함수" 목록을 고친다.
3. 다 바꾸면 그 함수의 더미 import(`../mocks/...`)와 `FAKE_PASS_SCORE` 같은 가짜 전용 코드를 지운다.
4. 서버 주소는 코드에 직접 쓰지 않고 `.env`의 `VITE_API_URL`로 둔다 (`import.meta.env.VITE_API_URL`). Supabase 키는 프론트에 두지 않는다.

### 4.2 언제, 누가

| 함수 | 담당 | 바꾸는 시점 |
|---|---|---|
| `saveDiary`, `getDiary`, `getSuccessCount`, `updateDiaryShared` | 개발 3 (#6 이슈 1) | IndexedDB 구현 완료 시 (11/24~25) |
| `judge` | 개발 2 (#7) | ✅ 교체됨 (PR #24). `VITE_JUDGE_URL`이 있으면 진짜 서버 (배포: Cloud Run, docs/judge-connect.md 4장) |
| `sharePhoto`, `getCommunityPhotos` | 개발 2 (#13) | 공유 API를 배포한 뒤 |

**11/26(목) 기능 연결까지 전부 진짜 함수로 바뀌어 있어야 한다.** 11/27 현장 테스트를 가짜 함수로 하면 안 된다.

### 4.3 바꾼 뒤 확인할 것

| 함수 | 확인 |
|---|---|
| `saveDiary` | 위치 없는 항목은 저장되지 않고 에러가 난다 |
| `saveDiary` / `getDiary` | 저장 후 **새로고침해도** 일기가 남아 있다 |
| `getSuccessCount` | 같은 미션을 두 번 저장해도 1만 늘어난다 |
| `updateDiaryShared` | 새로고침 후에도 `shared` 값이 유지된다 |
| `judge` | 휴대폰에서 실제 배포 서버로 `{ score, passed }`를 받는다 |
| `sharePhoto` | 공유한 사진이 `getCommunityPhotos`에 바로 나온다 |
| `sharePhoto` | [아니요]를 누르면 네트워크 탭에 서버 요청이 없다 |

---

## 5. 관련 이슈

- #4 장소 찾기: 미션 사진 카드 + 촬영·위치 저장
- #6 사진 기록: 사진 일기 저장·화면, 시민 기록 화면 (연결 함수 약속)
- #7 판정 서버: 장면 유사도(DINOv2) + 구도 일치(특징점 매칭)
- ~~#9 스탬프~~ (없앰)
- #13 공유 API: 시민 기록 사진 저장·조회 (Supabase)
- #14 성공 후 공유 질문
