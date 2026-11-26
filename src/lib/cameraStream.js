// 카메라를 앱 전체에서 하나만 켜서 같이 쓴다 (#60).
// 아이폰 Safari는 카메라를 새로 요청할 때마다 허용 창을 띄울 수 있다 → 켜진 카메라가 있으면 다시 요청하지 않고 그대로 쓴다.
// 카메라 화면을 나가도 KEEP_MS 동안은 켜 둔다 (다시 찍기, 다음 미션). 앱이 뒤로 가면(다른 앱, 화면 끔) 바로 끈다.

export const CAMERA_CONSTRAINTS = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
}

const KEEP_MS = 2 * 60 * 1000

let shared = null        // 켜진 MediaStream
let pending = null       // 요청 중인 Promise (동시에 두 번 요청하지 않게)
let releaseTimer = null

function isLive(stream) {
  return Boolean(stream?.getTracks?.().some((track) => track.readyState === 'live'))
}

function clearRelease() {
  if (releaseTimer) clearTimeout(releaseTimer)
  releaseTimer = null
}

/** 카메라를 바로 끈다 */
export function stopCamera() {
  clearRelease()
  shared?.getTracks?.().forEach((track) => track.stop())
  shared = null
}

/**
 * 켜진 카메라가 있으면 그것을, 없으면 새로 요청해서 돌려준다.
 * @param {MediaDevices} [mediaDevices]  테스트에서 가짜를 넣을 수 있게
 * @returns {Promise<MediaStream>}
 */
export async function acquireCamera(mediaDevices = globalThis.navigator?.mediaDevices) {
  clearRelease()
  if (isLive(shared)) return shared
  if (!pending) {
    pending = mediaDevices.getUserMedia(CAMERA_CONSTRAINTS)
      .then((stream) => { shared = stream; return stream })
      .finally(() => { pending = null })
  }
  return pending
}

/** 다 쓴 카메라: 바로 끄지 않고 잠시 켜 둔다 (그 안에 다시 쓰면 허용 창 없이 이어서 쓴다) */
export function releaseCamera(delay = KEEP_MS) {
  clearRelease()
  if (!shared) return
  releaseTimer = setTimeout(stopCamera, delay)
  releaseTimer?.unref?.()   // Node 테스트가 타이머 때문에 끝나지 않는 것을 막는다
}

// 앱이 뒤로 가면 카메라를 끈다 (배터리, 카메라 사용 표시등). 돌아오면 다음에 쓸 때 다시 켠다
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') stopCamera()
  })
}
