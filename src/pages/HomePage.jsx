import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import missions from '../../data/missions.json'
import CoinChip from '../components/game/CoinChip.jsx'
import ExplorerChip from '../components/game/ExplorerChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import HomeDecorations from '../components/game/HomeDecorations.jsx'
import Icon from '../components/game/Icon.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import { loadCurrentMission, saveCurrentMission } from '../lib/missionFlow.js'
import { lockPortrait } from '../lib/orientation.js'
import { missionPhotoSrc } from '../lib/missionPhotos.js'
import { isPlayableMission, pickNextMission } from '../lib/missionSelection.js'
import { getSuccessCount } from '../lib/records.js'
import { useCountUp } from '../lib/useCountUp.js'
import hoya from '../assets/icons/hoya.svg'

// 전체 장소 수 = 게임에 쓸 수 있는 확정 미션 수 (지금 187, docs/ui-design.md 9장)
const TOTAL_PLACES = missions.filter(isPlayableMission).length

/** 내 장소 n / 187 (Figma 게임 홈 왼쪽 위 작은 카드). 숫자를 불러오면 0에서 올라가며 카드가 살짝 튄다 */
function PlaceCount({ found }) {
  const { value, bumped } = useCountUp(found)
  return (
    <div className={`inline-flex items-center gap-1.5 rounded-[14px] border-2 border-line bg-cream py-1.5 pl-2 pr-3 shadow-game transition-transform duration-200 ${bumped ? 'scale-105' : ''}`}>
      <Icon name="journal" size={20} />
      <div className="leading-none">
        <p className="font-body text-[10px] font-bold tracking-[-0.02em] text-moss">내 장소</p>
        <p className="mt-0.5 font-num text-[19px] font-extrabold tabular-nums">
          {value} / {TOTAL_PLACES}
          <span className="sr-only">곳 찾음</span>
        </p>
      </div>
    </div>
  )
}

/** 호야 위 말풍선 (아래로 꼬리). 들어올 때 꼬리 쪽에서 톡 튀어나온다 */
function SpeechBubble({ children }) {
  return (
    <p className="relative origin-bottom rounded-game border-2 border-line bg-white px-5 py-2.5 font-jua text-[24px] leading-tight shadow-game motion-safe:animate-pop-in" style={{ animationDelay: '250ms' }}>
      {children}
      <span
        aria-hidden="true"
        className="absolute -bottom-[7px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-line bg-white"
      />
    </p>
  )
}

/** 오늘의 사진 미션 카드. 장소 이름은 성공 전에는 숨긴다 (#36) → 사진만 작게 */
function TodayMissionCard({ mission }) {
  return (
    <Link
      to="/game"
      aria-label="오늘의 사진 미션 보러 가기"
      className="flex h-[78px] items-center gap-3 rounded-game border-2 border-line bg-white py-2 pl-2 pr-3 shadow-game transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none motion-safe:animate-rise-in"
      style={{ animationDelay: '100ms' }}
    >
      <img
        src={missionPhotoSrc(mission.photo)}
        alt=""
        className="h-full w-[84px] shrink-0 rounded-[13px] border-[1.4px] border-line bg-mint object-cover"
      />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-body text-[10px] font-bold tracking-[-0.02em] text-forest">오늘의 사진 미션</span>
        <span className="mt-1 block font-jua text-[20px] text-ink">여기는 어디일까?</span>
      </span>
      <Icon name="arrow" size={22} />
    </Link>
  )
}

// C. 게임 홈 (#36, docs/ui-design.md 4.3, Figma '게임 홈')
export default function HomePage() {
  // 사진 미션(/game)과 같은 미션. 저장된 게 없으면 여기서 골라 저장 → 사진 미션에서도 같은 사진이 나온다
  const [mission] = useState(() => loadCurrentMission(missions) ?? pickNextMission(missions))
  const [found, setFound] = useState(0)

  useEffect(() => { saveCurrentMission(mission) }, [mission])

  useEffect(() => {
    let alive = true
    getSuccessCount()
      .then((count) => { if (alive) setFound(count) })
      .catch(() => {})   // 저장소를 못 쓰면 0으로 둔다
    return () => { alive = false }
  }, [])

  return (
    <ParkScreen className="flex flex-col">
      <div className="relative flex items-start justify-between gap-2">
        <ExplorerChip to="/me" />
        <CoinChip />
      </div>

      <div className="relative mt-4 flex flex-col items-start">
        <PlaceCount found={found} />
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 py-4">
        <SpeechBubble>오늘은 어디를 탐험해볼까?</SpeechBubble>
        {/* 호야 (보이는 크기 168, docs/ui-figma.md 7장): 발을 축으로 좌우로 갸웃갸웃 (#56: 위아래로 움직이면 떠오르는 것처럼 보여서). 그림자는 그대로.
            HomeDecorations가 착용 아이템·장식 자리를 둘레에 함께 그린다 (#39) */}
        <HomeDecorations>
          <div className="relative flex flex-col items-center">
            <img src={hoya} alt="" aria-hidden="true" width={168} draggable={false} className="relative z-10 h-auto w-[168px] origin-bottom select-none motion-safe:animate-sway" />
            <span aria-hidden="true" className="-mt-3 h-3 w-[110px] rounded-[50%] bg-shade opacity-30" />
          </div>
        </HomeDecorations>
      </div>

      <div className="relative space-y-4">
        {mission && <TodayMissionCard mission={mission} />}
        {/* START 버튼처럼: 올라오기 + 숨쉬기 + 빛줄기 ('동작 줄이기' 설정이면 멈춤).
            누르면 안드로이드는 전체 화면 + 세로 고정 (#58: 다시 들어온 사람은 START를 거치지 않아서 여기서도) */}
        <div className="motion-safe:animate-rise-in" style={{ animationDelay: '200ms' }}>
          <GameButton to="/game" onClick={() => { lockPortrait() }} className="relative overflow-hidden motion-safe:animate-breathe">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-1/4 -skew-x-12 bg-white/40 motion-safe:animate-shine motion-reduce:hidden"
            />
            <span className="relative">탐험 시작</span>
          </GameButton>
        </div>
      </div>
    </ParkScreen>
  )
}
