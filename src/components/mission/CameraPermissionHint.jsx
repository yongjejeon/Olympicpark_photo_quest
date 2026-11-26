import { useEffect, useState } from 'react'

// 아이폰 Safari는 카메라 설정이 기본 '묻기'라서 카메라를 쓸 때마다 허용 창이 뜰 수 있다.
// 웹에서는 막을 수 없어서, 한 번만 바꾸면 되는 설정 위치를 알려 준다 (#60).
const CLOSED_KEY = 'photoquest.cameraHintClosed'

function isIOS() {
  const ua = navigator.userAgent
  // iPadOS는 PC(Macintosh)처럼 보여서 터치 지원으로 구분한다
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
}

function wasClosed() {
  try { return localStorage.getItem(CLOSED_KEY) === '1' } catch { return false }
}

// 카메라 권한이 '허용'으로 저장돼 있으면 안내하지 않는다. 알 수 없으면(지원 안 함) 안내한다
async function cameraAlwaysAllowed() {
  try {
    const status = await navigator.permissions?.query({ name: 'camera' })
    return status?.state === 'granted'
  } catch {
    return false
  }
}

export default function CameraPermissionHint() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (!isIOS() || wasClosed()) return undefined
    let active = true
    cameraAlwaysAllowed().then((allowed) => { if (active && !allowed) setShow(true) })
    return () => { active = false }
  }, [])

  if (!show) return null

  function close() {
    setShow(false)
    try { localStorage.setItem(CLOSED_KEY, '1') } catch { /* 저장 못 하면 다음에 또 보인다 */ }
  }

  return (
    <div className="relative z-10 mx-[14px] mt-3 flex items-start gap-2 rounded-[14px] bg-black/55 py-2.5 pl-3.5 pr-2 text-[13px] leading-5 backdrop-blur-sm phone-landscape:mr-[182px] phone-landscape:max-w-[420px]">
      <p className="flex-1">
        카메라 허용을 매번 물어보나요? 주소창의 <b className="font-bold">aA</b> → <b className="font-bold">웹사이트 설정</b> → <b className="font-bold">카메라</b>를 <b className="font-bold">허용</b>으로 바꾸면 다시 묻지 않아요.
      </p>
      <button type="button" onClick={close} aria-label="안내 닫기" className="-my-1 shrink-0 px-2 py-1 text-base leading-none text-white/80">✕</button>
    </div>
  )
}
