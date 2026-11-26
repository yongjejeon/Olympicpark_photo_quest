// 사용자 동의 화면(#35)에서 카메라 권한을 미리 받는다.
// 위치와 달리 카메라는 거부해도 앱을 막지 않는다 → 사진 미션에서 휴대폰 기본 카메라 앱으로 대신 찍는다 (docs/ui-design.md 9장).
import { acquireCamera, releaseCamera } from './cameraStream.js'

/**
 * 카메라 권한을 묻는다. 받은 카메라는 바로 끄지 않고 잠시 켜 둔다 (#60):
 * 곧바로 사진 미션을 찍으면 아이폰에서 허용 창이 한 번 더 뜨지 않게. 쓰지 않으면 잠시 뒤 꺼진다.
 * @param {MediaDevices | undefined} mediaDevices  테스트에서 가짜를 넣을 수 있게
 * @returns {Promise<'granted' | 'denied' | 'unsupported'>}
 */
export async function requestCameraPermission(mediaDevices = globalThis.navigator?.mediaDevices) {
  if (!mediaDevices?.getUserMedia || globalThis.isSecureContext === false) return 'unsupported'
  try {
    await acquireCamera(mediaDevices)
    releaseCamera()
    return 'granted'
  } catch (error) {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'denied'
    return 'unsupported'   // 카메라 없음, 다른 앱이 사용 중 등 → 사진 미션에서 다시 시도한다
  }
}
