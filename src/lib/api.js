// 서버 점수와 같은 의미: 0~100점, 50점 이상이면 성공 (docs/judge-decisions.md 11.4).
const FAKE_PASS_SCORE = 50
const FAKE_HINTS = [
  '장소는 맞는 것 같아요! 원본 사진과 같은 방향을 보고 찍어 보세요.',
  '비슷하게 생긴 다른 곳 같아요. 원본 사진을 다시 보고 주변을 둘러보세요.',
  '원본 사진과 비교해서 서 있는 위치를 조금 옮겨 보세요.',
]

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// 판정 서버 주소 (server/app.py). 설정하면 진짜 판정, 없으면 가짜 판정.
// 예: .env.local 에 VITE_JUDGE_URL=http://localhost:8000  (배포: Vercel 환경변수에 Cloud Run 주소)
const JUDGE_URL = (import.meta.env.VITE_JUDGE_URL || '').replace(/\/$/, '')
const COMMUNITY_URL = (import.meta.env.VITE_API_URL || JUDGE_URL).replace(/\/$/, '')
// 판정을 기다리는 최대 시간. 서버가 잠들었다 깨는 중이거나 응답이 없을 때 끝없이 기다리지 않게 한다 (docs/judge-connect.md 2장)
const JUDGE_TIMEOUT_MS = Number(import.meta.env.VITE_JUDGE_TIMEOUT_MS) || 60_000

async function fetchJson(url, options) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), JUDGE_TIMEOUT_MS)
  try {
    const res = await fetch(url, { ...options, signal: controller.signal })
    const body = await res.json().catch(() => ({}))
    return { res, body }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 찍은 사진과 미션 원본 사진을 판정한다.
 * VITE_JUDGE_URL 이 있으면 판정 서버에 보내고, 없으면 가짜 판정(0.8초 뒤 0~100점 무작위)을 한다.
 * @param {{ id: string }} mission  missions.json의 미션
 * @param {Blob} photoBlob  찍은 사진
 * @returns {Promise<{ score: number, passed: boolean, hint: string | null }>}
 *   score: 0~100, 50 이상이면 통과. hint: 실패 이유 안내 문구 (통과면 null). 결과 화면에 그대로 보여주면 된다.
 *   서버에 연결하지 못하거나, 시간 안에 응답이 없거나, 서버가 거절하면 사용자에게 보여줄 문구로 에러를 던진다.
 */
export async function judge(mission, photoBlob) {
  if (!mission?.id) throw new Error('judge: mission.id가 없습니다')
  if (!photoBlob) throw new Error('judge: 사진이 없습니다')
  if (!JUDGE_URL) return fakeJudge()

  const form = new FormData()
  form.append('missionId', mission.id)
  form.append('photo', photoBlob, 'photo.jpg')
  let res, body
  try {
    ({ res, body } = await fetchJson(`${JUDGE_URL}/judge`, { method: 'POST', body: form }))
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('판정 서버가 응답하지 않아요. 잠시 후 다시 시도해 주세요')
    throw new Error('판정 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요')
  }
  if (!res.ok) {
    // 서버 문구는 글자일 때만 그대로 보여준다 (FastAPI 422는 이유를 목록으로 보냄 → [object Object] 방지)
    const reason = typeof body.detail === 'string' ? body.detail : ''
    throw new Error(reason || `판정하지 못했어요 (${res.status})`)
  }
  return { score: body.score, passed: body.passed, hint: body.hint ?? null }
}

/**
 * 판정 서버를 미리 깨운다. 장소 찾기 화면에 들어올 때 부른다.
 * 서버는 한동안 안 쓰면 잠들고, 깨어나는 데 시간이 걸린다 → 사용자가 장소를 찾는 동안 미리 깨워 둔다 (docs/judge-connect.md 2장).
 * 결과를 기다리거나 실패를 알릴 필요 없다 (실패해도 판정할 때 다시 시도됨).
 */
export function wakeJudge() {
  if (!JUDGE_URL) return
  fetch(`${JUDGE_URL}/health`).catch(() => {})
}

async function fakeJudge() {
  await wait(800)
  const score = Math.floor(Math.random() * 101)
  const passed = score >= FAKE_PASS_SCORE
  return { score, passed, hint: passed ? null : FAKE_HINTS[score % FAKE_HINTS.length] }
}

async function requestCommunity(path, options) {
  if (!COMMUNITY_URL) throw new Error('시민 기록 서버 설정을 확인해 주세요')
  let res, body
  try {
    ({ res, body } = await fetchJson(`${COMMUNITY_URL}${path}`, options))
  } catch {
    throw new Error('시민 기록 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요')
  }
  if (!res.ok) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : '시민 기록을 처리하지 못했어요')
  }
  return body
}

/**
 * 공유에 동의한 사진을 시민 기록으로 올린다.
 * @param {string} missionId
 * @param {Blob} photoBlob
 * @returns {Promise<{ photoUrl: string }>}
 */
export async function sharePhoto(missionId, photoBlob) {
  if (!missionId || !photoBlob) throw new Error('공유할 미션과 사진이 필요해요')
  const form = new FormData()
  form.append('missionId', missionId)
  form.append('photo', photoBlob, 'photo.jpg')
  const body = await requestCommunity('/photos', { method: 'POST', body: form })
  const photoUrl = body?.photoUrl
  if (typeof photoUrl !== 'string' || !photoUrl) throw new Error('공유한 사진 주소를 받지 못했어요')
  return { photoUrl }
}

/**
 * 성공한 사진 + 찍은 위치를 서버에 보관한다 ('사진·위치 보관' 동의한 사람만, judgeShot.js가 부른다).
 * 다른 사람에게 보이지 않는다 (판정 개선·운영 통계용, server/success_records.py).
 * @param {{ missionId: string, score: number, location: { lat: number, lng: number, accuracy?: number | null }, capturedAt: string, photo: Blob }} record
 */
export async function uploadSuccessRecord({ missionId, score, location, capturedAt, photo }) {
  const form = new FormData()
  form.append('missionId', missionId)
  form.append('score', String(Math.round(score)))
  form.append('lat', String(location.lat))
  form.append('lng', String(location.lng))
  if (Number.isFinite(location.accuracy)) form.append('accuracy', String(location.accuracy))
  form.append('capturedAt', capturedAt)
  form.append('photo', photo, 'photo.jpg')
  return requestCommunity('/records', { method: 'POST', body: form })
}

function missionPhotosPath(missionId) {
  if (!missionId) throw new Error('미션 정보가 없어요')
  return `/missions/${encodeURIComponent(missionId)}/photos`
}

/** 이 장소의 최신 시민 사진 최대 20장. */
export async function getCommunityPhotos(missionId) {
  const photos = await requestCommunity(missionPhotosPath(missionId))
  if (!Array.isArray(photos)) throw new Error('시민 기록 목록을 받지 못했어요')
  return photos
}

/** 수첩에서 마지막으로 본 시민 사진 다음부터 20장씩 이어 읽는다. */
export async function getCommunityPhotoPage(missionId, cursor) {
  const query = new URLSearchParams({ paged: 'true' })
  if (cursor) {
    query.set('before', cursor.createdAt)
    query.set('before_id', cursor.id)
  }
  const page = await requestCommunity(`${missionPhotosPath(missionId)}?${query}`)
  // 페이지 조회를 지원하기 전 서버는 첫 20장만 배열로 돌려준다.
  if (Array.isArray(page)) return { photos: page, nextCursor: null, total: page.length < 20 ? page.length : null }
  if (!Array.isArray(page?.photos)) throw new Error('시민 기록 목록을 받지 못했어요')
  return page
}
