import { useEffect, useRef, useState } from 'react'
import { requestCameraPermission } from '../lib/cameraPermission.js'
import { savePhotoStorageConsent } from '../lib/photoConsent.js'
import { lockPortrait } from '../lib/orientation.js'
import {
  decideLocationGate,
  getCurrentLocation,
  permissionFromResult,
  queryLocationPermission,
  rememberAllowed,
  wasAllowedBefore,
  watchLocationPermission,
} from '../lib/location.js'
import GateScreen from './gate/GateScreen.jsx'
import ConsentScreen from './gate/ConsentScreen.jsx'
import FirstVisit from './gate/FirstVisit.jsx'
import StartScreen from './gate/StartScreen.jsx'
import GameButton from './game/GameButton.jsx'
import GamePanel from './game/GamePanel.jsx'

// B. 시작 화면 + 사용자 동의 (#35, docs/ui-design.md 4.1·4.2)
// 처음 열면: START → 이용 약관 동의 → 브라우저 권한 창(위치 → 카메라) → 탐험 가이드 → 첫 방문 코인 → 앱
// 동작은 #29 그대로: 처음 한 번만 묻기, 허용 기록 저장, 위치를 거부하면 막기 (판단은 src/lib/location.js).
// 카메라는 동의 화면에서 필수로 체크하지만, 브라우저 권한 창에서 거부해도 막지 않는다 → 사진 미션에서 휴대폰 기본 카메라 앱으로 대신 찍는다.

/**
 * 브라우저에서 위치를 거부했거나 설정에서 꺼져 있을 때.
 * '권한 허용하기' → 다시 요청한다. 브라우저가 팝업을 다시 띄우면 허용해서 들어가고,
 * 다시 묻지 않으면(한 번 거부하면 막는 브라우저가 많다, 특히 안드로이드 Chrome) 설정에서 켜는 방법을 보여준다.
 */
function DeniedScreen({ requesting, showGuide, onRetry }) {
  return (
    <GateScreen className="justify-center">
      <GamePanel className="px-[17px] pb-6 pt-7">
        <h1 className="text-center font-jua text-[26px] leading-tight">위치가 꺼져 있어요</h1>
        <p className="mt-2 text-center text-sm leading-6 text-moss">
          사진일기에 촬영 장소를 기록해야 해서, 위치를 허용해야 앱을 쓸 수 있어요.
        </p>

        {showGuide ? (
          <div role="status" className="mt-5 space-y-3 rounded-[15px] border border-divider bg-white p-4 text-[13px] leading-6">
            <p className="font-bold text-ink">브라우저가 다시 묻지 않아요. 아래 방법으로 켠 뒤 다시 눌러 주세요.</p>
            <div className="border-t border-divider pt-3">
              <p className="font-jua text-[16px]">아이폰 (Safari)</p>
              <p className="text-moss">주소창 왼쪽 ‘가가’ 버튼 → 웹 사이트 설정 → 위치 → 허용</p>
              <p className="text-xs text-moss">안 보이면: 설정 앱 → 개인정보 보호 및 보안 → 위치 서비스 → Safari 웹 사이트 → ‘앱을 사용하는 동안’</p>
            </div>
            <div className="border-t border-divider pt-3">
              <p className="font-jua text-[16px]">안드로이드 (Chrome)</p>
              <p className="text-moss">주소창 왼쪽 아이콘 → 권한(사이트 설정) → 위치 → 허용</p>
            </div>
          </div>
        ) : (
          <p className="mt-5 rounded-[15px] bg-mint px-4 py-3 text-center text-[13px] leading-6 text-forest">
            아래 버튼을 누르고, 위치를 묻는 창이 뜨면 ‘허용’을 눌러 주세요.
          </p>
        )}

        <GameButton onClick={onRetry} disabled={requesting} className="mt-6">
          {requesting ? '확인 중…' : '권한 허용하기'}
        </GameButton>
      </GamePanel>
    </GateScreen>
  )
}

/** 위치를 확인할 수 없을 때(HTTPS가 아님 등) 화면 아래 오류 문구 */
function ErrorToast({ message }) {
  if (!message) return null
  return (
    <p role="alert" className="fixed inset-x-4 bottom-6 mx-auto max-w-[364px] rounded-[15px] border-2 border-line bg-white px-4 py-3 text-center text-sm text-[#a84735] shadow-game">
      {message}
    </p>
  )
}

