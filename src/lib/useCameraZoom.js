import { useCallback, useEffect, useRef, useState } from 'react'
import { clampZoom, pinchZoom, zoomRange } from './cameraZoom.js'

/**
 * 앱 안 카메라의 줌 (2026-11-29 현장 사용 후 추가, docs/field-feedback.md).
 * 카메라가 켜지면(live) 줌 방식을 정한다. 카메라 자체 줌이 실패하면 화면 확대 줌으로 바꾼다.
 * 카메라는 화면을 나가도 잠시 켜 두므로(cameraStream.js) 들어올 때와 나갈 때 1배로 되돌린다.
 * @param {React.RefObject<HTMLVideoElement>} videoRef
 * @param {boolean} live
 * @returns {{ zoom: number, range, setZoom: (z: number) => void, digitalZoom: number, pinchHandlers }}
 */
export function useCameraZoom(videoRef, live) {
  const [range, setRange] = useState(null)
  const [zoom, setZoomState] = useState(1)
  const rangeRef = useRef(null)
  const zoomRef = useRef(1)
  const pinchRef = useRef(null)

  const track = useCallback(() => videoRef.current?.srcObject?.getVideoTracks?.()[0] ?? null, [videoRef])

  const apply = useCallback((value) => {
    const r = rangeRef.current
    if (!r) return
    const z = clampZoom(value, r)
    zoomRef.current = z
    setZoomState(z)
    if (r.kind !== 'hardware') return
    const t = track()
    t?.applyConstraints({ advanced: [{ zoom: z }] }).catch(() => {
      // 지원한다고 했는데 실패하면 화면 확대 줌으로 (보이는 것 = 찍히는 것 유지)
      const digital = zoomRange(null)
      rangeRef.current = digital
      setRange(digital)
      const dz = clampZoom(z, digital)
      zoomRef.current = dz
      setZoomState(dz)
    })
  }, [track])

  useEffect(() => {
    if (!live) return undefined
    const t = track()
    const r = zoomRange(t)
    rangeRef.current = r
    setRange(r)
    apply(1)
    return () => {
      // 나갈 때 카메라 자체 줌을 1배로 (같은 카메라를 다음 화면에서 이어 쓴다)
      if (r.kind === 'hardware') t?.applyConstraints({ advanced: [{ zoom: r.min }] }).catch(() => {})
      rangeRef.current = null
    }
  }, [live, track, apply])

  const distance = (touches) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY)

  // 두 손가락으로 벌리고 오므리기 (미리보기 위에서)
  const pinchHandlers = {
    onTouchStart: (e) => {
      if (e.touches.length === 2) pinchRef.current = { zoom: zoomRef.current, distance: distance(e.touches) }
    },
    onTouchMove: (e) => {
      if (e.touches.length !== 2 || !pinchRef.current || !rangeRef.current) return
      apply(pinchZoom(pinchRef.current.zoom, pinchRef.current.distance, distance(e.touches), rangeRef.current))
    },
    onTouchEnd: (e) => {
      if (e.touches.length < 2) pinchRef.current = null
    },
  }

  return {
    zoom,
    range,
    setZoom: apply,
    // 화면 확대 줌일 때만 미리보기를 키우고 찍을 때 자른다 (카메라 자체 줌은 영상이 이미 확대되어 있음)
    digitalZoom: range?.kind === 'digital' ? zoom : 1,
    pinchHandlers,
  }
}
