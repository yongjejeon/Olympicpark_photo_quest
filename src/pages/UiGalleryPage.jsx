import { useState } from 'react'
import BackChip from '../components/game/BackChip.jsx'
import CoinChip from '../components/game/CoinChip.jsx'
import ExplorerChip from '../components/game/ExplorerChip.jsx'
import GameButton from '../components/game/GameButton.jsx'
import GameLabel from '../components/game/GameLabel.jsx'
import GamePanel from '../components/game/GamePanel.jsx'
import HintToggle from '../components/game/HintToggle.jsx'
import HoyaPlaceholder from '../components/game/HoyaPlaceholder.jsx'
import Icon from '../components/game/Icon.jsx'
import ParkScreen from '../components/game/ParkScreen.jsx'
import PhotoCard from '../components/game/PhotoCard.jsx'
import coinBig from '../assets/images/coin-big.svg'
import peaceGate from '../assets/images/landmark-peace-gate.svg'

// 부품 견본 (개발용, 주소 /ui, 탭에는 없음). Figma '게임 UI 구성 요소'와 나란히 놓고 비교한다 (A, #32).
const ICON_NAMES = ['coin', 'shop', 'decorate', 'camera', 'journal', 'back', 'arrow', 'home']
const SAMPLE_PHOTO = '/photos/m003.jpg'

function Row({ title, children }) {
  return (
    <div className="space-y-2">
      <h2 className="font-body text-xs font-bold text-moss">{title}</h2>
      {children}
    </div>
  )
}

export default function UiGalleryPage() {
  const [hintOpen, setHintOpen] = useState(false)

  return (
    <ParkScreen className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <ExplorerChip to="/me" />
        <CoinChip amount={100} to="/me" />
      </div>
      <div className="flex flex-wrap gap-2">
        <GameLabel tone="cream">올림픽공원</GameLabel>
        <GameLabel>사진 미션</GameLabel>
        <BackChip to="/">공원으로</BackChip>
        <HintToggle open={hintOpen} onClick={() => setHintOpen((v) => !v)} />
      </div>

      <GamePanel className="space-y-5">
        <h1 className="font-jua text-[28px] leading-tight">게임 UI 구성 요소</h1>

        <Row title="아이콘 (25px)">
          <div className="flex flex-wrap items-center gap-3">
            {ICON_NAMES.map((name) => <Icon key={name} name={name} />)}
            <img src={coinBig} alt="" width={65} height={65} />
            <img src={peaceGate} alt="" width={110} height={78} />
          </div>
        </Row>

        <Row title="큰 버튼: green(모험 시작·상점에서 가져오기) / white(사진일기 보기) / yellow(코인 받기·구매)">
          <div className="space-y-3">
            <GameButton>모험 시작</GameButton>
            <GameButton variant="white">사진일기 보기</GameButton>
            <GameButton variant="yellow">84코인 받기</GameButton>
            <GameButton variant="yellow">30코인으로 구매</GameButton>
            <GameButton disabled>누를 수 없음 (disabled)</GameButton>
          </div>
        </Row>

        <Row title="사진 카드: album / compare / record">
          <div className="grid grid-cols-2 gap-3">
            <PhotoCard src={SAMPLE_PHOTO} alt="예시 장소 사진" caption="제1경" title="평화의문" />
            <PhotoCard src={SAMPLE_PHOTO} alt="예시 원본 사진" title="원본 사진" size="compare" />
            <PhotoCard src={SAMPLE_PHOTO} alt="예시 시민기록 사진" title="평화의문" size="record" />
          </div>
        </Row>

        <Row title="호야 자리 표시 (최종 그림 전까지)">
          <div className="flex flex-wrap items-end gap-3">
            <HoyaPlaceholder pose="default" />
            <HoyaPlaceholder pose="happy" />
            <HoyaPlaceholder pose="sad" />
            <HoyaPlaceholder pose="curious" />
            <HoyaPlaceholder pose="shooting" />
            <HoyaPlaceholder pose="face" />
          </div>
        </Row>

        <Row title="글꼴">
          <p className="font-jua text-[22px]">Jua 주아 · 여기는 어디일까?</p>
          <p className="font-body text-[13px]">Noto Sans KR · 사진 속 장소를 찾아 같은 구도로 찍어봐요.</p>
          <p className="font-num text-[19px] font-extrabold">Nunito 0123456789 · 4 / 187</p>
        </Row>
      </GamePanel>
    </ParkScreen>
  )
}
