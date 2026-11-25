const STORE = 'diary'

function openDiary() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('olympicpark-photo-quest', 1)
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: 'id' })
      store.createIndex('missionId', 'missionId')
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

// 요청 하나가 끝나도 저장은 실패할 수 있으므로 트랜잭션이 완료된 뒤에 결과를 돌려준다.
async function withDiaryStore(mode, operation) {
  let db
  try {
    db = await openDiary()
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode)
      const request = operation(transaction.objectStore(STORE))
      transaction.oncomplete = () => resolve(request?.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } catch (error) {
    const message = error?.name === 'QuotaExceededError'
      ? '기기 저장 공간이 부족해 사진 일기를 저장하지 못했어요.'
      : '사진 일기 저장소를 사용할 수 없어요. 브라우저의 저장 설정을 확인해 주세요.'
    throw new Error(message, { cause: error })
  } finally {
    db?.close()
  }
}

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
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('촬영 위치를 확인할 수 없어 사진 일기를 저장하지 못했어요.')
  }
  if (!entry.missionId) throw new Error('미션 정보가 없어 사진 일기를 저장하지 못했어요.')
  const record = { shared: false, capturedAt: new Date().toISOString(), ...entry, id: crypto.randomUUID() }
  return withDiaryStore('readwrite', (store) => store.add(record))
}

/**
 * 공유에 동의한 뒤 일기 항목의 shared 값을 바꾼다.
 * @param {string} id
 * @param {boolean} shared
 * @returns {Promise<void>}
 */
export async function updateDiaryShared(id, shared) {
  await withDiaryStore('readwrite', (store) => {
    const request = store.get(id)
    request.onsuccess = () => {
      if (request.result) store.put({ ...request.result, shared })
    }
  })
}

/**
 * 사진 일기 전체 (최신순).
 * @returns {Promise<DiaryEntry[]>}
 */
export async function getDiary() {
  const entries = await withDiaryStore('readonly', (store) => store.getAll())
  return entries.sort((a, b) => new Date(b.capturedAt) - new Date(a.capturedAt))
}

/**
 * 성공 횟수 = 일기에 있는 서로 다른 missionId 개수 (같은 미션은 1번만 인정).
 * 홈·사진일기·마이페이지의 "내 장소 n / 187"에서 n으로 쓴다 (docs/ui-design.md). 스탬프는 없앰 (#9).
 * @returns {Promise<number>}
 */
export async function getSuccessCount() {
  let count = 0
  await withDiaryStore('readonly', (store) => {
    // 장소 수만 필요하므로 사진을 불러오지 않고 서로 다른 미션 키만 센다.
    const request = store.index('missionId').openKeyCursor(null, 'nextunique')
    request.onsuccess = () => {
      const cursor = request.result
      if (cursor) {
        count += 1
        cursor.continue()
      }
    }
  })
  return count
}

/**
 * <img src>에 넣을 주소로 바꾼다. Blob이면 임시 주소를 만들고, 문자열이면 그대로 쓴다.
 * @param {Blob|string} photo
 * @returns {string}
 */
export function photoSrc(photo) {
  return typeof photo === 'string' ? photo : URL.createObjectURL(photo)
}
