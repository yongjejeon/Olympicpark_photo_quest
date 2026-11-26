// 위치 권한과 현재 위치 (#29)
// 사진 일기에는 촬영 위치가 꼭 필요하다 → 앱을 처음 열 때 한 번만 묻고(LocationGate), 이후에는 촬영할 때 좌표만 받는다.

// 한 번 허용했다는 기록. 브라우저가 권한을 기억하지 못하는 경우(iOS Safari 등)에도 안내 화면을 다시 띄우지 않기 위해 둔다.
const ALLOWED_KEY = 'photoquest.locationAllowed'

export function wasAllowedBefore() {
  try {
    return localStorage.getItem(ALLOWED_KEY) === '1'
  } catch {
    return false   // 시크릿 모드 등 저장소를 못 쓰면 기록이 없는 것으로 본다
  }
}

export function rememberAllowed(allowed) {
  try {
    if (allowed) localStorage.setItem(ALLOWED_KEY, '1')
    else localStorage.removeItem(ALLOWED_KEY)
  } catch {
    // 저장소를 못 쓰면 다음에 열 때 한 번 더 묻는다
  }
}

/**
 * 브라우저에 저장된 위치 권한 상태.
 * @returns {Promise<'granted' | 'denied' | 'prompt' | 'unknown'>}  unknown: 브라우저가 알려 주지 않음 (오래된 Safari 등)
 */
export async function queryLocationPermission() {
  try {
    if (!navigator.permissions?.query) return 'unknown'
    const status = await navigator.permissions.query({ name: 'geolocation' })
    return status.state
  } catch {
    return 'unknown'
  }
}

/**
 * 앱을 열었을 때 무엇을 보여줄지 정한다.
 * - allowed: 바로 앱으로
 * - ask: 위치 안내 화면 (처음 열었을 때)
 * - denied: 위치를 켜는 방법 안내 (거절했거나 설정에서 꺼짐)
 * 브라우저가 '아직 안 물어봄(prompt)'이라고 해도 전에 허용한 적이 있으면 다시 막지 않는다.
 * 그런 경우는 촬영할 때 브라우저가 알아서 한 번 더 묻는다.
 * @param {'granted' | 'denied' | 'prompt' | 'unknown'} permission
 * @param {boolean} allowedBefore
 * @returns {'allowed' | 'ask' | 'denied'}
 */
export function decideLocationGate(permission, allowedBefore) {
  if (permission === 'granted') return 'allowed'
  if (permission === 'denied') return 'denied'
  return allowedBefore ? 'allowed' : 'ask'
}

/**
 * 위치를 요청한 결과(에러 코드)로 권한을 받았는지 판단한다.
 * 위치를 못 잡은 것(2: 신호 없음, 3: 시간 초과)은 권한은 허용된 상태다 → 앱은 쓰게 하고 촬영할 때 다시 받는다.
 * @param {{ code?: number } | null} error  성공이면 null
 * @returns {'allowed' | 'denied' | 'error'}
 */
export function permissionFromResult(error) {
  if (!error) return 'allowed'
  if (error.code === 1) return 'denied'
  if (error.code === 2 || error.code === 3) return 'allowed'
  return 'error'   // HTTPS가 아니거나 위치 기능이 없는 브라우저
}

/**
 * 현재 위치. 권한을 아직 묻지 않았다면 브라우저가 이때 묻는다.
 * @returns {Promise<{ lat: number, lng: number }>}  실패하면 GeolocationPositionError(code 1/2/3) 또는 Error
 */
export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext || !navigator.geolocation) {
      reject(new Error('위치 기능은 HTTPS 또는 localhost 환경에서 사용할 수 있어요'))
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          reject(new Error('현재 위치를 확인할 수 없어요'))
          return
        }
        // accuracy: 위치 오차 반경(m). 성공 기록에 같이 보관해 나중에 위치를 얼마나 믿을지 본다
        resolve({ lat, lng, accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null })
      },
      reject,
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    )
  })
}

/** 권한 상태가 바뀌면(설정에서 끔 등) 알려 준다. 해제 함수를 돌려준다. */
export function watchLocationPermission(onChange) {
  let active = true
  let status
  if (navigator.permissions?.query) {
    navigator.permissions.query({ name: 'geolocation' }).then((s) => {
      if (!active) return
      status = s
      status.onchange = () => onChange(status.state)
    }).catch(() => {})
  }
  return () => {
    active = false
    if (status) status.onchange = null
  }
}
