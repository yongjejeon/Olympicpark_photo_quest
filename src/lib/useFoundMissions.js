import { useEffect, useState } from 'react'
import { pickNextMission } from './missionSelection.js'
import { getDiaryMissionIds } from './records.js'

/**
 * 이미 찾은 미션 id (사진일기에 있는 미션). 불러오는 동안 null.
 * 저장소를 못 쓰면 빈 Set (찾은 게 없는 것으로 본다).
 */
export function useFoundMissionIds() {
  const [found, setFound] = useState(null)
  useEffect(() => {
    let alive = true
    getDiaryMissionIds()
      .then((ids) => { if (alive) setFound(new Set(ids)) })
      .catch(() => { if (alive) setFound(new Set()) })
    return () => { alive = false }
  }, [])
  return found
}

/**
 * 지금 미션을 이미 찾았으면 (예: 예전에 저장된 미션) 찾지 않은 미션으로 바꾼다.
 * 찾은 미션을 다 불러온 뒤에 한 번 확인한다. 모두 찾았으면 null.
 * @param {object[]} missions
 * @param {object | null} mission  지금 미션
 * @param {Set<string> | null} found
 * @param {(mission: object | null) => void} setMission
 */
export function useSkipFoundMission(missions, mission, found, setMission) {
  useEffect(() => {
    if (!found) return
    if (mission && !found.has(mission.id)) return
    setMission(pickNextMission(missions, mission, Math.random, found))
  }, [found])   // eslint-disable-line react-hooks/exhaustive-deps -- 찾은 미션을 불러온 직후에만
}
