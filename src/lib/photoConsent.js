// 찍은 사진·위치를 서버에 보관하는 것에 대한 동의 (선택, #35). 휴대폰 안(localStorage)에 저장한다.
// 목적: 서비스 발전 (판정 개선, 운영·통계). 보관 기간: 서비스를 마치면 삭제.
// 동의한 사람만, 성공한 사진 + 찍은 위치 + 미션·점수·시각을 올린다 (src/lib/judgeShot.js → 서버 /records).
//    (시민 기록 공유 '기록으로 남기기'와는 별개: 그건 다른 사람에게 보이는 공유이고, 사진마다 따로 묻는다)
//
// 버전 (동의 문구가 바뀌면 올린다. 예전 문구로 동의한 사람은 새 문구로 다시 묻는다):
//   1 (~2026-11-26) 사진만 보관. 위치는 "이 휴대폰에만 저장"이라고 안내했다 → 위치를 올리면 안 된다
//   2 (2026-11-26~) 사진과 찍은 위치를 보관
export const PHOTO_CONSENT_VERSION = 2

const KEY = 'photoquest.photoStorageConsent'

function read(storage) {
  try {
    return JSON.parse(storage?.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}

/** @param {boolean} agreed */
export function savePhotoStorageConsent(agreed, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify({ agreed: Boolean(agreed), version: PHOTO_CONSENT_VERSION, at: new Date().toISOString() }))
  } catch {
    // 저장소를 못 쓰면 동의하지 않은 것으로 본다 (사진을 올리지 않는다)
  }
}

/** 지금 문구(사진 + 위치 보관)에 동의했나. 기록이 없거나, 예전 문구 동의이거나, 읽을 수 없으면 false */
export function hasPhotoStorageConsent(storage = globalThis.localStorage) {
  const record = read(storage)
  return record?.agreed === true && record.version === PHOTO_CONSENT_VERSION
}

/** 예전 문구(위치는 휴대폰에만)로 동의한 사람 → 새 문구로 한 번 다시 묻는다 */
export function needsPhotoConsentRecheck(storage = globalThis.localStorage) {
  const record = read(storage)
  return record?.agreed === true && record.version !== PHOTO_CONSENT_VERSION
}
