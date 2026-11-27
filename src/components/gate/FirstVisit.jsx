import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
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
  const location = useLocation()
  const navigate = useNavigate()
  // 가이드의 다섯 화면은 한 방문 기록을 교체하며 진행한다. 새로고침해도 원래 주소와 상태를 복원할 수 있다.
  const returnTo = location.state?.guideReturnTo
  const guideState = { guideReturnTo: returnTo ?? location }

  function returnToApp() {
    if (returnTo) navigate(returnTo, { replace: true, state: returnTo.state })
    setStep('done')
  }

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
    if (earned || hasReceivedWelcomeCoins()) returnToApp()
    else setClaimFailed(true)
  }

  if (step === 'tutorial' && !returnTo) return <Navigate to="/" replace state={guideState} />
  if (step === 'reward') {
    return (
      <GateScreen>
        <GameModal label="첫 방문 기념 코인" dimBackground={false} className="space-y-4 text-center">
          <img src={coinBig} alt="" width={72} height={72} className="mx-auto motion-safe:animate-pop-in" />
          <h2 className="font-jua text-[28px] leading-8">방문 기념 {WELCOME_COINS}코인!</h2>
          <p className="text-sm leading-6 text-moss">홈의 ‘탐험 시작’에서 첫 사진 미션을 열어 보세요.</p>
          {claimFailed && <p role="alert" className="text-sm text-bark">코인을 저장하지 못했어요. 브라우저의 저장 설정을 확인해 주세요.</p>}
          <GameButton variant="yellow" onClick={claimReward}>{claimFailed ? '다시 받기' : '받기'}</GameButton>
          {claimFailed && <GameButton variant="white" onClick={returnToApp}>나중에 받기</GameButton>}
        </GameModal>
      </GateScreen>
    )
  }

  const replaying = step === 'done' && Boolean(returnTo)
  return (
    <div className={returnTo ? 'park-tour-layout' : undefined}>
      {returnTo && (
        <ParkTutorial onFinish={replaying ? returnToApp : finishTutorial} onClose={replaying ? returnToApp : undefined} />
      )}
      {children(Boolean(returnTo), () => navigate('/', { replace: true, state: guideState }))}
    </div>
  )
}
