// 서버 함수 (개발 2, #6 #7)
// 지금은 가짜 값을 돌려주는 버전. 함수 이름과 반환 형식은 바꾸지 않고, 안쪽만 실제 서버 호출로 교체한다.
//   judge                → #7 판정 서버 배포 후 교체
//   sharePhoto           → #6 이슈 3 배포 후 교체
//   getCommunityPhotos   → #6 이슈 3 배포 후 교체

import mockCommunityPhotos from '../mocks/communityPhotos.json'

// 서버 점수와 같은 의미: 0~100점, 50점 이상이면 성공 (docs/judge-decisions.md 11.4).
// 실제 서버로 바꾸면 서버가 판정하므로 이 값들은 지운다.
const FAKE_PASS_SCORE = 50
const FAKE_HINTS = [
  '장소는 맞는 것 같아요! 원본 사진과 같은 방향을 보고 찍어 보세요.',
  '비슷하게 생긴 다른 곳 같아요. 원본 사진을 다시 보고 주변을 둘러보세요.',
  '원본 사진과 비교해서 서 있는 위치를 조금 옮겨 보세요.',
]

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// 이번 세션에서 공유한 사진 (가짜 버전 전용, 새로고침하면 사라짐)
const sharedThisSession = []

// 판정 서버 주소 (server/app.py). 설정하면 진짜 판정, 없으면 가짜 판정.
// 예: .env.local 에 VITE_JUDGE_URL=http://localhost:8000  (배포: Vercel 환경변수에 Cloud Run 주소)
const JUDGE_URL = (import.meta.env.VITE_JUDGE_URL || '').replace(/\/$/, '')
// 판정을 기다리는 최대 시간. 서버가 잠들었다 깨는 중이거나 응답이 없을 때 끝없이 기다리지 않게 한다 (docs/judge-connect.md 2장)
const JUDGE_TIMEOUT_MS = Number(import.meta.env.VITE_JUDGE_TIMEOUT_MS) || 60_000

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
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), JUDGE_TIMEOUT_MS)
  let res, body
  try {
    res = await fetch(`${JUDGE_URL}/judge`, { method: 'POST', body: form, signal: controller.signal })
    body = await res.json().catch(() => ({}))
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('판정 서버가 응답하지 않아요. 잠시 후 다시 시도해 주세요')
    throw new Error('판정 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요')
  } finally {
    clearTimeout(timer)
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

/**
 * 공유에 동의한 사진을 시민 기록으로 올린다.
 * 가짜 버전: 서버에 올리지 않고, 이번 세션의 시민 기록 목록에만 추가한다.
 * @param {string} missionId
 * @param {Blob} photoBlob
 * @returns {Promise<{ photoUrl: string }>}
 */
export async function sharePhoto(missionId, photoBlob) {
  if (!missionId) throw new Error('sharePhoto: missionId가 없습니다')
  if (!photoBlob) throw new Error('sharePhoto: 사진이 없습니다')
  await wait(600)
  const photoUrl = URL.createObjectURL(photoBlob)
  sharedThisSession.push({ missionId, photoUrl, createdAt: new Date().toISOString() })
  return { photoUrl }
}

/**
 * 이 장소의 시민 기록 사진 목록 (최신순, 최대 20개).
 * 가짜 버전: src/mocks/communityPhotos.json + 이번 세션에서 공유한 사진.
 * @param {string} missionId
 * @returns {Promise<Array<{ photoUrl: string, createdAt: string }>>}
 */
export async function getCommunityPhotos(missionId) {
  await wait(300)
  return [...mockCommunityPhotos, ...sharedThisSession]
    .filter((p) => p.missionId === missionId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 20)
    .map(({ photoUrl, createdAt }) => ({ photoUrl, createdAt }))
}
