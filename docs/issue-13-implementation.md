# 이슈 #13 구현 기록 — 시민 기록 공유 API

미션 성공 후 공유에 동의한 사진을 Supabase에 저장하고, 같은 장소의 시민 기록에서 볼 수 있게 했다. [이슈 #13](https://github.com/yongjejeon/Olympicpark_photo_quest/issues/13)

## 구현 범위

| 동작 | 구현 내용 |
| --- | --- |
| `POST /photos` | `multipart/form-data`의 `missionId`와 `photo`를 받아 사진은 Storage에, 장소와 사진 URL은 `shared_photos`에 저장하고 `{ photoUrl }`을 반환한다. 이미지 파일은 최대 5 MiB까지 받고 촬영 메타데이터를 제거한다. 같은 미션에서 같은 파일을 다시 보내면 한 건만 저장된다. |
| `GET /missions/{id}/photos` | 해당 미션의 사진을 최신순으로 최대 20장 조회하고 `{ photoUrl, createdAt }` 목록을 반환한다. |
| 앱 연동 | 미션 성공 후 공유에 동의하면 업로드한다. 성공 화면과 시민 기록 화면에서 같은 장소의 사진을 조회한다. |

[서버 API](../server/shared_photos.py) · [프론트 API](../src/lib/api.js) · [테이블과 권한](../supabase/migrations/20261125051813_create_shared_photos.sql)

사진일기 수첩은 같은 조회 주소에 `paged=true`를 붙여 20장 이후의 사진도 이어서 읽는다. [#37 조회 방식과 배포 인계](issue-37-implementation.md)

## 검증

- 실제 Supabase에서 검사용 사진의 업로드, 재시도 시 한 건 유지, 장소별 목록 조회, 공개 이미지 URL 조회를 확인했다. 검사용 파일과 행은 정리했다.
- 프론트 테스트 31건과 프로덕션 빌드가 통과했다.

## 배포 인계

Supabase 마이그레이션을 적용했다. `shared-photos` 버킷의 이미지는 공개 URL로 읽을 수 있고, 사진 업로드와 테이블 조회는 서버 권한으로 처리한다. [버킷 설정](../supabase/config.toml)

| Cloud Run 환경변수 | 설정 |
| --- | --- |
| `SUPABASE_URL` | `https://kwrvodjdygujppmhbhwz.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase **Settings → API Keys**의 Secret key를 Google Secret Manager에 등록하고 Cloud Run `judge` 서비스의 환경변수로 연결한다. |

1. 기존 Cloud Run `judge` 서비스에 이 변경을 배포하고 `/health`와 `GET /missions/m003/photos`가 응답하는지 확인한다. [기존 배포 절차](./judge-connect.md)
2. 서버 확인 후 Vercel에 프론트 변경을 배포한다. 공유 API는 기존 `VITE_JUDGE_URL`을 사용하며, `VITE_API_URL`이 있으면 해당 값을 우선한다.
3. 배포 후 휴대폰에서 미션 성공 → 공유 동의 → 같은 장소의 시민 기록 조회 → 새로고침을 확인한다. 공유 거절 시 업로드 요청이 발생하지 않는지도 확인한다.
