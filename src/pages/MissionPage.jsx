import { useEffect, useState } from 'react'
import missions from '../../data/missions.json'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GameLabel from '../components/game/GameLabel.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import HoyaPlaceholder from '../components/game/HoyaPlaceholder.jsx'
import HintModal from '../components/mission/HintModal.jsx'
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

        {/* 원본 사진만 보여준다 (2026-11-25). 구도를 맞춰야 하므로 자르지 않는다.
            사진 자리는 3:2로 고정 (#47): 사진이 바뀌어도 게임 창 크기가 그대로. 미션 사진 대부분이 3:2라 꽉 찬다.
            4:3·세로 사진은 가운데에 선명하게, 남는 곳은 같은 사진을 크게 흐리게 깔아 채운다 (빈 여백처럼 보이지 않게)
            ⚠ 공공누리 제2유형 출처 표시는 다른 곳에 모아서 해야 한다 (docs/mission-flow.md 2장) */}
        <div className="relative mt-5 aspect-[3/2] w-full overflow-hidden rounded-2xl border-2 border-line bg-mint shadow-card">
          <img
            src={missionPhotoSrc(mission.photo)}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-125 object-cover opacity-80 blur-xl"
          />
          <img
            src={missionPhotoSrc(mission.photo)}
            alt="이번 미션의 옛 올림픽공원 사진"
            className="relative h-full w-full object-contain"
          />
        </div>

        <div className="mt-5 flex items-start justify-between gap-3 px-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* 힌트는 팝업으로: 구역 지도 + 구역 + 장소 이름 (2026-11-25) */}
            <PillButton onClick={() => setHintOpen(true)} aria-haspopup="dialog">힌트 보기</PillButton>
            <PillButton onClick={showOtherPhoto} disabled={!hasNext}>다른 사진</PillButton>
          </div>
          <HoyaPlaceholder pose="shooting" />
        </div>

        <GameButton to="/game/shoot" className="mt-6">촬영하러 가기</GameButton>
      </GamePanel>

      {hintOpen && <HintModal zone={mission.zone} place={hint.place} onClose={() => setHintOpen(false)} />}
    </ParkScreen>
  )
}
