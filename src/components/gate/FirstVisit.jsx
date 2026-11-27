import { useState } from 'react'
import coinBig from '../../assets/images/coin-big.svg'
import { WELCOME_COINS, grantWelcomeCoins, hasReceivedWelcomeCoins } from '../../lib/coins.js'
import GameButton from '../game/GameButton.jsx'
import GameModal from '../game/GameModal.jsx'
import GateScreen from './GateScreen.jsx'
import ParkTutorial from './ParkTutorial.jsx'

const COMPLETED_KEY = 'photoquest.tutorialCompleted'

function firstStep() {
  // 튜토리얼 도입 전에 이미 방문 코인을 받은 사람도 바로 앱에 들어간다.
  if (hasReceivedWelcomeCoins()) return 'done'
  try {
    if (localStorage.getItem(COMPLETED_KEY) === '1') return 'reward'
  } catch {
    // 저장소를 사용할 수 없어도 현재 방문에서는 안내를 진행한다.
  }
  return 'tutorial'
}

export default function FirstVisit({ children }) {
  const [step, setStep] = useState(firstStep)
  const [claimFailed, setClaimFailed] = useState(false)

  function finishTutorial() {
    try {
      localStorage.setItem(COMPLETED_KEY, '1')
    } catch {
      // 현재 화면에서는 계속 받을 수 있다.
    }
    setStep('reward')
  }

  function claimReward() {
    const { earned } = grantWelcomeCoins()
    if (earned || hasReceivedWelcomeCoins()) setStep('done')
    else setClaimFailed(true)
  }

  if (step === 'done') return children
  return (
    <GateScreen>
      {step === 'tutorial' ? <ParkTutorial onFinish={finishTutorial} /> : (
        <GameModal label="첫 방문 기념 코인" dimBackground={false} className="space-y-4 text-center">
          <img src={coinBig} alt="" width={72} height={72} className="mx-auto motion-safe:animate-pop-in" />
          <h2 className="font-jua text-[28px] leading-8">방문 기념 {WELCOME_COINS}코인!</h2>
          <p className="text-sm leading-6 text-moss">첫 탐험을 위한 선물이에요.<br />코인을 받고 호야와 공원으로 출발해요.</p>
          {claimFailed && <p role="alert" className="text-sm text-bark">코인을 저장하지 못했어요. 브라우저의 저장 설정을 확인해 주세요.</p>}
          <GameButton variant="yellow" onClick={claimReward}>{claimFailed ? '다시 받기' : '받기'}</GameButton>
          {claimFailed && <GameButton variant="white" onClick={() => setStep('done')}>나중에 받기</GameButton>}
        </GameModal>
      )}
    </GateScreen>
  )
}
