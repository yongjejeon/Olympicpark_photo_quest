// 사진 미션 흐름 (#23 D·E·F): 사진 미션(/game) → 미션 카메라(/game/shoot) → 결과(/game/result)
// 화면을 그리지 않는 부분만 모았다 (테스트: tests/missionFlow.test.mjs)
import { restoreMission } from './missionSelection.js'

// ---------------------------------------------------------------- 지금 미션
// 지금 미션은 '다른 사진'을 누를 때만 바뀐다. 다른 화면에 다녀오거나 새로고침해도 같은 미션을 유지한다.
export const CURRENT_MISSION_KEY = 'photoquest.currentMissionId'

export function loadCurrentMission(missions) {
  try {
    return restoreMission(missions, globalThis.localStorage?.getItem(CURRENT_MISSION_KEY))
  } catch {
    return null   // 시크릿 모드 등 저장소를 못 쓰면 새로 고른다
  }
}

export function saveCurrentMission(mission) {
  try {
    if (mission) globalThis.localStorage?.setItem(CURRENT_MISSION_KEY, mission.id)
  } catch {
    // 저장소를 못 쓰면 이번 화면에서만 유지된다
  }
}

// ---------------------------------------------------------------- 힌트
/**
 * 힌트 열기에 보여줄 내용 (2026-11-25 결정: 장소 이름 또는 구역, docs/ui-design.md 9장).
 * 구역 이름 데이터는 없어서 글자(A~K)로 보여준다.
 * @returns {{ zone: string, place: string }}
 */
export function missionHint(mission) {
  return {
    zone: mission?.zone ? `${mission.zone} 구역` : '',
    place: mission?.landmark || mission?.title || '',
  }
}

/** 장소 이름 (결과 화면, 내역 등). 랜드마크가 있으면 랜드마크 */
export function placeName(mission) {
  return mission?.landmark || mission?.title || '이 장소'
}

/** 받침에 맞춰 '을/를'을 붙인다 (예: 몽촌토성을, 세계평화의문을, 장미광장을, 나홀로나무를). 한글이 아니면 '을(를)' */
export function withObjectParticle(word) {
  const last = String(word ?? '').trim().slice(-1)
  const code = last.charCodeAt(0) - 0xac00
  if (code < 0 || code > 11171) return `${word}을(를)`
  return `${word}${code % 28 === 0 ? '를' : '을'}`
}

// ---------------------------------------------------------------- 촬영 시각
/** 휴대폰 현지 시각 + 시간대 (예: 2026-11-25T14:32:05+09:00). 사진일기 capturedAt */
export function formatCapturedAt(date) {
  const offset = -date.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0')
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0')
  const localTime = new Date(date.getTime() + offset * 60000).toISOString().slice(0, 19)
  return localTime + sign + hours + ':' + minutes
}

// ---------------------------------------------------------------- 화면 사이에 넘기는 판정 결과
// 카메라 화면에서 판정한 결과를 결과 화면으로 넘긴다. 사진(Blob)은 주소에 담을 수 없어 메모리에만 둔다.
// 새로고침하면 사라진다 → 결과 화면은 사진 미션으로 돌아간다. (성공 사진은 이미 사진일기에 저장돼 있다)
let lastResult = null

/**
 * @param {{ missionId: string, score: number, passed: boolean, hint: string | null,
 *           photo: Blob, diaryId?: string }} result
 */
export function setMissionResult(result) {
  lastResult = result
}

/** 이 미션의 결과 (다른 미션의 결과면 null) */
export function getMissionResult(missionId) {
  return lastResult && (!missionId || lastResult.missionId === missionId) ? lastResult : null
}

export function clearMissionResult() {
  lastResult = null
}

// ---------------------------------------------------------------- 판정 대기 안내
/**
 * 판정을 기다린 시간(초)에 따라 보여줄 문구.
 * 판정은 보통 1~3초. 서버가 잠들어 있으면 깨어나는 데 30초 안팎 걸린다 (docs/judge-connect.md).
 */
export function judgingMessage(seconds) {
  if (seconds < 6) return '원본 사진과 비교하고 있어요'
  if (seconds < 20) return '판정 서버를 깨우고 있어요. 조금만 기다려 주세요'
  return '거의 다 됐어요. 최대 1분까지 걸릴 수 있어요'
}
