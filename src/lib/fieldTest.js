// 현장 시험 사진 모으기 (TEST 화면, server/field_test_photos.py). 시험이 끝나면 이 파일과 TEST 화면을 지운다.
// 판정 기준을 다시 맞추려고 미션마다 사진을 찍고 '통과 가능 / 통과 불가'로 표시해 판정 서버(→ Supabase 비공개 버킷)에 올린다.

// 먼저 찍을 미션 42개 (★). 데이터로 골랐다 (docs/judge-season-test.md 6장):
// 원본 3장 이상인 장소마다 계절별 1장(겨울 눈 → 봄 → 여름, 가을은 기준), 다른 장소 원본과 가장 헷갈리는 8개, 빈 구역 채우기
export const PRIORITY = new Set([
  'm001', 'm003', 'm013', 'm016', 'm026', 'm027', 'm033', 'm056', 'm058', 'm059', 'm089', 'm097', 'm098', 'm099',
  'm132', 'm135', 'm139', 'm146', 'm147', 'm150', 'm154', 'm161', 'm165', 'm170', 'm174', 'm175', 'm176', 'm179',
  'm201', 'm203', 'm214', 'm219', 'm225', 'm226', 'm231', 'm243', 'm247', 'm261', 'm262', 'm263', 'm279', 'm282',
])

const SERVER_URL = (import.meta.env.VITE_API_URL || import.meta.env.VITE_JUDGE_URL || '').replace(/\/$/, '')
const PASSCODE_KEY = 'photoquest.fieldTestPasscode'
const TIMEOUT_MS = 60_000

export function getPasscode() {
  try { return localStorage.getItem(PASSCODE_KEY) || '' } catch { return '' }
}

export function savePasscode(passcode) {
  try { localStorage.setItem(PASSCODE_KEY, passcode) } catch { /* 저장 못 하면 이번 화면에서만 */ }
}

export function forgetPasscode() {
  try { localStorage.removeItem(PASSCODE_KEY) } catch { /* 무시 */ }
}

async function request(path, { passcode = getPasscode(), ...options } = {}) {
  if (!SERVER_URL) throw new Error('판정 서버 주소(VITE_JUDGE_URL)가 설정되지 않았어요')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  let res, body
  try {
    res = await fetch(`${SERVER_URL}/field-test${path}`, {
      ...options,
      headers: { ...options.headers, 'X-Test-Passcode': passcode },
      signal: controller.signal,
    })
    body = await res.json().catch(() => ({}))
  } catch {
    throw new Error('서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요')
  } finally {
    clearTimeout(timer)
  }
  if (!res.ok) {
    const error = new Error(typeof body?.detail === 'string' ? body.detail : '처리하지 못했어요')
    error.status = res.status
    throw error
  }
  return body
}

/** 미션별 장수 { m010: { pass: 3, fail: 2 } }. 암호 확인에도 쓴다 (틀리면 status 401) */
export function getCounts(passcode) {
  return request('/counts', { passcode })
}

/**
 * 사진 한 장 올리기.
 * @param {string} missionId
 * @param {'pass' | 'fail'} label  pass = 통과 가능(각도 맞음), fail = 통과 불가
 * @param {Blob} photo  줄인 JPEG (photo.js resizePhoto)
 * @returns {Promise<{ path: string }>}  되돌리기에 쓰는 저장 경로
 */
export function uploadTestPhoto(missionId, label, photo) {
  const form = new FormData()
  form.append('missionId', missionId)
  form.append('label', label)
  form.append('photo', photo, 'photo.jpg')
  return request('/photos', { method: 'POST', body: form })
}

/** 방금 올린 사진 지우기 */
export function deleteTestPhoto(path) {
  const form = new FormData()
  form.append('path', path)
  return request('/photos/delete', { method: 'POST', body: form })
}
