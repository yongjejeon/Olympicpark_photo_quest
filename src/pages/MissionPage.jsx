import { useEffect, useState } from 'react'
import missions from '../../data/missions.json'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GameLabel from '../components/game/GameLabel.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import HintToggle from '../components/game/HintToggle.jsx'
import HoyaPlaceholder from '../components/game/HoyaPlaceholder.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import PillButton from '../components/game/PillButton.jsx'
import { wakeJudge } from '../lib/api.js'
import { loadCurrentMission, missionHint, saveCurrentMission } from '../lib/missionFlow.js'
import { missionPhotoSrc } from '../lib/missionPhotos.js'
import { pickNextMission } from '../lib/missionSelection.js'

// D. 사진 미션 / 장소 찾기 (#23, docs/ui-design.md 4.4, Figma '사진 미션 / 장소 찾기')
export default function MissionPage() {
  const [mission, setMission] = useState(() => loadCurrentMission(missions) ?? pickNextMission(missions))
  const [hintOpen, setHintOpen] = useState(false)

  // 판정 서버가 잠들어 있으면 장소를 찾는 동안 미리 깨워 둔다
  useEffect(() => { wakeJudge() }, [])
  useEffect(() => { saveCurrentMission(mission) }, [mission])

  const hasNext = Boolean(pickNextMission(missions, mission))

  function showOtherPhoto() {
    const next = pickNextMission(missions, mission)
    if (!next) return
    setMission(next)
    setHintOpen(false)
  }

  if (!mission) {
    return (
      <ParkScreen>
        <GamePanel className="text-center text-sm text-moss">지금 고를 수 있는 미션 사진이 없어요.</GamePanel>
      </ParkScreen>
    )
  }

  const hint = missionHint(mission)

  return (
    <ParkScreen className="space-y-[22px]">
      <div className="flex items-start justify-between gap-2">
        <BackChip to="/">공원으로</BackChip>
        <CoinChip />
      </div>

      <GamePanel className="px-[14px] pb-5 pt-5">
        <div className="px-1">
          <GameLabel>사진 미션</GameLabel>
          <h1 className="mt-3 font-jua text-[32px] leading-tight">여기는 어디일까?</h1>
          <p className="mt-0.5 text-sm text-moss">사진 속 장소를 찾아 같은 구도로 찍어봐요.</p>
        </div>

        {/* 원본 사진만 보여준다 (2026-11-25). 구도를 맞춰야 하므로 자르지 않고, 사진 비율 그대로 (세로 사진은 높이 제한)
            ⚠ 공공누리 제2유형 출처 표시는 다른 곳에 모아서 해야 한다 (docs/mission-flow.md 2장) */}
        <img
          src={missionPhotoSrc(mission.photo)}
          alt="이번 미션의 옛 올림픽공원 사진"
          className="mx-auto mt-5 block h-auto max-h-[48vh] w-auto max-w-full rounded-2xl border-2 border-line shadow-card"
        />

        <div className="mt-5 flex items-start justify-between gap-3 px-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <HintToggle open={hintOpen} onClick={() => setHintOpen((open) => !open)} controls="mission-hint" />
            <PillButton onClick={showOtherPhoto} disabled={!hasNext}>다른 사진</PillButton>
          </div>
          <HoyaPlaceholder pose="shooting" />
        </div>

        {hintOpen && (
          <div id="mission-hint" role="region" aria-label="장소 힌트" className="mt-3 rounded-[15px] bg-mint px-4 py-3.5 text-[13px] font-medium leading-6">
            <p>📍 구역: <span className="font-bold">{hint.zone}</span></p>
            <p>🏷️ 장소 이름: <span className="font-bold">{hint.place}</span></p>
          </div>
        )}

        <GameButton to="/game/shoot" className="mt-6">촬영하러 가기</GameButton>
      </GamePanel>
    </ParkScreen>
  )
}
