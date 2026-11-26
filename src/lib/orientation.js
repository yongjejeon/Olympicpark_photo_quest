// 화면 방향 (#58). 앱은 세로로만 쓰고, 미션 카메라 화면만 가로를 허용한다.
//
// 웹은 회전을 마음대로 막을 수 없다:
// - 안드로이드 Chrome: '전체 화면'일 때만 screen.orientation.lock('portrait')가 된다 → START·탐험 시작을 누를 때 전체 화면 + 세로 고정
// - 아이폰 Safari: 고정 방법이 없다 → 옆으로 돌리면 "세로로 돌려 주세요" 화면 (RotateNotice)
// 전체 화면·고정은 사용자가 버튼을 누른 순간에만 요청할 수 있다.

// 휴대폰·태블릿(손가락으로 누르는 기기)에서만. PC 브라우저는 전체 화면으로 바꾸지 않는다
function isTouchDevice() {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
}

function orientationApi() {
  return typeof screen !== 'undefined' ? screen.orientation : undefined
}

/**
 * 전체 화면으로 바꾸고 세로로 고정한다. 버튼을 누른 처리 안에서 부른다.
 * 안 되는 기기(아이폰 등)에서는 조용히 넘어간다 → RotateNotice가 대신 안내한다.
 * @returns {Promise<boolean>} 세로 고정이 됐는지
 */
export async function lockPortrait() {
  const orientation = orientationApi()
  if (!orientation?.lock || !isTouchDevice()) return false
  try {
    const root = document.documentElement
    if (!document.fullscreenElement && root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' })
    await orientation.lock('portrait')
    return true
  } catch {
    return false
  }
}

/** 고정을 푼다 (미션 카메라 화면: 가로로 찍을 수 있게). 고정이 안 된 상태면 아무 일도 없다 */
export function unlockOrientation() {
  try {
    orientationApi()?.unlock?.()
  } catch {
    // 고정을 지원하지 않는 브라우저
  }
}

/** 카메라 화면을 나갈 때: 아직 전체 화면이면 다시 세로로 고정 (버튼을 누르지 않아도 전체 화면이면 된다) */
export function relockPortrait() {
  const orientation = orientationApi()
  if (!document.fullscreenElement || !orientation?.lock) return
  orientation.lock('portrait').catch(() => {})
}
