// 사용자 동의 화면(#35)에서 카메라 권한을 미리 받는다.
// 위치와 달리 카메라는 거부해도 앱을 막지 않는다 → 사진 미션에서 휴대폰 기본 카메라 앱으로 대신 찍는다 (docs/ui-design.md 9장).

/**
 * 카메라 권한을 묻고, 받은 카메라는 바로 끈다 (권한만 받아 둔다).
 * @param {MediaDevices | undefined} mediaDevices  테스트에서 가짜를 넣을 수 있게
 * @returns {Promise<'granted' | 'denied' | 'unsupported'>}
 */
export async function requestCameraPermission(mediaDevices = globalThis.navigator?.mediaDevices) {
  if (!mediaDevices?.getUserMedia || globalThis.isSecureContext === false) return 'unsupported'
  try {
    const stream = await mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } })
    stream.getTracks().forEach((track) => track.stop())
    return 'granted'
  } catch (error) {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'denied'
    return 'unsupported'   // 카메라 없음, 다른 앱이 사용 중 등 → 사진 미션에서 다시 시도한다
  }
}
