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

/**
 * 찍은 사진과 미션 원본 사진의 유사도를 판정한다.
 * 가짜 버전: 0.8초 뒤 0~100점 무작위, 50점 이상이면 성공, 실패하면 힌트 하나.
 * @param {{ id: string }} mission  missions.json의 미션
 * @param {Blob} photoBlob  찍은 사진
 * @returns {Promise<{ score: number, passed: boolean, hint: string | null }>}
 *   hint: 실패 이유 안내 문구 (성공이면 null). 결과 화면에 그대로 보여주면 된다.
 */
export async function judge(mission, photoBlob) {
  if (!mission?.id) throw new Error('judge: mission.id가 없습니다')
  if (!photoBlob) throw new Error('judge: 사진이 없습니다')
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
