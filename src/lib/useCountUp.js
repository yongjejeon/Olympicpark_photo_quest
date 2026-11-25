import { useEffect, useRef, useState } from 'react'

/** 동작 줄이기를 켠 사용자인가 (애니메이션 생략) */
export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/**
 * 숫자가 바뀌면 이전 값에서 새 값까지 부드럽게 올라가거나 내려간다 (코인 칩).
 * 처음 값은 바로 보여준다. bumped: 바뀌는 동안 true (칩을 살짝 튀게).
 * @returns {{ value: number, bumped: boolean }}
 */
export function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(target)
  const [bumped, setBumped] = useState(false)
  const fromRef = useRef(target)

  useEffect(() => {
    const from = fromRef.current
    fromRef.current = target
    if (from === target) return undefined
    if (prefersReducedMotion()) { setValue(target); return undefined }

    let frame
    const start = performance.now()
    setBumped(true)
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - (1 - t) ** 3   // 처음엔 빠르게, 끝에서 천천히
      setValue(Math.round(from + (target - from) * eased))
      if (t < 1) frame = requestAnimationFrame(step)
      else setBumped(false)
    }
    frame = requestAnimationFrame(step)
    return () => { cancelAnimationFrame(frame); setBumped(false) }
  }, [target, duration])

  return { value, bumped }
}
