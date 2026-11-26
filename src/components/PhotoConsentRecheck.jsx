import { useState } from 'react'
import { needsPhotoConsentRecheck, savePhotoStorageConsent } from '../lib/photoConsent.js'
import GameButton from './game/GameButton.jsx'
import GameModal from './game/GameModal.jsx'

/**
 * 예전 문구('사진 보관', 위치는 휴대폰에만)로 동의한 사람에게 새 문구(사진 + 찍은 위치 보관)로 한 번 다시 묻는다.
 * 답하기 전까지는 올리지 않는다 (hasPhotoStorageConsent가 false). 닫을 수 없고 둘 중 하나를 고른다.
 */
export default function PhotoConsentRecheck() {
  const [open, setOpen] = useState(needsPhotoConsentRecheck)
  if (!open) return null
  function answer(agreed) {
    savePhotoStorageConsent(agreed)
    setOpen(false)
  }
  return (
    <GameModal label="사진·위치 보관 동의" className="space-y-4">
      <h2 className="font-jua text-[24px] leading-tight">사진·위치 보관 동의가 바뀌었어요</h2>
      <p className="text-sm leading-6">
        미션에 성공한 사진과 <b>찍은 위치</b>를 서버에 보관해 사진 판정 개선과 서비스 운영·통계에 사용합니다.
        이름 등 나를 알아볼 수 있는 정보는 함께 보내지 않습니다.
      </p>
      <p className="text-xs leading-5 text-moss">선택 사항이에요. 동의하지 않아도 앱을 똑같이 쓸 수 있고, 사진과 위치는 이 휴대폰의 사진일기에만 남아요.</p>
      <div className="grid grid-cols-2 gap-2">
        <GameButton variant="white" onClick={() => answer(false)}>동의 안 함</GameButton>
        <GameButton onClick={() => answer(true)}>동의</GameButton>
      </div>
    </GameModal>
  )
}
