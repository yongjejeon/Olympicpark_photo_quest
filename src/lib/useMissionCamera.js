import { useCallback, useEffect, useRef, useState } from 'react'

// 앱 안 실시간 카메라 (#23 E). 안 되면 'fallback' → 휴대폰 기본 카메라 앱(<input capture>)으로 대신 찍는다.
// 안 되는 경우: 카메라 기능 없음(오래된 브라우저, 일부 앱 안 브라우저), 권한 거부, 카메라를 다른 앱이 사용 중, 화면이 안 나옴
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

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const fallback = useCallback((why) => {
    stop()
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
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
      })
      .then(async (stream) => {
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return }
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
