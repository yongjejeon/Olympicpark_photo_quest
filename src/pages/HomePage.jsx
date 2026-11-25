import GameButton from '../components/game/GameButton.jsx'
import HoyaPlaceholder from '../components/game/HoyaPlaceholder.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'

// 임시 홈 (A, #32): 장소 찾기로 들어가는 '모험 시작' 버튼만 둔다.
// 게임 홈의 실제 내용(탐험가·코인 칩, 내 장소 n / 187, 오늘의 사진 미션 카드, 말풍선)은 C 작업 (docs/ui-design.md 4.3).
export default function HomePage() {
  return (
    <ParkScreen className="flex flex-col">
      <div className="flex flex-1 items-center justify-center">
        <HoyaPlaceholder pose="default" />
      </div>
      <GameButton to="/game" className="mx-auto max-w-[338px]">모험 시작</GameButton>
    </ParkScreen>
  )
}
