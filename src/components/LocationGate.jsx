import { useEffect, useState } from 'react'
import {
  decideLocationGate,
  getCurrentLocation,
  permissionFromResult,
  queryLocationPermission,
  rememberAllowed,
  wasAllowedBefore,
  watchLocationPermission,
} from '../lib/location.js'

// 앱을 처음 열 때 위치 권한을 한 번만 묻는다 (#29).
// 허용해야 앱(children)이 보인다. 한 번 허용하면 다시 묻지 않는다. 거절하면 켜는 방법을 안내한다.
// 화면 디자인은 Figma 시안이 나오면 바꾼다. 동작(언제 묻고 언제 막는지)은 src/lib/location.js.
export default function LocationGate({ children }) {
  // 전에 허용했으면 일단 앱을 보여주고, 확인 결과 꺼져 있으면 그때 막는다 (매번 빈 화면이 깜빡이지 않게)
  const [gate, setGate] = useState(() => (wasAllowedBefore() ? 'allowed' : 'checking'))
  const [requesting, setRequesting] = useState(false)
  const [message, setMessage] = useState('')

  async function check() {
    const next = decideLocationGate(await queryLocationPermission(), wasAllowedBefore())
    if (next === 'denied') rememberAllowed(false)
    setGate(next)
  }

  useEffect(() => {
    check()
    return watchLocationPermission((state) => {
      if (state === 'granted') {
        rememberAllowed(true)
        setGate('allowed')
      } else if (state === 'denied') {
        rememberAllowed(false)
        setGate('denied')
      }
    })
  }, [])

  async function requestPermission() {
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
      setGate('allowed')
    } else if (result === 'denied') {
      rememberAllowed(false)
      setGate('denied')
    } else {
      setMessage(error?.message || '위치를 확인할 수 없어요')
    }
    setRequesting(false)
  }

  if (gate === 'allowed') return children
  if (gate === 'checking') return <div className="min-h-dvh bg-white" aria-busy="true" />

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center break-keep bg-white px-6 py-10 text-[#173e32]">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#eaf3e5] text-3xl" aria-hidden="true">
        📍
      </div>

      {gate === 'ask' ? (
        <>
          <h1 className="mt-6 text-center text-2xl font-extrabold tracking-tight">위치 정보가 필요해요</h1>
          <p className="mt-3 text-center text-sm leading-6 text-[#5f7368]">
            사진을 찍은 장소를 사진 일기에 함께 기록해요.
            <br />
            위치를 허용해야 앱을 사용할 수 있어요.
          </p>
          <ul className="mt-6 space-y-2 rounded-2xl bg-[#f5f8f1] p-4 text-[13px] leading-5 text-[#4f6658]">
            <li>✓ 처음 한 번만 물어봐요</li>
            <li>✓ 위치는 이 휴대폰의 사진 일기에만 저장돼요</li>
            <li>✓ 판정 서버에는 위치를 보내지 않아요</li>
          </ul>
          <button
            type="button"
            onClick={requestPermission}
            disabled={requesting}
            className="mt-6 w-full rounded-2xl bg-[#245b43] px-4 py-4 text-[15px] font-extrabold text-white transition hover:bg-[#194831] disabled:cursor-wait disabled:opacity-60"
          >
            {requesting ? '위치 확인 중...' : '위치 허용하고 시작하기'}
          </button>
          <p className="mt-3 text-center text-xs text-[#7c8b80]">다음 화면에서 브라우저가 물으면 ‘허용’을 눌러 주세요.</p>
        </>
      ) : (
        <>
          <h1 className="mt-6 text-center text-2xl font-extrabold tracking-tight">위치가 꺼져 있어요</h1>
          <p className="mt-3 text-center text-sm leading-6 text-[#5f7368]">
            사진 일기에 촬영 장소를 기록해야 해서, 위치를 허용해야 앱을 사용할 수 있어요.
          </p>
          <div className="mt-6 space-y-4 rounded-2xl bg-[#f5f8f1] p-4 text-[13px] leading-6 text-[#4f6658]">
            <div>
              <p className="font-bold text-[#173e32]">아이폰 (Safari)</p>
              <p>주소창 왼쪽 ‘가가’ 버튼 → 웹 사이트 설정 → 위치 → 허용</p>
              <p className="text-xs text-[#7c8b80]">안 보이면: 설정 앱 → 개인정보 보호 및 보안 → 위치 서비스 → Safari 웹 사이트 → ‘앱을 사용하는 동안’</p>
            </div>
            <div>
              <p className="font-bold text-[#173e32]">안드로이드 (Chrome)</p>
              <p>주소창 왼쪽 아이콘 → 권한(사이트 설정) → 위치 → 허용</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 w-full rounded-2xl bg-[#245b43] px-4 py-4 text-[15px] font-extrabold text-white transition hover:bg-[#194831]"
          >
            위치를 켰어요, 다시 확인하기
          </button>
        </>
      )}

      {message && (
        <p role="alert" className="mt-3 text-center text-xs text-[#a84735]">{message}</p>
      )}
    </div>
  )
}
