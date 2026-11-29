import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import coinBig from '../../assets/images/coin-big.svg'
import { WELCOME_COINS, grantWelcomeCoins, hasReceivedWelcomeCoins } from '../../lib/coins.js'
import GameButton from '../game/GameButton.jsx'
import GameModal from '../game/GameModal.jsx'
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
  const [firstVisitStep, setFirstVisitStep] = useState(firstStep)
  const [claimFailed, setClaimFailed] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  // 가이드의 다섯 화면은 한 방문 기록을 교체하며 진행한다. 새로고침해도 원래 주소와 상태를 복원할 수 있다.
  const returnTo = location.state?.guideReturnTo
  const guideState = { guideReturnTo: returnTo ?? location }
  const replaying = firstVisitStep === 'done' && Boolean(returnTo)
  const step = replaying ? 'tutorial' : firstVisitStep

  function returnToApp() {
    if (returnTo) navigate(returnTo, { replace: true, state: returnTo.state })
    setFirstVisitStep('done')
  }

  function finishTutorial() {
    try {
      localStorage.setItem(COMPLETED_KEY, '1')
    } catch {
      // 현재 화면에서는 계속 받을 수 있다.
    }
    setFirstVisitStep('reward')
  }

  function claimReward() {
    const { earned } = grantWelcomeCoins()
    if (earned || hasReceivedWelcomeCoins()) returnToApp()
    else setClaimFailed(true)
  }

  if ((step === 'tutorial' && !returnTo) || (step === 'reward' && location.pathname !== '/')) {
    return <Navigate to="/" replace state={guideState} />
  }

  return (
    <div className={step === 'tutorial' ? 'park-tour-layout' : undefined}>
      {step === 'tutorial' && (
        <ParkTutorial onFinish={replaying ? returnToApp : finishTutorial} onClose={replaying ? returnToApp : undefined} />
      )}
      {children(step, () => navigate('/', { replace: true, state: guideState }))}
      {step === 'reward' && (
        <GameModal label="첫 방문 기념 코인" className="space-y-4 text-center">
          <img src={coinBig} alt="" width={72} height={72} className="mx-auto motion-safe:animate-bounce" />
          <h2 className="font-jua text-[26px] leading-8">방문 기념 {WELCOME_COINS}코인!</h2>
          <p className="text-sm leading-6 text-moss">올림픽공원 탐험을 시작해 볼까요?<br />사진 속 장소를 찾으면 코인을 더 받아요.</p>
          {claimFailed && <p role="alert" className="text-sm text-bark">코인을 저장하지 못했어요. 브라우저의 저장 설정을 확인해 주세요.</p>}
          <GameButton variant="yellow" onClick={claimReward}>{claimFailed ? '다시 받기' : '받기'}</GameButton>
          {claimFailed && <GameButton variant="white" onClick={returnToApp}>나중에 받기</GameButton>}
        </GameModal>
      )}
    </div>
  )
}
