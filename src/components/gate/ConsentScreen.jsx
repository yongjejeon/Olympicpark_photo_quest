import { useState } from 'react'
import GameButton from '../game/GameButton.jsx'
import GamePanel from '../game/GamePanel.jsx'
import GateScreen from './GateScreen.jsx'

// 사용자 동의 (#35, docs/ui-design.md 4.2). 체크하면 초록 체크, 필수(위치·카메라)를 모두 체크해야 '동의하기'가 켜진다. 거부 버튼은 없다 (필수라서).
// 카메라 체크는 필수지만, 브라우저 권한 창에서 거부해도 앱은 막지 않는다 (휴대폰 기본 카메라 앱으로 찍을 수 있다).
// 사진 보관은 선택: 동의하면 성공한 사진과 찍은 위치를 서버에 보관한다 (src/lib/photoConsent.js 버전 2, judgeShot.js).

/** 초록 체크박스 (진짜 checkbox라 화면 읽기·키보드로도 쓸 수 있다) */
function CheckRow({ checked, onChange, title, tag, children, strong = false }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className={`mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border-2 border-line transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-forest ${checked ? 'bg-cta' : 'bg-white'}`}
      >
        <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-opacity ${checked ? 'opacity-100' : 'opacity-0'}`}>
          <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="text-ink" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block font-jua leading-tight ${strong ? 'text-[19px]' : 'text-[17px]'}`}>
          {title}
          {tag && <span className={`ml-1 ${tag === '필수' ? 'text-forest' : 'text-moss'}`}>({tag})</span>}
        </span>
        {children && <span className="mt-0.5 block text-[13px] leading-5 text-moss">{children}</span>}
      </span>
    </label>
  )
}

/**
 * @param {{ requesting: boolean, onAgree: (opts: { photos: boolean }) => void }} props
 */
export default function ConsentScreen({ requesting, onAgree }) {
  const [location, setLocation] = useState(false)
  const [camera, setCamera] = useState(false)
  const [photos, setPhotos] = useState(false)
  const all = location && camera && photos

  function setAll(value) {
    setLocation(value)
    setCamera(value)
    setPhotos(value)
  }

  return (
    <GateScreen className="justify-center">
      <GamePanel className="px-[17px] pb-6 pt-6">
        <h1 className="text-center font-jua text-[22px] leading-tight">이용 약관 동의</h1>

        <div className="mt-4 rounded-[15px] border border-divider bg-white px-4">
          <CheckRow checked={all} onChange={setAll} title="모두 동의" strong />
          <div className="border-t border-divider">
            <CheckRow checked={location} onChange={setLocation} title="위치" tag="필수">
              찍은 장소를 사진일기에 기록합니다. 아래 ‘사진·위치 보관’에 동의한 경우에만 서버에도 보관합니다.
            </CheckRow>
            <CheckRow checked={camera} onChange={setCamera} title="카메라" tag="필수">
              원본을 보면서 같은 구도로 찍을 때 사용합니다.
            </CheckRow>
            <CheckRow checked={photos} onChange={setPhotos} title="사진·위치 보관" tag="선택">
              미션에 성공한 사진과 찍은 위치를 서버에 보관해 사진 판정 개선과 서비스 운영·통계에 사용합니다. 이름 등 나를 알아볼 수 있는 정보는 함께 보내지 않습니다. 동의하지 않아도 앱을 똑같이 쓸 수 있습니다.
            </CheckRow>
          </div>
        </div>

        <GameButton onClick={() => onAgree({ photos })} disabled={!location || !camera || requesting} className="mt-5">
          {requesting ? '확인 중…' : '동의하기'}
        </GameButton>
      </GamePanel>
    </GateScreen>
  )
}
