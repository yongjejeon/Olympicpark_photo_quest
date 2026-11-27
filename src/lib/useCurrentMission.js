import { useEffect, useState } from 'react'
import { isPlayableMission, pickNextMission } from './missionSelection.js'
import { loadCurrentMission, saveCurrentMission } from './missionFlow.js'
import { getDiaryMissionIds } from './records.js'

// 홈과 사진 미션이 같은 사진을 보여 준다. 가이드에서는 진행 중인 미션 또는 첫 확정 사진만 읽는다.
export function useCurrentMission(missions, touring) {
  const [found, setFound] = useState(null)
  const [mission, setMission] = useState(() => loadCurrentMission(missions)
    ?? (touring ? missions.find(isPlayableMission) : pickNextMission(missions)))
  useEffect(() => {
    if (!touring) saveCurrentMission(mission)
  }, [mission, touring])

  useEffect(() => {
    let active = true
    getDiaryMissionIds().catch(() => []).then((ids) => {
      if (!active) return
      const visited = new Set(ids)
      setFound(visited)
      if (!touring) setMission((current) => (
        current && !visited.has(current.id) ? current : pickNextMission(missions, current, Math.random, visited)
      ))
    })
    return () => { active = false }
  }, [missions, touring])
  return { mission, setMission, found }
}
