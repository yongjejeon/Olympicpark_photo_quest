# 탐험 코인 (H)

> 미션에 성공하면 받고, 상점에서 쓰는 코인. **휴대폰 안에만 저장**하고 서버는 없다.
> 코드: `src/lib/coins.js` (저장·계산), `src/lib/useCoins.js` (화면용 훅), `src/pages/CoinsPage.jsx` (내역 화면 `/coins`)
> 화면 설계: `docs/ui-design.md` 4.8 · Figma '탐험 코인 / 내역'
>
> 작성: 2026-11-25

---

## 1. 다른 화면에서 쓰는 법

| 하고 싶은 것 | 쓰는 것 | 누가 |
|---|---|---|
| 보유 코인 보여주기 | `<CoinChip />` (위 오른쪽 칩, 누르면 `/coins`) 또는 `const coins = useCoins()` | 모든 화면 |
| 성공 화면의 "받은 탐험 코인"에 보여줄 숫자 | `previewMissionCoins(missionId, score)` → 이미 받은 미션이면 0 | F 결과 화면 |
| 미션 성공 코인 넣기 (결과 화면이 **자동으로**, 버튼 없음) | `earnMissionCoins({ missionId, score, label })` → `{ earned, balance, alreadyEarned }` | F 결과 화면 (`docs/mission-flow.md`) |
| 상품 구매 | `await purchaseItem(id)` → 상품 가격을 차감하고 `{ balance }` 반환 | I 상점 |
| 내역 목록 | `getCoinHistory()` (최신순) | 내역 화면, K 마이페이지 |
| 첫 방문 기념 코인 | `grantWelcomeCoins()` → `{ earned, balance }` (이미 받았으면 earned 0) | 게임 홈 (`WelcomeCoins`) |
| '다른 사진' 1코인 쓰기 | `spendSkipCoins()` → `{ balance }`, 모자라면 에러 | D 사진 미션 |
| 테스트·이벤트용으로 코인 넣기 | `earnCoins({ amount, label })` | 테스트 |

```jsx
import { earnMissionCoins, previewMissionCoins } from '../lib/coins.js'

const reward = previewMissionCoins(mission.id, verdict.score)      // 10 (이미 받았으면 0) → "받은 탐험 코인 +10"
// 버튼 없이 자동으로 넣는다. 결과 화면은 코인이 칩으로 날아가 닿을 때 부른다 (src/pages/MissionResultPage.jsx)
earnMissionCoins({ missionId: mission.id, score: verdict.score, label: `${mission.title} 사진 미션` })
```

```jsx
import { purchaseItem } from '../lib/items.js'

try {
  await purchaseItem('peace-gate')
} catch (error) {
  setMessage(error.message)   // "코인이 부족해요. 10코인이 더 필요해요."
}
```

- 받기·쓰기를 하면 화면의 코인 숫자(`CoinChip`, `useCoins`)가 **저절로 바뀐다**. 따로 새로고침할 필요 없다.
- 상점은 상품 ID만 전달한다. `purchaseItem`이 중복 구매를 확인한 뒤 `spendCoins`로 구매 한 건을 기록한다. 이 내역으로 잔액과 꾸미기 보유 목록을 함께 갱신한다. [상점 구현 기록](issue-38-implementation.md)

---

## 2. 규칙

| 규칙 | 지금 값 | 상태 |
|---|---|---|
| 시작 코인 | **0** | 정함 (2026-11-25) |
| 미션 성공 코인 | **고정 20코인** (점수와 상관없음, `MISSION_REWARD`) | 정함 (2026-11-26 회의. 처음 10코인으로 정했다가 같은 날 20으로. 그전에는 임시로 점수 = 코인) |
| 첫 방문 기념 | **10코인**, 이 휴대폰·브라우저에서 한 번 (`WELCOME_COINS`). 홈에 처음 들어오면 "방문 기념 10코인!" 팝업. 내역 이름 "첫 방문 기념" (`reason: 'welcome'`로 받았는지 확인) | 정함 (2026-11-26 회의). 브라우저 데이터를 지우면 다시 받는다 (코인 전체가 지워지므로 같은 셈) |
| '다른 사진' | **1코인** (`SKIP_COST`). 누르면 "다른 사진으로 넘어갈까요?" 예/아니오. 코인이 없으면 `예`가 꺼지고 "코인이 부족해요". 내역 이름 "다른 사진 보기" (`reason: 'skip'`, 상품이 아니라 `itemId` 없음) | 정함 (2026-11-26 회의: 실수로 누르거나 마구 넘기지 않게) |
| 같은 장소를 다시 성공하면 | **처음 성공할 때만** 코인 | ⚠ **임시.** `REWARD_FIRST_SUCCESS_ONLY` 한 줄로 바꾼다. 처음만 주는 이유: 같은 곳을 반복해서 찍어 코인을 무한히 모으는 것을 막기 위해 |
| 코인이 모자랄 때 구매 | 쓰지 않고 "코인이 부족해요. n코인이 더 필요해요." | 정함 |
| 같은 결과 화면에서 두 번 넣으려 함 (뒤로 가기 등) | 한 번만 받는다 | 정함 |

---

## 3. 저장 방식과 그 이유

- **어디에**: 브라우저 `localStorage`의 `photoquest.coins` 한 칸. 사진일기(IndexedDB)와 따로 둔다.
- **무엇을**: **내역만** 저장한다 (`{ type: 'earn' | 'spend', amount, label, missionId | itemId, createdAt }`). 보유 코인은 내역을 더해서 구한다.
  - 잔액을 따로 저장하면 잔액과 내역이 어긋날 수 있다. 내역만 있으면 항상 맞다.
- **왜 localStorage**: 숫자 몇 개와 짧은 목록이라 작고, 바로 읽을 수 있어 화면 위 칩에 기다림 없이 보여줄 수 있다. 사진처럼 큰 데이터는 IndexedDB(사진일기)를 쓴다.
- **한계** (사진일기와 같음)
  - 기기·브라우저마다 따로다. 다른 휴대폰이나 다른 브라우저에서는 0부터 시작한다.
  - 브라우저 데이터를 지우면 사라진다.
  - 서버가 없어서 사용자가 마음먹으면 값을 고칠 수 있다. 대회용 게임이라 받아들인다.
  - 저장소를 쓸 수 없는 환경(일부 시크릿 모드)에서는 받기·쓰기가 "코인을 저장하지 못했어요" 에러가 난다.
