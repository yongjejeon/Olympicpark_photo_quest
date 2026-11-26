import { useCallback, useEffect, useRef, useState } from 'react'
import { acquireCamera, releaseCamera, stopCamera } from './cameraStream.js'

// 앱 안 실시간 카메라 (#23 E). 안 되면 'fallback' → 휴대폰 기본 카메라 앱(<input capture>)으로 대신 찍는다.
// 안 되는 경우: 카메라 기능 없음(오래된 브라우저, 일부 앱 안 브라우저), 권한 거부, 카메라를 다른 앱이 사용 중, 화면이 안 나옴
// 카메라는 앱 전체에서 하나를 같이 쓴다 (cameraStream.js, #60): 화면을 나가도 잠시 켜 두어 다시 찍을 때 허용 창이 또 뜨지 않게.
const START_TIMEOUT_MS = 8000

const REASONS = {
  unsupported: '이 브라우저에서는 앱 안 카메라를 쓸 수 없어요.',
  denied: '카메라 권한이 꺼져 있어요.',
  busy: '카메라를 열 수 없어요. 다른 앱이 카메라를 쓰고 있는지 확인해 주세요.',
  timeout: '카메라 화면이 나오지 않아요.',
  manual: '',
}

function reasonOf(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'denied'
  if (error?.name === 'NotReadableError' || error?.name === 'AbortError') return 'busy'
  return 'unsupported'   // NotFoundError, OverconstrainedError, TypeError 등
}

/**
 * <video ref={videoRef}>는 처음부터 화면에 있어야 한다 (카메라가 켜지기 전에도).
 * @returns {{ videoRef, status: 'starting' | 'live' | 'fallback', reason: string, switchToPhoneCamera: () => void, pause: () => void, resume: () => void }}
 */
export function useMissionCamera() {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [status, setStatus] = useState('starting')
  const [reason, setReason] = useState('')

  // 이 화면에서 카메라를 놓는다. 바로 끄지 않고 잠시 켜 둔다 (곧 다시 쓰면 허용 창 없이 이어서)
  const stop = useCallback(() => {
    if (videoRef.current) videoRef.current.srcObject = null
    if (streamRef.current) releaseCamera()
    streamRef.current = null
  }, [])

  // 기본 카메라 앱으로 넘어갈 때는 바로 끈다 (앱 안 카메라가 켜져 있으면 일부 휴대폰은 카메라 앱이 열리지 않는다)
  const fallback = useCallback((why) => {
    stop()
    stopCamera()
    setReason(REASONS[why] ?? '')
    setStatus('fallback')
  }, [stop])

  useEffect(() => {
    let cancelled = false
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      fallback('unsupported')
      return undefined
    }

    const timer = setTimeout(() => { if (!cancelled) fallback('timeout') }, START_TIMEOUT_MS)
    acquireCamera()
      .then(async (stream) => {
        if (cancelled) { releaseCamera(); return }
        streamRef.current = stream
        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play().catch(() => {})
        const ready = () => {
          if (cancelled) return
          clearTimeout(timer)
          setStatus('live')
        }
        if (video.videoWidth) ready()
        else video.addEventListener('loadedmetadata', ready, { once: true })
      })
      .catch((error) => {
        clearTimeout(timer)
        if (!cancelled) fallback(reasonOf(error))
      })

    return () => {
      cancelled = true
      clearTimeout(timer)
      stop()
    }
  }, [fallback, stop])

  return {
    videoRef,
    status,
    reason,
    switchToPhoneCamera: () => fallback('manual'),
    pause: () => videoRef.current?.pause(),
    resume: () => { videoRef.current?.play().catch(() => {}) },
  }
}
