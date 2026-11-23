// 기기 저장 함수 (개발 3, #6 이슈 1)
// 지금은 가짜 버전: 더미 데이터로 시작해서 메모리에만 저장한다 (새로고침하면 더미 데이터로 돌아감).
// #6 이슈 1에서 안쪽만 IndexedDB로 교체한다. 함수 이름과 반환 형식은 바꾸지 않는다.

import mockDiary from '../mocks/diaryEntries.json'

let diary = [...mockDiary]

/**
 * DiaryEntry
 * @typedef {Object} DiaryEntry
 * @property {string} id
 * @property {string} missionId
 * @property {Blob|string} myPhoto  실제 저장은 Blob, 더미 데이터는 이미지 주소. 화면에서는 photoSrc()로 바꿔 쓴다
 * @property {number} score
 * @property {boolean} shared
 * @property {{ lat: number, lng: number }} location  필수
 * @property {string} capturedAt  ISO 시각
 */

/**
 * 성공한 사진을 사진 일기에 저장한다.
 * location(lat, lng)이 없으면 저장하지 않고 에러를 던진다.
 * @param {Omit<DiaryEntry, 'id'>} entry  id는 자동으로 만든다
 * @returns {Promise<string>} 저장된 항목의 id (공유 후 updateDiaryShared에 사용)
 */
export async function saveDiary(entry) {
  const { lat, lng } = entry?.location ?? {}
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    throw new Error('saveDiary: 위치(location.lat, location.lng)가 없어 저장하지 않았습니다')
  }
  if (!entry.missionId) throw new Error('saveDiary: missionId가 없습니다')
  const id = crypto.randomUUID()
  diary.push({ shared: false, capturedAt: new Date().toISOString(), ...entry, id })
  return id
}

/**
 * 공유에 동의한 뒤 일기 항목의 shared 값을 바꾼다.
 * @param {string} id
 * @param {boolean} shared
 * @returns {Promise<void>}
 */
export async function updateDiaryShared(id, shared) {
  diary = diary.map((e) => (e.id === id ? { ...e, shared } : e))
}

/**
 * 사진 일기 전체 (최신순).
 * @returns {Promise<DiaryEntry[]>}
 */
export async function getDiary() {
  return [...diary].sort((a, b) => new Date(b.capturedAt) - new Date(a.capturedAt))
}

/**
 * 성공 횟수 = 일기에 있는 서로 다른 missionId 개수 (같은 미션은 1번만 인정, #9).
 * 10을 넘을 수 있다. 스탬프판은 최대 10으로 표시한다.
 * @returns {Promise<number>}
 */
export async function getSuccessCount() {
  return new Set(diary.map((e) => e.missionId)).size
}

/**
 * <img src>에 넣을 주소로 바꾼다. Blob이면 임시 주소를 만들고, 문자열이면 그대로 쓴다.
 * @param {Blob|string} photo
 * @returns {string}
 */
export function photoSrc(photo) {
  return typeof photo === 'string' ? photo : URL.createObjectURL(photo)
}
