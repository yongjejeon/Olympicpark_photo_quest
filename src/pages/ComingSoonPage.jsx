import GameButton from '../components/game/GameButton.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import HoyaPlaceholder from '../components/game/HoyaPlaceholder.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'

// 아직 만들지 않은 탭 화면 (상점, 꾸미기, 마이페이지). 탭바가 동작하도록 자리만 잡는다 (A, #32).
export default function ComingSoonPage({ title }) {
  return (
    <ParkScreen className="flex flex-col justify-center">
      <GamePanel className="flex flex-col items-center gap-4 py-8 text-center">
        <HoyaPlaceholder pose="curious" />
        <h1 className="font-jua text-[28px]">{title}</h1>
        <p className="text-sm text-moss">곧 열려요! 지금은 사진 미션으로 공원을 탐험해 보세요.</p>
        <GameButton to="/game" className="mt-2">모험 시작</GameButton>
      </GamePanel>
    </ParkScreen>
  )
}
