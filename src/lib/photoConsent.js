// 찍은 사진을 서버에 보관하는 것에 대한 동의 (선택, #35). 휴대폰 안(localStorage)에 저장한다.
// 목적: 서비스 발전 (운영·통계 등). 보관 기간: 서비스를 마치면 삭제.
// ⚠ 실제 업로드는 아직 없다 → 업로드 기능을 만들 때 hasPhotoStorageConsent()가 true인 사람의 사진만 올린다.
//    (시민 기록 공유 '기록으로 남기기'와는 별개: 그건 다른 사람에게 보이는 공유이고, 사진마다 따로 묻는다)

const KEY = 'photoquest.photoStorageConsent'

/** @param {boolean} agreed */
export function savePhotoStorageConsent(agreed, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify({ agreed: Boolean(agreed), at: new Date().toISOString() }))
  } catch {
    // 저장소를 못 쓰면 동의하지 않은 것으로 본다 (사진을 올리지 않는다)
  }
}

/** 사진 보관에 동의했나. 기록이 없거나 읽을 수 없으면 false */
export function hasPhotoStorageConsent(storage = globalThis.localStorage) {
  try {
    return JSON.parse(storage?.getItem(KEY) ?? 'null')?.agreed === true
  } catch {
    return false
  }
}