export default function LocationGate({ children }) {
  // 전에 허용했으면 일단 앱을 보여주고, 확인 결과 꺼져 있으면 그때 막는다 (매번 빈 화면이 깜빡이지 않게)
  const [gate, setGate] = useState(() => (wasAllowedBefore() ? 'allowed' : 'checking'))
  // 처음 여는 사람의 단계: 시작 화면 → 동의 화면
  const [step, setStep] = useState('start')
  const [requesting, setRequesting] = useState(false)
  const [message, setMessage] = useState('')
  // 동의 후 권한을 묻는 중에는 위치 허용 알림으로 바로 앱에 들어가지 않는다 (카메라까지 물은 뒤 들어간다)
  const askingRef = useRef(false)
  // 위치 거부 화면: 다시 요청했는데도 거부되면(브라우저가 다시 묻지 않음) 설정에서 켜는 방법을 보여준다
  const [showGuide, setShowGuide] = useState(false)
  // 동의 화면에서 고른 사진 보관 동의. 위치를 허용한 순간 저장한다 (거부했다가 나중에 허용해도)
  const photosRef = useRef(null)

  /** 위치 허용이 확인됐을 때 공통: 허용 기록 + (동의 화면을 거쳤으면) 사진 보관 동의 저장 */
  function markAllowed() {
    rememberAllowed(true)
    if (photosRef.current !== null) savePhotoStorageConsent(photosRef.current)
  }

  useEffect(() => {
    let active = true
    queryLocationPermission().then((permission) => {
      if (!active) return
      const next = decideLocationGate(permission, wasAllowedBefore())
      if (next === 'denied') rememberAllowed(false)
      setGate(next)
    })
    const unwatch = watchLocationPermission((state) => {
      // 설정에서 위치를 켜고 돌아오면 버튼을 누르지 않아도 들어간다
      if (state === 'granted' && !askingRef.current) {
        markAllowed()
        setGate('allowed')
      } else if (state === 'denied') {
        rememberAllowed(false)
        setGate('denied')
      }
    })
    return () => {
      active = false
      unwatch()
    }
  }, [])

  /** 위치를 묻고(이미 거부했으면 브라우저가 바로 거부할 수 있다) 결과에 따라 앱 / 거부 화면 / 오류 문구 */
  async function askLocation({ onDenied }) {
    askingRef.current = true
    setRequesting(true)
    setMessage('')
    let error = null
    try {
      await getCurrentLocation()
    } catch (e) {
      error = e
    }
    const result = permissionFromResult(error)
    if (result === 'allowed') {
      markAllowed()
      await requestCameraPermission()   // 거부해도 막지 않는다. 전에 거부했으면 이때 다시 물을 수 있다
      setGate('allowed')
    } else if (result === 'denied') {
      rememberAllowed(false)
      setGate('denied')
      onDenied?.()
    } else {
      setMessage(error?.message || '위치를 확인할 수 없어요')
    }
    askingRef.current = false
    setRequesting(false)
  }

  function agree({ photos }) {
    photosRef.current = photos
    return askLocation({})
  }

  // 거부 화면의 '권한 허용하기': 다시 요청했는데도 거부되면 설정에서 켜는 방법을 보여준다
  function retryLocation() {
    return askLocation({ onDenied: () => setShowGuide(true) })
  }

  if (gate === 'allowed') return <FirstVisit>{children}</FirstVisit>
  if (gate === 'checking') return <div className="min-h-dvh bg-cream" aria-busy="true" />
  if (gate === 'denied') {
    return (
      <>
        <DeniedScreen requesting={requesting} showGuide={showGuide} onRetry={retryLocation} />
        <ErrorToast message={message} />
      </>
    )
  }

  // START: 안드로이드는 여기서 전체 화면 + 세로 고정 (#58, 버튼을 누른 순간에만 요청할 수 있다)
  if (step === 'start') return <StartScreen onStart={() => { lockPortrait(); setStep('consent') }} />
  return (
    <>
      <ConsentScreen requesting={requesting} onAgree={agree} />
      <ErrorToast message={message} />
    </>
  )
}
