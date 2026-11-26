// 찍은 사진 한 장을 판정하고, 성공이면 사진일기에 저장한다 (#23 E).
// 순서: 위치 받기 → 사진 줄이기 → 판정 → (성공이면) 사진일기 저장
// 화면과 떼어 두어 테스트할 수 있다 (tests/judgeShot.test.mjs). 실제로 쓰는 함수는 deps 기본값.

import { formatCapturedAt } from './missionFlow.js'

/** 위치 오류를 사용자 문구로 (GeolocationPositionError code 1·2·3) */
export function locationErrorMessage(error) {
  if (error?.code === 1) return '위치 권한이 꺼져 있어요. 휴대폰 설정에서 위치를 허용한 뒤 다시 찍어 주세요'
  if (error?.code === 2 || error?.code === 3) return '현재 위치를 확인할 수 없어요. 하늘이 보이는 곳에서 다시 찍어 주세요'
  return ''
}

/**
 * @param {{ mission: { id: string }, file: Blob, deps: {
 *   getCurrentLocation: () => Promise<{lat: number, lng: number}>,
 *   resizePhoto: (file: Blob) => Promise<Blob>,
 *   judge: (mission: object, photo: Blob) => Promise<{score: number, passed: boolean, hint: string | null}>,
 *   saveDiary: (entry: object) => Promise<string>,
 *   now?: () => Date } }} p
 * @returns {Promise<{ missionId: string, score: number, passed: boolean, hint: string | null, photo: Blob, diaryId?: string }>}
 *   실패하면 사용자에게 보여줄 문구로 에러를 던진다. 위치 문제면 error.kind = 'location'
 */
export async function judgeShot({ mission, file, deps }) {
  const capturedAt = formatCapturedAt((deps.now ?? (() => new Date()))())

  // 촬영한 곳의 위치를 사진일기에 함께 기록한다 (권한은 앱을 열 때 받아 둠). 위치 없이는 저장하지 않는다.
  let location
  try {
    location = await deps.getCurrentLocation()
  } catch (error) {
    const message = locationErrorMessage(error) || error?.message || '현재 위치를 확인할 수 없어요'
    throw Object.assign(new Error(message, { cause: error }), { kind: 'location' })
  }

  const photo = await deps.resizePhoto(file)
  const verdict = await deps.judge(mission, photo)
  const result = { missionId: mission.id, score: verdict.score, passed: verdict.passed, hint: verdict.hint ?? null, photo }
  if (!verdict.passed) return result

  const diaryId = await deps.saveDiary({
    missionId: mission.id,
    myPhoto: photo,
    score: verdict.score,
    shared: false,
    location,
    capturedAt,
  })
  // '사진·위치 보관'에 동의했으면 성공 사진 + 위치를 서버에도 보관한다 (판정 개선용).
  // 기다리지 않는다: 실패해도 결과 화면·사진일기에는 영향이 없다
  if (deps.hasPhotoStorageConsent?.() && deps.uploadSuccessRecord) {
    deps.uploadSuccessRecord({ missionId: mission.id, score: verdict.score, location, capturedAt, photo }).catch(() => {})
  }
  return { ...result, diaryId }
}
