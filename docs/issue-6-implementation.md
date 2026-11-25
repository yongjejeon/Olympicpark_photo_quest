# 이슈 #6 구현 기록 — 사진 일기와 장소별 시민 기록

> 아래는 #6 당시의 구현이다. 이후 [미션 화면 분리](mission-flow.md), [시민 사진 공유 API](issue-13-implementation.md), [미션별 사진일기 수첩](issue-37-implementation.md)으로 이어졌다.


## 구현 범위

| 기능 | 동작 |
| --- | --- |
| [기기 저장](../src/lib/records.js) | 사진, 미션 ID, 촬영 위치와 시각, 점수, 공유 여부를 IndexedDB에 저장한다. 새 일기는 기본 비공개다. |
| [사진 일기](../src/pages/DiaryPage.jsx) | `/diary`에서 기록을 한국 시간 기준 날짜별로 묶는다. 공원 원본과 내 사진을 나란히 보여주고 장소명·점수·공유 여부를 표시한다. |
| [장소별 시민 기록 (당시 코드)](https://github.com/yongjejeon/Olympicpark_photo_quest/blob/916d2f4/src/pages/CommunityPage.jsx) | 일기 카드에서 **이 장소의 시민 기록 보기**를 누르면 `/community/:missionId`에서 해당 장소의 원본과 시민 사진을 볼 수 있다. |

시민 사진 목록은 현재 예시 데이터와 이번 세션에서 공유한 사진을 사용한다. 서버 연동은 #13에서 진행한다.

## 검증

- `npm run lint`와 `npm run build`를 통과했다.
- 브라우저를 새로고침한 뒤에도 일기가 유지됐다. 곰말다리 카드에서는 시민 사진 1장, 몽촌해자 카드에서는 빈 목록 안내를 확인했다.

## 후속 작업

장소 찾기(#4)와 사진 일기가 `main`에 병합되면 `GamePage.jsx`의 촬영 성공 화면에 `<CommunityRecordsLink missionId={mission.id} />`를 추가한다.
