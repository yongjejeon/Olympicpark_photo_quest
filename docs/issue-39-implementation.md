# 이슈 #39 구현 기록 — J. 꾸미기 (홈 배치·캐릭터 착용)

- 관련 이슈: [#39](https://github.com/yongjejeon/Olympicpark_photo_quest/issues/39)
- 상점: [#38](https://github.com/yongjejeon/Olympicpark_photo_quest/issues/38)
- 게임 홈: [#36](https://github.com/yongjejeon/Olympicpark_photo_quest/issues/36), [PR #46](https://github.com/yongjejeon/Olympicpark_photo_quest/pull/46)
- 참고: [ui-design.md 4.10](./ui-design.md), [ui-figma.md 6장](./ui-figma.md), [와이어프레임](./images/ui/wf-customize.png), [완성 시안](./images/ui/final-all-screens.png)
- 작성일: 2026-11-25
- 초기 작업 기준: 병합된 #40 작업 커밋 fb86dca. #46, #48, #49, #50이 병합된 원격 main(e414b705)을 확인했고, 최신 HomePage에 적용할 최소 변경 패치를 준비했다. 최신 main에서의 최종 통합 검증은 PR 생성 전 재실행한다.

## 1. 구현 범위

아래는 #39 당시의 4칸 배치 구현 기록이다. #91에서 도입한 자유 배치와 현재 조작법은 [화면 설계 4.10](ui-design.md#park-decoration)에서 확인할 수 있다.

| 파일 | 역할 |
| --- | --- |
| `src/pages/DecoratePage.jsx` | 홈/캐릭터 전환, 보유 아이템, 슬롯 배치, 착용, 해제, 저장, 상점 안내 |
| `src/components/game/CustomizationPreview.jsx` | 공원 미리보기, 공통 슬롯, 캐릭터 착용 미리보기, 아이템 카드 |
| `src/components/game/HomeDecorations.jsx` | 저장된 장식을 실제 게임 홈에 표시 |
| `src/lib/customization.js` | 상태 형식, 유효성 검증, 배치/착용 및 localStorage 저장 |
| `src/lib/customizationInventory.js` | #38 상점의 보유 목록 조회·구독 함수를 꾸미기에 제공 |
| `src/lib/useCustomization.js` | 보유 목록/저장 상태 갱신 구독 훅 |
| `src/pages/HomePage.jsx` | 기존 임시 홈에 HomeDecorations 연결 |
| `src/App.jsx` | /decorate 경로를 실제 화면에 연결 |
| `tests/customization.test.mjs` | 단위 테스트 및 코인 내역 연동 테스트 8개 |
| `tests/customization.browser.mjs` | 임시 Chrome 프로필에서 실제 UI 흐름 검증 |

## 2. 화면과 조작 규칙

- 위쪽 홈/캐릭터 탭, 오른쪽 저장 버튼.
- 홈: 4개 고정 슬롯(좌상, 우상, 좌하, 우하). 개수와 좌표는 명세에 정해지지 않아 초기 설계값으로 선정했다. 홈 개편 담당자와 최종 확정해야 한다.
- 데스크톱에서는 드래그 앤 드롭, 휴대폰에서는 아이템 선택 후 슬롯을 누르는 조작도 제공한다. 실제 휴대폰 손가락 드래그는 별도로 구현하지 않았다.
- 이미 배치한 아이템은 빗금 및 배치 중 문구. 같은 아이템을 다른 슬롯에 놓으면 이동한다. 한 슬롯에 새 아이템을 놓으면 기존 것은 보유 목록에 남고 배치만 해제된다. 슬롯의 × 버튼으로 배치를 해제한다.
- 캐릭터: 모자/옷/소품마다 한 개씩 착용. 같은 아이템을 다시 누르거나 착용 해제로 해제한다.
- 미리보기는 초안이다. 저장하기 전에는 실제 게임 홈 및 저장소에 반영되지 않는다.
- ParkScreen, GamePanel, GameButton, HoyaPlaceholder 등 공통 부품을 사용하고 팀 디자인 토큰을 따른다.
- #38 브랜치의 꾸미기 미리보기는 상점과 같은 상품 그림을 사용한다. 홈 탭은 공원 장식을 배치하고, 캐릭터 탭은 선택한 모자·옷·소품을 호야 위에 겹쳐 보여 준다.
- 보유 목록이 비어 있어도 꾸미기 화면 전체를 표시하고, '아직 보유한 아이템이 없어요' 안내와 '상점에서 구매하기' 버튼(/shop)을 제공한다.

## 3. #38 상점과 데이터 연결 (잠정 규약)

> #38에서 기존 아이템 ID와 보유 목록 함수를 정식 상점에 연결했다. 현재 동작은 [상점 구현 기록](issue-38-implementation.md)을 참고한다. 아래는 #39 구현 당시의 규약이다.

#39 구현 당시에는 코인 사용 내역을 읽는 임시 보유 목록을 제공했다.

꾸미기 화면은 `src/lib/customizationInventory.js`의 두 함수만 사용한다.

```js
getOwnedItems() // 동기, 보유 아이템 객체 배열. 없으면 []
subscribeOwnedItems(listener) // 변화 구독, 구독 해제 함수 반환
```

아이템 데이터 제안:

```js
{
    id: 'peace-gate',
    name: '평화의 문',
    category: 'landmark', // character | landmark
    type: 'landmark',     // hat | clothes | accessory | landmark
    price: 30,
    image: 'landmark-peace-gate.svg' // 이미지 없으면 null
}
```

기존 코인 내역의 spend 항목과 itemId가 존재하는 경우에만 보유로 읽는다. 어댑터 내부의 잠정 카탈로그에서 알려진 ID만 매칭하며, 중복 구매 내역은 한 개로 반환한다. 모의 보유 아이템을 기본으로 지급하거나 코인을 다시 차감하지 않는다.

잠정 ID: peace-gate, lone-tree, bench, flower-bed, playground, straw-hat, explorer-vest, camera, winter-scarf, rose-pin. 상점 담당자가 실제 ID/분류/그림 규약을 확정하면 어댑터를 정식 함수로 연결하고 저장된 ID가 바뀌지 않도록 합의한다. 무료 지급/조건 해금 아이템 및 카탈로그에 없는 ID는 현재 임시 어댑터로는 조회할 수 없다. 최종 소유권은 상점 담당자의 보유 목록이 기준이다.

## 4. 저장 계약

localStorage 키: `photoquest.customization`. 기존 코인 및 IndexedDB와 별도로 저장한다.

```js
{
    version: 1,
    home: { slot1: null, slot2: null, slot3: 'peace-gate', slot4: null },
    character: { hat: 'straw-hat', clothes: null, accessory: null }
}
```

`getCustomization()`, `saveCustomization(state)` 및 `subscribeCustomization(listener)`을 제공한다. 소유 목록과 종류에 맞는 ID만 보존한다. 저장 오류는 UI에 표시한다. 같은 탭 및 다른 탭의 저장 변경 시 게임 홈도 갱신할 수 있도록 구독을 제공한다. 브라우저 데이터를 삭제하거나 다른 기기로 이동하면 저장 상태가 유지되지 않는 것은 기존 코인과 같은 한계다.

## 5. #36 게임 홈 통합

현재 작업 기준의 임시 홈에서 HomeDecorations 컴포넌트로 저장한 장식과 착용 자리 표시가 보이는 것을 테스트했다.

#46은 병합되었다. 초기 임시 홈에 대한 변경을 최신 main에 그대로 rebase하면 HomePage.jsx 충돌이 생길 수 있다. 최신 HomePage 기준의 최소 통합 패치(issue-39-home.patch, 로컬 작업용이며 커밋 대상 아님)를 준비했다. #36 담당자의 최신 홈(탐험가/코인, 말풍선, 오늘의 미션 카드, 호야 이미지)을 그대로 유지하고 기존 빈 data-slot="landmarks" div를 제거한 뒤, 호야 이미지 부분에 아래 공통 컴포넌트를 연결한다. 전체 홈 파일을 옛 버전으로 덮어쓰면 안 된다.

```jsx
import HomeDecorations from '../components/game/HomeDecorations.jsx'

// #46의 중앙 호야 영역에서 기존 이미지 또는 팀 합의된 자리 표시를 감싼다.
<HomeDecorations>
    <img src={hoya} alt="" aria-hidden="true" width={168} draggable={false} className="h-auto w-[168px] select-none" />
</HomeDecorations>
```

게임 홈은 기존 호야 그림 아래에 저장한 착용 아이템 이름을 표시하고, 주변 슬롯에 공원 장식 그림을 표시한다. 새 홈과 슬롯 간 겹침 여부는 #46 병합 이후 재검증해야 한다.

## 6. 검증 결과

```bash
npm ci
npm run build
npm run lint
node --test tests/*.test.mjs
node tests/customization.browser.mjs
```

| 항목 | 결과 |
| --- | --- |
| 신규 자동 테스트 | 8/8 통과 |
| 전체 자동 테스트 | 58/58 통과 |
| 프로덕션 빌드 | 성공 |
| Lint | 종료 성공, 기존 공통/미션 코드 경고 존재 |
| Chrome 빈 보유 목록 및 상점 링크 | 통과 |
| Chrome 슬롯 선택, 드래그 이벤트, 이동/해제, 저장 전 미반영 | 통과 |
| Chrome 모자/옷/소품 착용/해제 및 새로고침 복원 | 통과 |
| Chrome 320/375/390/430px 두 탭 가로 넘침 | 없음 |
| Chrome 임시 게임 홈에 장식/착용 반영, 추가 코인 차감 없음 | 통과 |

브라우저 테스트는 설치된 Chrome의 임시 프로필과 별도 포트를 사용하며 테스트 구매 내역을 그 프로필에서만 만든다. CHROME_PATH로 실행 파일 위치를 지정할 수 있다. 사용자의 실제 코인/사진 데이터에 영향을 주지 않는다.

## 7. 미완료 사항

- [x] #38 상점의 구매 내역과 보유 목록 연동.
- [ ] #46 병합된 최신 main에 통합 패치를 적용하고 게임 홈 레이아웃 재검증.
- [ ] 실제 휴대폰 터치/스크롤 검증.
- [x] #38 상점 상품 16종의 그림을 꾸미기 미리보기에 연결.
- [ ] 팀 에셋 담당자의 최종 호야·아이템 그림을 받으면 교체.

현재 꾸미기 화면과 기존 홈 연결 및 테스트는 완료했으나 위 통합 작업이 남아 있으므로 이슈 종료나 최종 통합 완료로 표시하지 않는다.
