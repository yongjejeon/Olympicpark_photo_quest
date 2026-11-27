import { useEffect, useState } from 'react'
import missions from '../../data/missions.json'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GameLabel from '../components/game/GameLabel.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import HoyaPlaceholder from '../components/game/HoyaPlaceholder.jsx'
import Icon from '../components/game/Icon.jsx'
import HintModal from '../components/mission/HintModal.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import PhotoViewer from '../components/game/PhotoViewer.jsx'
import PillButton from '../components/game/PillButton.jsx'
import GameModal from '../components/game/GameModal.jsx'
import { wakeJudge } from '../lib/api.js'
import { SKIP_COST, spendSkipCoins } from '../lib/coins.js'
import { useCoins } from '../lib/useCoins.js'
import { loadCurrentMission, missionHint, saveCurrentMission } from '../lib/missionFlow.js'
import { missionPhotoSrc } from '../lib/missionPhotos.js'
import { pickNextMission } from '../lib/missionSelection.js'
import { useFoundMissionIds, useSkipFoundMission } from '../lib/useFoundMissions.js'

// D. 사진 미션 / 장소 찾기 (#23, docs/ui-design.md 4.4, Figma '사진 미션 / 장소 찾기')
export default function MissionPage() {
  const [mission, setMission] = useState(() => loadCurrentMission(missions) ?? pickNextMission(missions))
  const [hintOpen, setHintOpen] = useState(false)
  const [zoomed, setZoomed] = useState(false)   // 미션 사진 크게 보기 (#56)
  // '다른 사진' 확인 팝업 (2026-11-26 회의: 실수로 누르는 것을 막고, 1코인을 쓴다)
  const [skipAsk, setSkipAsk] = useState(false)
  const [skipError, setSkipError] = useState('')
  const coins = useCoins()

  // 판정 서버가 잠들어 있으면 장소를 찾는 동안 미리 깨워 둔다
  useEffect(() => { wakeJudge() }, [])
  useEffect(() => { saveCurrentMission(mission) }, [mission])
  // 이미 찾은 미션(사진일기)은 다시 내지 않는다 (사진 단위)
  const found = useFoundMissionIds()
  useSkipFoundMission(missions, mission, found, setMission)

  const hasNext = Boolean(pickNextMission(missions, mission, Math.random, found ?? new Set()))

  function askOtherPhoto() {
    setSkipError('')
    setSkipAsk(true)
  }

  function showOtherPhoto() {
    const next = pickNextMission(missions, mission, Math.random, found ?? new Set())
    if (!next) {
      setSkipAsk(false)
      return
    }
    try {
      spendSkipCoins()   // 모자라면 에러 → 미션은 그대로
    } catch (error) {
      setSkipError(error.message)
      return
    }
    setMission(next)
    setHintOpen(false)
    setSkipAsk(false)
  }

  if (!mission) {
    return (
      <ParkScreen>
        <GamePanel className="space-y-3 text-center">
          <p className="font-jua text-2xl">모든 장소를 찾았어요!</p>
          <p className="text-sm text-moss">사진일기에서 찾은 장소를 다시 볼 수 있어요.</p>
          <GameButton to="/diary">사진일기 보기</GameButton>
        </GamePanel>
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
        {/* 제목 옆에 사진 찍는 호야 (#56). 제목은 한 줄로 두고, 좁은 화면에서는 제목·호야를 창 폭(cqw)에 맞춰 같이 줄인다
            (제목이 두 줄로 꺾이면 글자와 호야 사이가 비어 보여서) */}
        <div className="@container px-1">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <GameLabel>사진 미션</GameLabel>
              <h1 className="mt-3 whitespace-nowrap font-jua text-[min(32px,10.5cqw)] leading-tight">여기는 어디일까?</h1>
              <p className="mt-0.5 text-sm text-moss">사진 속 장소를 찾아 같은 구도로 찍어봐요.</p>
            </div>
            <HoyaPlaceholder pose="shooting" scale={1.45} className="max-h-[34cqw] max-w-[25cqw]" />
          </div>
        </div>

        {/* 원본 사진만 보여준다 (2026-11-25). 구도를 맞춰야 하므로 자르지 않는다.
            사진 자리는 3:2로 고정 (#47): 사진이 바뀌어도 게임 창 크기가 그대로. 미션 사진 대부분이 3:2라 꽉 찬다.
            4:3·세로 사진은 가운데에 선명하게, 남는 곳은 같은 사진을 크게 흐리게 깔아 채운다 (빈 여백처럼 보이지 않게)
            ⚠ 공공누리 제2유형 출처 표시는 다른 곳에 모아서 해야 한다 (docs/mission-flow.md 2장) */}
        {/* 누르면 크게 (#56). 장소 이름·설명은 답이라 보여주지 않는다 */}
        <button
          type="button"
          aria-label="미션 사진 크게 보기"
          onClick={() => setZoomed(true)}
          className="relative mt-5 block aspect-[3/2] w-full overflow-hidden rounded-2xl border-2 border-line bg-mint shadow-card transition active:translate-y-[2px]"
        >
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
        </button>

        {/* 힌트는 왼쪽(팝업: 구역 지도 + 구역 + 장소 이름), 다른 사진은 오른쪽 끝 (#56) */}
        <div className="mt-5 flex items-center justify-between gap-3 px-0.5">
          <PillButton onClick={() => setHintOpen(true)} aria-haspopup="dialog">힌트 보기</PillButton>
          <PillButton onClick={askOtherPhoto} disabled={!hasNext} aria-haspopup="dialog" className="gap-0.5 pr-2">
            다른 사진 <Icon name="arrow" size={18} />
          </PillButton>
        </div>

        <GameButton to="/game/shoot" className="mt-6">촬영하러 가기</GameButton>
      </GamePanel>

      {zoomed && <PhotoViewer photo={{ src: missionPhotoSrc(mission.photo), title: '이번 미션 사진' }} onClose={() => setZoomed(false)} />}
      {skipAsk && (
        <GameModal label="다른 사진으로 넘어갈까요?" onClose={() => setSkipAsk(false)} className="space-y-4">
          <h2 className="text-center font-jua text-[26px] leading-8">다른 사진으로 넘어갈까요?</h2>
          <dl className="rounded-2xl border border-divider bg-lemon px-4 py-3">
            <div className="flex items-center justify-between gap-3 font-jua text-xl">
              <dt>다른 사진 보기</dt>
              <dd className="shrink-0">{SKIP_COST}코인</dd>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-divider pt-2 text-sm">
              <dt className="text-moss">{coins < SKIP_COST ? '부족한 코인' : '넘긴 뒤 남는 코인'}</dt>
              <dd className="font-bold text-forest">{Math.abs(coins - SKIP_COST).toLocaleString('ko-KR')}코인</dd>
            </div>
          </dl>
          {(skipError || coins < SKIP_COST) && (
            <p role="alert" className="text-center text-sm font-bold text-bark">
              {skipError || '코인이 부족해요. 사진 미션에 성공하면 코인을 받아요.'}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <GameButton variant="white" onClick={() => setSkipAsk(false)}>아니오</GameButton>
            <GameButton variant="yellow" disabled={coins < SKIP_COST} onClick={showOtherPhoto}>예</GameButton>
          </div>
        </GameModal>
      )}
      {hintOpen && <HintModal zone={mission.zone} place={hint.place} onClose={() => setHintOpen(false)} />}
    </ParkScreen>
  )
}
