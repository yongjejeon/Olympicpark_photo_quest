# 이슈 #40 구현 기록 — K. 마이페이지 (요약·달력·기록)

- 관련 이슈: [#40](https://github.com/yongjejeon/Olympicpark_photo_quest/issues/40)
- 기준 main: b090cbc
- 참고: [ui-design.md 4.12](./ui-design.md), [ui-figma.md 6장](./ui-figma.md), [완성 시안](./images/ui/final-all-screens.png), [와이어프레임](./images/ui/wf-mypage.png)
- 작성일: 2026-11-25

## 1. 구현 범위

| 파일 | 역할 |
| --- | --- |
| `src/pages/MyPage.jsx` | 탐험가 프로필, 통계 3칸, 탐험 달력, 날짜별 기록, 내 장소·코인·홈 이동 |
| `src/lib/myPage.js` | 한국 시간 날짜/시간, 날짜 그룹, 요약, 달력 배열 및 월 이동 계산 |
| `src/pages/DiaryEntryPage.jsx` | 마이페이지에서 선택한 개별 사진일기 기록 상세 |
| `src/App.jsx` | /me 임시 페이지를 MyPage로 교체하고 /diary/entry/:entryId 연결 |
| `tests/myPage.test.mjs` | 순수 로직 및 fake-indexeddb를 이용한 기존 기록 함수 연동 테스트 6개 |
| `tests/myPage.browser.mjs` | Chrome 임시 프로필에서 실제 UI·IndexedDB·코인 및 반응형 검증 |

## 2. 데이터 연결

- 찾은 장소 수: `getSuccessCount()` (서로 다른 missionId 개수)
- 촬영 사진 수: `getDiary()`의 전체 기록 수. 실패 촬영은 기존 기록 규칙에 따라 포함하지 않는다.
- 최고 점수: 기록에 저장된 유효한 숫자 score의 최댓값. 기록이 없으면 세 통계가 0이다.
- 내 장소 전체 수: `missionsById`에서 status가 confirmed인 미션을 계산. 현재 187개이다. 값이 바뀌어도 상수를 수정할 필요 없다.
- 보유 코인: `useCoins()`를 사용. 코인 지급·차감·저장 규칙을 변경하지 않는다.
- 기존 `records.js`, `coins.js`, `useCoins.js`의 인터페이스를 그대로 사용하며 별도의 서버/API/DB/저장소를 만들지 않았다.

## 3. 화면과 UX

### 3.1 공통 컴포넌트

`ParkScreen`, `GamePanel`, `BackChip`, `CoinChip`, `GameButton`, `Icon`, `HoyaPlaceholder`, 상세 사진의 `PhotoCard`를 재사용했다. 새로운 화면은 OldScreen을 사용하지 않는다. 신규 페이지에서 직접 색상 hex를 선언하지 않고 기존 ink, line, cream, mint, cta, coin, forest, moss, bark 등의 토큰 및 font-jua, font-num, shadow-card를 활용했다.

프로필의 이름은 요구사항대로 '초보 탐험가 호야'로 고정한다. 최종 마스코트 이미지는 만들지 않고 HoyaPlaceholder 얼굴 자리를 사용한다.

### 3.2 탐험 달력

- 실제 기록을 한국 시간(Asia/Seoul) 기준 YYYY-MM-DD로 묶는다.
- 탐험한 날은 mint 배경과 점으로 표시하고, 선택 날짜는 cta 배경으로 구분한다.
- 기록이 있는 날짜뿐 아니라 기록 없는 날짜도 선택할 수 있으며 빈 상태를 보여준다.
- 최초 진입 시 최근 탐험일을 선택하며, 기록이 없으면 오늘을 선택한다.
- 월 이동 시 해당 월의 최신 탐험일, 없다면 오늘(같은 달일 때) 또는 1일을 선택한다.
- 달력의 요일과 날짜 계산은 UTC 달력 연산을 사용하고 월말·윤년·연도 경계를 고려한다.
- 날짜별 기록은 촬영 시각 최신순이며 장소명, 점수, 한국 시간(24시간제)을 표시한다.

### 3.3 개별 사진일기 상세

날짜별 목록을 누르면 정확한 일기 ID로 `/diary/entry/:entryId?from=me&date=YYYY-MM-DD`에 이동한다. 같은 장소를 여러 번 촬영한 경우에도 선택한 사진과 점수를 정확히 조회한다.

상세에는 장소명, 촬영 시각, 점수, 공유 상태, 원본과 내 사진, 기존 미션 설명 및 시민 기록 이동을 표시한다. Blob URL은 화면 종료 시 해제한다. 기록이 삭제되었거나 조회 실패한 경우 안내한다.

`/diary` 기존 사진일기 페이지와 `/community/:missionId`는 수정하지 않았다. 사진일기 개편 #37의 담당 코드와 충돌을 최소화하기 위해 별도 상세 경로를 두었다. #37에서 상세를 개편할 때 이 경로 및 날짜 복원 계약을 유지하거나 통합해야 한다. 상세 아래 시민기록 인라인 표시는 #37의 범위이며 현재는 기존 시민 기록 화면으로 이동한다.

## 4. 검증

실행:

```bash
npm run build
npm run lint
node --test tests/*.test.mjs
node tests/myPage.browser.mjs
```

브라우저 테스트는 Chrome이 설치된 환경에서 실행한다. Windows 기본 설치 위치 이외에는 CHROME_PATH를 지정한다. 개발 서버는 임시 포트에서 실행되고 임시 Chrome 프로필에 테스트 데이터를 넣는다. 실제 사용자 프로필이나 기존 서비스 데이터는 변경하지 않는다. 필요 시 `MYPAGE_PREVIEW=1`로 테스트 화면 JPEG base64 출력을 켤 수 있다.

| 항목 | 결과 |
| --- | --- |
| 신규 테스트: 빈 요약, KST 자정 경계, 날짜별 그룹/정렬, 달력 윤년/월/연도 이동, 잘못된 날짜/점수, IndexedDB 연동 | 6/6 통과 |
| 전체 Node 자동 테스트 | 50/50 통과 |
| 실제 Chrome: 빈 기록 0곳/0장/0점 | 통과 |
| 실제 Chrome: 동일 미션 2회 + 다른 미션 1회, 2곳/3장/92점, 내 장소 2/187, 84코인 | 통과 (테스트 데이터) |
| 실제 Chrome: 날짜별 2건 선택 → 최신 기록 92점 상세 → 날짜 복원 | 통과 |
| 실제 Chrome: 320/375/390/430px 가로 오버플로, 이전/다음 달, 코인 내역 이동 | 통과 |
| Vite 빌드 | 성공 |
| Lint | 오류 없음. 기존 공통 부품·미션 코드의 React 관련 경고는 남아 있으며 신규 페이지 경고는 정리했다. |

## 5. 완료 조건 및 후속 확인

- [x] 실제 기록 요약 3칸 및 빈 기록 0
- [x] 탐험한 날 표시, 선택 날짜 기록 및 상세 이동
- [x] 내 장소 및 코인 표시, 관련 화면 링크 구현
- [x] 모바일 너비 320/375/390/430px 가로 넘침 없음
- [ ] 실제 휴대폰 화면에서 터치/스크롤 확인
- [ ] #37 사진일기 UI 개편과 상세 경로 최종 통합 확인

시안의 240개, 100코인 등은 예시값이다. 데이터로 계산한 187개 및 실제 보유 코인을 사용한다. 신규 로그인, 개인정보 수집, 저장 방식 변경, 유료 자원은 도입하지 않았다.
