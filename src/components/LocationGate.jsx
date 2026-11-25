import { useEffect, useRef, useState } from 'react'
import { requestCameraPermission } from '../lib/cameraPermission.js'
import { savePhotoStorageConsent } from '../lib/photoConsent.js'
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
import StartScreen from './gate/StartScreen.jsx'
import GameButton from './game/GameButton.jsx'
import GamePanel from './game/GamePanel.jsx'

// B. 시작 화면 + 사용자 동의 (#35, docs/ui-design.md 4.1·4.2)
// 처음 열면: 시작 화면 → START → 이용 약관 동의 → 동의하기 → 브라우저 권한 창(위치 → 카메라) → 앱
// 동작은 #29 그대로: 처음 한 번만 묻기, 허용 기록 저장, 위치를 거부하면 막기 (판단은 src/lib/location.js).
// 카메라는 동의 화면에서 필수로 체크하지만, 브라우저 권한 창에서 거부해도 막지 않는다 → 사진 미션에서 휴대폰 기본 카메라 앱으로 대신 찍는다.

/** 브라우저에서 위치를 거부했거나 설정에서 꺼져 있을 때: 켜는 방법 */
function DeniedScreen() {
  return (
    <GateScreen className="justify-center">
      <GamePanel className="px-[17px] pb-6 pt-7">
        <p aria-hidden="true" className="text-center text-4xl">📍</p>
        <h1 className="mt-3 text-center font-jua text-[26px] leading-tight">위치가 꺼져 있어요</h1>
        <p className="mt-2 text-center text-sm leading-6 text-moss">
          사진일기에 촬영 장소를 기록해야 해서, 위치를 허용해야 앱을 쓸 수 있어요.
        </p>
        <div className="mt-5 space-y-3 rounded-[15px] border border-divider bg-white p-4 text-[13px] leading-6">
          <div>
            <p className="font-jua text-[16px]">아이폰 (Safari)</p>
            <p className="text-moss">주소창 왼쪽 ‘가가’ 버튼 → 웹 사이트 설정 → 위치 → 허용</p>
            <p className="text-xs text-moss">안 보이면: 설정 앱 → 개인정보 보호 및 보안 → 위치 서비스 → Safari 웹 사이트 → ‘앱을 사용하는 동안’</p>
          </div>
          <div className="border-t border-divider pt-3">
            <p className="font-jua text-[16px]">안드로이드 (Chrome)</p>
            <p className="text-moss">주소창 왼쪽 아이콘 → 권한(사이트 설정) → 위치 → 허용</p>
          </div>
        </div>
        <GameButton onClick={() => window.location.reload()} className="mt-6">위치를 켰어요, 다시 확인하기</GameButton>
      </GamePanel>
    </GateScreen>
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

  useEffect(() => {
    let active = true
    queryLocationPermission().then((permission) => {
      if (!active) return
      const next = decideLocationGate(permission, wasAllowedBefore())
      if (next === 'denied') rememberAllowed(false)
      setGate(next)
    })
    const unwatch = watchLocationPermission((state) => {
      if (state === 'granted' && !askingRef.current) {
        rememberAllowed(true)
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

  async function agree({ photos }) {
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
      rememberAllowed(true)
      savePhotoStorageConsent(photos)
      await requestCameraPermission()   // 거부해도 막지 않는다
      setGate('allowed')
    } else if (result === 'denied') {
      rememberAllowed(false)
      setGate('denied')
    } else {
      setMessage(error?.message || '위치를 확인할 수 없어요')
    }
    askingRef.current = false
    setRequesting(false)
  }

  if (gate === 'allowed') return children
  if (gate === 'checking') return <div className="min-h-dvh bg-cream" aria-busy="true" />
  if (gate === 'denied') return <DeniedScreen />

  if (step === 'start') return <StartScreen onStart={() => setStep('consent')} />
  return (
    <>
      <ConsentScreen requesting={requesting} onAgree={agree} />
      {message && (
        <p role="alert" className="fixed inset-x-4 bottom-6 mx-auto max-w-[364px] rounded-[15px] border-2 border-line bg-white px-4 py-3 text-center text-sm text-[#a84735] shadow-game">
          {message}
        </p>
      )}
    </>
  )
}
