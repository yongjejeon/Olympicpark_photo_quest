# 이슈 #87 — 계절별 공원 배경 제작 및 상점 구매·꾸미기 배경 변경

- 관련: #87, #38 상점, #39 꾸미기, #36 게임 홈
- 구현 기준: origin/main `10527a2e` (2026-11-26 확인)
- 기존 코인 구매·보유 목록과 꾸미기 저장 API를 재사용한다. 서버와 사용자 계정은 추가하지 않는다.

## 1. 상품 및 에셋

| 상품 ID | 이름 | 가격(코인) | 파일 |
| --- | --- | ---: | --- |
| null (무료 기본 배경) | 푸르른 여름 공원 | 0 | bg-park-summer.jpg |
| background-spring | 벚꽃이 피는 봄 | 100 | bg-park-spring.jpg |
| background-autumn | 단풍으로 물든 가을 | 100 | bg-park-autumn.jpg |
| background-winter | 눈 내린 겨울 공원 | 100 | bg-park-winter.jpg |

가격 100코인은 팀 확정 전 제안값이다. 변경은 `data/items.json`의 price에서 한다. 계절 배경은 category와 type을 background로 등록한다. 무료 여름 공원은 상점 판매 목록에 포함하지 않는다. 기존 16종을 그대로 두어 총 19개 판매 상품이다. 꾸미기 보유 개수에는 무료 여름 배경도 포함한다.

사계절 이미지는 기존 공원 구도와 스타일을 참고해 생성한 864×1536 JPG다. 원본 및 #87 작업 트리의 src/assets/images에 네 파일이 저장되어 있다. 기존 bg-park.jpg는 시작/동의 화면에서 사용하므로 유지하되 꾸미기 선택 목록과 ParkScreen 기본 배경에서는 제외한다.

## 2. 사용 흐름

1. 상점 → 공원 배경 → 상품 상세(세로 미리보기) → 기존 구매 확인 팝업 → 구매.
2. 구매 여부와 코인 차감은 기존 purchaseItem 및 getOwnedItems 사용. 중복 구매나 잔액 부족 시 기존 오류 안내. 구매했다고 자동 적용하지 않는다.
3. 꾸미기 탭 왼쪽 위 **공원 배경**에서 무료 여름 공원이나 구매한 계절을 고른다.
4. 선택한 배경을 그 자리에서 미리 본다. **저장**하면 공원 배경을 쓰는 화면 전체에 적용되고, 완료 팝업에서 **확인**을 누르면 홈으로 돌아간다. 저장한 배경은 새로고침해도 유지된다.

## 3. 구현 및 저장 규약

아래는 #87 당시의 저장 형식이다. #91에서는 기존 배경 선택을 유지하면서 네 슬롯의 장식을 위치·크기로 변환해 버전 2로 저장한다. [현재 꾸미기 동작](ui-design.md#park-decoration)

`photoquest.customization`의 기존 version: 1 구조에 `backgroundId: null | string`을 추가한다. null은 무료 여름 공원. 이전 저장 데이터에 해당 필드가 없거나 기존 background-summer를 선택했으면 null로 정규화한다. 이전 테스트 구매의 코인 내역은 임의 환불하거나 수정하지 않는다. 미보유 상품, 다른 종류의 아이템, 잘못된 ID는 배경으로 적용하지 않는다. 기존 home 슬롯과 character 착용 상태는 유지한다. 배경 선택 및 저장 시 추가 코인 차감은 없다.

`parkBackgrounds.js`가 Vite 에셋 URL을 조회하며 기본 배경으로 대체할 수 있다. CSS는 계절 이미지 아래 무료 여름 배경을 별도 레이어로 깔아 이미지 요청이 실패해도 기본 배경을 보인다. ParkScreen의 기존 fixed, h-lvh, bg-cover 및 스크롤 동작을 유지한다. 시작/동의 화면 등 ParkScreen을 사용하지 않는 별도 화면은 변경하지 않는다.

## 4. 주요 변경 파일

- data/items.json: 판매용 계절 상품 3종.
- src/lib/customization.js: 배경 선택과 소유 검증, 기존 저장 데이터 호환.
- src/lib/parkBackgrounds.js: 이미지 매핑 및 기본 배경 대체.
- src/components/game/ParkScreen.jsx: 공통 배경 연결.
- src/components/game/CustomizationPreview.jsx: 배경 썸네일과 미리보기.
- src/pages/ShopPage.jsx, src/components/game/ShopItemDetail.jsx: 상점 분류, 배경 상세.
- src/pages/DecoratePage.jsx: 홈 배경 선택.
- tests/items.test.mjs: 판매 상품 19종 테스트.
- tests/seasonalBackground.test.mjs: 배경 단위·구매 테스트 5개.
- tests/seasonalBackground.browser.mjs: 실제 UI 테스트.
- docs/ui-design.md: 화면 설계 갱신.

## 5. 검증

```bash
npm run build
npm run lint
node --test tests/*.test.mjs
node tests/customization.browser.mjs
node tests/seasonalBackground.browser.mjs
```

- 신규 단위 테스트 5개 포함 전체 91개 통과.
- 기존 상점/꾸미기 Chrome 브라우저 회귀 테스트 통과.
- 신규 Chrome 브라우저 테스트: 무료 여름 및 판매 상품 3종, 코인 부족, 구매 취소/완료, 보유 표시, 미리보기와 저장 분리, 게임 홈·마이페이지 반영, 기존 장식·착용 유지, 기본 배경 복원, 추가 차감 없음, 320/375/390/430px 반응형 및 목록 스크롤 검증.
- 네 계절 JPG를 작업 트리에 복사했다. 신규 Chrome 테스트는 4개 JPG 디코딩, 864×1536 크기, 상품별 계절 이미지 URL과 여름 기본 배경 대체 레이어를 검증한다.
- 빌드 및 Lint 성공. 기존 미션 코드 Lint 경고 및 500kB 초과 번들 경고 존재.
- 실제 휴대폰 및 배포 환경 검증, 최신 main 반영 후 최종 PR 테스트는 별도 진행.

PR 전 JPG 네 장을 포함하는지 반드시 확인한다.
