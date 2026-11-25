import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import coinIcon from '../../assets/icons/coin.svg'
import { prefersReducedMotion } from '../../lib/useCountUp.js'

const COUNT = 8           // 날아가는 코인 수
const FLIGHT_MS = 750     // 한 개가 날아가는 시간
const STAGGER_MS = 70     // 코인 사이 간격
const START_DELAY_MS = 450

/**
 * 코인이 from 위치에서 화면 위 코인 칩([data-coin-target])으로 날아 들어가는 애니메이션.
 * 첫 코인이 칩에 닿으면 onArrive()를 한 번 부른다 → 그때 코인을 실제로 넣으면 칩 숫자가 올라간다.
 * 동작 줄이기를 켰거나 위치를 못 찾으면 날지 않고 바로 onArrive().
 * @param {{ fromRef: React.RefObject<HTMLElement>, onArrive: () => void }} props
 */
export default function CoinFlight({ fromRef, onArrive }) {
  const layerRef = useRef(null)
  const arriveRef = useRef(onArrive)
  arriveRef.current = onArrive
  const leaveTimerRef = useRef(null)

  useEffect(() => {
    // 개발 모드(StrictMode)는 효과를 '정리 → 다시 실행'한다. 그 '가짜 정리'에서 코인이 미리 들어가지 않게 취소한다
    clearTimeout(leaveTimerRef.current)
    let arrived = false
    const arrive = () => { if (!arrived) { arrived = true; arriveRef.current() } }
    const animations = []

    const timer = setTimeout(() => {
      const from = fromRef.current?.getBoundingClientRect()
      const to = document.querySelector('[data-coin-target]')?.getBoundingClientRect()
      const layer = layerRef.current
      if (!from || !to || !layer || prefersReducedMotion() || typeof layer.animate !== 'function') { arrive(); return }

      const sx = from.left + from.width / 2
      const sy = from.top + from.height / 2
      const tx = to.left + to.width / 2
      const ty = to.top + to.height / 2
      for (let i = 0; i < COUNT; i += 1) {
        const coin = document.createElement('img')
        coin.src = coinIcon
        coin.alt = ''
        coin.className = 'pointer-events-none fixed left-0 top-0 h-7 w-7 opacity-0'
        layer.appendChild(coin)
        // 조금씩 흩어졌다가 위로 휘어 칩으로 들어간다
        const spreadX = (Math.random() - 0.5) * 70
        const spreadY = (Math.random() - 0.5) * 40
        const midX = (sx + tx) / 2 + spreadX - 30
        const midY = Math.max(20, ty + 40 + Math.random() * 60)   // 칩보다 조금 아래에서 휘어 들어간다 (화면 밖으로 안 나가게)
        const animation = coin.animate(
          [
            { transform: `translate(${sx - 14}px, ${sy - 14}px) scale(0.6)`, opacity: 0 },
            { transform: `translate(${sx - 14 + spreadX}px, ${sy - 14 + spreadY}px) scale(1.15)`, opacity: 1, offset: 0.2 },
            { transform: `translate(${midX - 14}px, ${midY - 14}px) scale(1)`, opacity: 1, offset: 0.6 },
            { transform: `translate(${tx - 14}px, ${ty - 14}px) scale(0.55)`, opacity: 0.9 },
          ],
          // fill 'both': 출발을 기다리는 동안에도 첫 모습(투명)을 유지한다 (안 그러면 화면 구석에 보임)
          { duration: FLIGHT_MS, delay: i * STAGGER_MS, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' },
        )
        animations.push(animation)
        animation.onfinish = () => { coin.remove(); arrive() }
      }
    }, START_DELAY_MS)

    return () => {
      clearTimeout(timer)
      animations.forEach((a) => a.cancel())
      layerRef.current?.replaceChildren()
      // 날아가는 도중 화면을 떠나도 코인은 들어가게 한다 (진짜로 떠날 때만: 다시 실행되면 위에서 취소됨)
      leaveTimerRef.current = setTimeout(arrive, 0)
    }
  }, [fromRef])

  return createPortal(<div ref={layerRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[60]" />, document.body)
}
