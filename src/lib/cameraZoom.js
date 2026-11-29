// 카메라 줌 (2026-11-29 현장 사용 후 추가, docs/field-feedback.md)
// - 카메라 자체 줌(hardware): 카메라가 zoom을 지원하면(안드로이드 크롬 등) track.applyConstraints로 센서에서 확대 → 화질이 좋다
// - 화면 확대 줌(digital): 지원하지 않으면(아이폰 Safari 등) 미리보기를 가운데 기준으로 키우고, 찍을 때 보이는 가운데만 잘라 저장
// 어느 쪽이든 '보이는 것 = 찍히는 것'(#77)을 지킨다.

/** 화면 확대 줌의 최대 배율 (더 키우면 사진이 너무 거칠어진다) */
export const DIGITAL_MAX = 4

/** 빠른 선택 버튼 배율 */
export const PRESETS = [1, 2, 3]

/**
 * 이 카메라에서 쓸 줌 방식과 범위.
 * @param {MediaStreamTrack | null | undefined} track
 * @returns {{ kind: 'hardware' | 'digital', min: number, max: number, step: number }}
 */
export function zoomRange(track) {
  let caps = null
  try {
    caps = track?.getCapabilities?.() ?? null
  } catch {
    caps = null
  }
  const zoom = caps?.zoom
  if (zoom && Number.isFinite(zoom.min) && Number.isFinite(zoom.max) && zoom.max > zoom.min) {
    // 1배보다 작은(광각) 범위는 쓰지 않는다: 1배에서 시작해 키우기만 한다 (원본 사진은 대부분 보통 화각)
    return { kind: 'hardware', min: Math.max(1, zoom.min), max: zoom.max, step: zoom.step > 0 ? zoom.step : 0.1 }
  }
  return { kind: 'digital', min: 1, max: DIGITAL_MAX, step: 0.1 }
}

/** 범위 안으로 + step 단위로 맞춘다 (소수 둘째 자리) */
export function clampZoom(value, range) {
  const v = Number.isFinite(value) ? value : range.min
  const clamped = Math.min(range.max, Math.max(range.min, v))
  const stepped = range.min + Math.round((clamped - range.min) / range.step) * range.step
  return Math.round(Math.min(range.max, stepped) * 100) / 100
}

/** 두 손가락 벌리기: 시작할 때의 배율 × (지금 손가락 거리 / 시작 거리) */
export function pinchZoom(startZoom, startDistance, distance, range) {
  if (!(startDistance > 0) || !(distance > 0)) return clampZoom(startZoom, range)
  return clampZoom(startZoom * (distance / startDistance), range)
}

/** 빠른 선택 버튼 중 이 카메라에서 쓸 수 있는 것 */
export function availablePresets(range) {
  return PRESETS.filter((p) => p >= range.min && p <= range.max + 1e-9)
}

/**
 * 화면 확대 줌으로 찍을 때 잘라낼 가운데 영역 (원본 비율 그대로).
 * @returns {{ sx: number, sy: number, sw: number, sh: number }}
 */
export function cropForZoom(width, height, zoom) {
  const z = Math.max(1, Number.isFinite(zoom) ? zoom : 1)
  const sw = Math.round(width / z)
  const sh = Math.round(height / z)
  return { sx: Math.round((width - sw) / 2), sy: Math.round((height - sh) / 2), sw, sh }
}

/** 배율 글자 (1x, 1.5x, 2x) */
export function zoomLabel(zoom) {
  const r = Math.round(zoom * 10) / 10
  return `${Number.isInteger(r) ? r : r.toFixed(1)}x`
}
