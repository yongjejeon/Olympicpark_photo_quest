import { useEffect, useState } from 'react'
import coinBig from '../../assets/images/coin-big.svg'
import { WELCOME_COINS, grantWelcomeCoins } from '../../lib/coins.js'
import { needsPhotoConsentRecheck } from '../../lib/photoConsent.js'
import GameButton from './GameButton.jsx'
import GameModal from './GameModal.jsx'

/**
 * 첫 방문 기념 코인 (2026-11-26 회의). 홈에 처음 들어오면 WELCOME_COINS를 넣고 한 번 알려 준다.
 * 이미 받았으면 아무것도 하지 않는다 (코인 내역의 reason: 'welcome'으로 확인, src/lib/coins.js).
 * 사진·위치 동의 다시 묻기 팝업이 떠 있으면 겹치지 않게 알림만 건너뛴다 (코인은 넣는다 → 위 코인 칩이 올라간다).
 */
export default function WelcomeCoins() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const { earned } = grantWelcomeCoins()
    if (earned > 0 && !needsPhotoConsentRecheck()) setOpen(true)
  }, [])
  if (!open) return null
  return (
    <GameModal label="첫 방문 기념 코인" onClose={() => setOpen(false)} className="space-y-4 text-center">
      <img src={coinBig} alt="" aria-hidden="true" width={72} height={72} className="mx-auto motion-safe:animate-bounce" />
      <h2 className="font-jua text-[26px] leading-8">방문 기념 {WELCOME_COINS}코인!</h2>
      <p className="text-sm leading-6 text-moss">올림픽공원 탐험을 시작해 볼까요?<br />사진 속 장소를 찾으면 코인을 더 받아요.</p>
      <GameButton variant="yellow" onClick={() => setOpen(false)}>받기</GameButton>
    </GameModal>
  )
}
