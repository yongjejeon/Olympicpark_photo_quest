import { useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import GameModal from '../game/GameModal.jsx'
import Icon from '../game/Icon.jsx'

const SCENE_PREVIEW_MS = 600

const stops = [
  { path: '/', name: '홈', action: '탐험 시작',
    message: '안녕, 난 호야야!\n먼저 아래 ‘탐험 시작’ 버튼을 눌러보자.' },
  { path: '/game', name: '미션', action: '촬영하러 가기', highlight: false,
    message: '아래 화면에 나오는 장소를 찾고 ‘촬영하러 가기’ 버튼을 눌러 같은 구도로 찍어 봐.\n‘힌트 보기’를 눌러서 장소를 찾는 데 도움을 받을 수도 있어.\n성공하면 보상으로 탐험 코인을 받아.' },
  { path: '/shop', name: '상점',
    message: '사진 미션에서 받은 탐험 코인으로 상점에서 아이템을 구매할 수 있어.\n옷이나 공원 장식, 계절 배경을 살 수 있어.' },
  { path: '/decorate', name: '꾸미기',
    message: '상점에서 산 옷과 공원 장식은 여기서 확인할 수 있어.\n공원 장식은 자유롭게 화면에 배치할 수 있고, 옷은 나에게 입힐 수 있어.' },
  { path: '/diary', name: '사진일기',
    message: '내 미션 수행 기록을 확인할 수 있는 곳이야.\n각 장소마다 내가 찍은 사진과 다른 사람들이 공유한 사진도 확인할 수 있어.' },
]

// 실제 화면은 읽기 전용으로 두고, 안내 중인 버튼 자리에서 가이드의 다음 단계로 이동한다.
function GuideTarget({ action, highlight, onAdvance }) {
  const frameRef = useRef(null)
  useLayoutEffect(() => {
    const selector = highlight ? '[data-tour-target]' : '[data-tour-action]'
    const target = document.querySelector(`[data-park-tour] ${selector}`)
    if (!target) return
    const frame = frameRef.current
    function align() {
      const { top, left, width, height } = target.getBoundingClientRect()
      Object.assign(frame.style, {
        top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${height}px`,
        borderRadius: getComputedStyle(target).borderRadius,
      })
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(target)
    window.addEventListener('resize', align)
    window.addEventListener('scroll', align, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', align)
      window.removeEventListener('scroll', align, true)
    }
  }, [highlight])
  const className = highlight ? 'park-tour-frame park-tour-highlight' : 'park-tour-frame'
  return action
    ? <button ref={frameRef} className={className} type="button" aria-label={action} onClick={onAdvance} />
    : <div ref={frameRef} className={`${className} pointer-events-none`} aria-hidden="true" />
}

export default function ParkTutorial({ onFinish, onClose }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [bubbleLocationKey, setBubbleLocationKey] = useState(null)
  const index = stops.findIndex((stop) => stop.path === location.pathname)
  const stop = stops[index]
  const next = stops[index + 1]

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    const shoot = document.querySelector('[data-park-tour] [data-tour-action="shoot"]')
    const showShootButton = () => shoot?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    showShootButton()
    if (shoot) window.addEventListener('resize', showShootButton)
    const timer = window.setTimeout(() => setBubbleLocationKey(location.key), SCENE_PREVIEW_MS)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', showShootButton)
    }
  }, [location.key])

  function visit(destination) {
    navigate(destination.path, { replace: true, state: location.state })
  }

  if (!stop) return <Navigate to={location.pathname === '/me' ? '/diary' : '/'} replace state={location.state} />
  const advance = next ? () => visit(next) : onFinish
  const visible = bubbleLocationKey === location.key
  const highlight = stop.highlight !== false
  return (
    <GameModal label="호야의 탐험 가이드" descriptionId="park-guide-description" position="top"
      backdropClassName={`park-guide-backdrop ${highlight ? '' : 'bg-[#15181b]/25'}`}
      visible={visible} overlay={visible && <GuideTarget key={stop.path} action={stop.action} highlight={highlight} onAdvance={advance} />}
      dismissOnBackdrop={false} onClose={onClose} className="relative ml-12 bg-white! p-3!">
      <span aria-hidden="true" className="park-guide-tail absolute -left-[6px] top-4 size-2.5 rotate-45 border-b-2 border-l-2 border-line bg-white" />
      <div id="park-guide-description">
        <div className="flex items-center gap-2">
          <Icon name="hoyaFace" size={41} className="park-guide-avatar absolute -left-[49px] top-1" />
          <span className="font-jua text-lg leading-6 text-forest">호야</span>
          <span className="ml-auto text-xs font-bold text-moss">{stop.name}</span>
          <span className="rounded-full bg-mint px-2 py-0.5 font-num text-xs font-extrabold text-forest">{index + 1} / {stops.length}</span>
        </div>
        <p className="mt-1 whitespace-pre-line text-sm leading-[1.55] text-ink">{stop.message}</p>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1">
        {onClose && <button type="button" onClick={onClose} className="mr-auto min-h-11 px-1 text-sm font-bold text-moss">닫기</button>}
        {index > 0 && (
          <button type="button" onClick={() => visit(stops[index - 1])} className="min-h-11 min-w-11 shrink-0 whitespace-nowrap rounded-game font-jua text-base text-forest">
            이전
          </button>
        )}
        <button type="button" onClick={advance}
          className={`inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-game border-2 border-line px-2.5 font-jua text-base shadow-card active:translate-y-0.5 active:shadow-none min-[380px]:px-4 min-[380px]:text-lg ${stop.action && highlight ? 'bg-mint' : 'bg-cta'}`}>
          {next ? '다음으로' : '가이드 마치기'}<Icon name="arrow" size={16} />
        </button>
      </div>
    </GameModal>
  )
}
