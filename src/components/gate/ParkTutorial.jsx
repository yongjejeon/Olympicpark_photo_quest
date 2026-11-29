import { useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import GameModal from '../game/GameModal.jsx'
import GamePanel from '../game/GamePanel.jsx'
import Icon from '../game/Icon.jsx'

const SCENE_PREVIEW_MS = 600
const LETTER_DELAY_MS = 30
const bubbleStyle = 'relative ml-12 bg-white! p-3! [@media(max-height:38rem)]:p-2!'
const sentenceStyle = 'mt-1 text-sm leading-[1.55] text-ink'

const stops = [
  { path: '/', name: '홈', action: '탐험 시작',
    sentences: ['안녕, 난 호야야!', '먼저 아래 ‘탐험 시작’ 버튼을 눌러보자.'] },
  { path: '/game', name: '미션', action: '촬영하러 가기', highlight: false,
    sentences: ['탐험 시작을 눌러서 들어온 화면이야.', '사진 속 장소를 찾아 ‘촬영하러 가기’를 누르고 같은 구도로 찍어 봐.',
      '장소를 찾기 어려우면 ‘힌트 보기’를 눌러 봐.', '성공하면 탐험 코인을 받아.'] },
  { path: '/shop', name: '상점',
    sentences: ['사진 미션에서 받은 탐험 코인으로 상점에서 아이템을 구매할 수 있어.', '옷이나 공원 장식, 계절 배경을 살 수 있어.'] },
  { path: '/decorate', name: '꾸미기',
    sentences: ['상점에서 산 옷과 공원 장식은 여기서 확인할 수 있어.', '공원 장식은 자유롭게 화면에 배치할 수 있고, 옷은 나에게 입힐 수 있어.'] },
  { path: '/diary', name: '사진일기',
    sentences: ['내 미션 수행 기록을 확인할 수 있는 곳이야.', '각 장소마다 내가 찍은 사진과 다른 사람들이 공유한 사진도 확인할 수 있어.'] },
]

function GuideSentence({ sentence }) {
  return (
    <p className={sentenceStyle}>
      <span className="sr-only" aria-live="polite" aria-atomic="true">{sentence}</span>
      <span key={sentence} className="park-guide-sentence" aria-hidden="true">
        {Array.from(sentence, (letter, i) => (
          <span key={i} style={{ animationDelay: `${i * LETTER_DELAY_MS}ms` }}>{letter}</span>
        ))}
      </span>
    </p>
  )
}

// 실제 화면은 읽기 전용으로 두고, 안내 중인 버튼 자리에서 가이드의 다음 단계로 이동한다.
function GuideTarget({ action, highlight, onAdvance }) {
  const frameRef = useRef(null)
  useLayoutEffect(() => {
    const selector = highlight ? '[data-tour-target]' : '[data-tour-action]'
    const target = document.querySelector(`[data-park-tour] ${selector}`)
    if (!target) return
    const frame = frameRef.current
    const tabBar = !highlight ? document.querySelector('[data-park-tour] nav') : null
    function align() {
      const { top, bottom, left, width } = target.getBoundingClientRect()
      const visibleBottom = tabBar ? Math.min(bottom, tabBar.getBoundingClientRect().top) : bottom
      Object.assign(frame.style, {
        top: `${top}px`, left: `${left}px`, width: `${width}px`, height: `${Math.max(0, visibleBottom - top)}px`,
        borderRadius: getComputedStyle(target).borderRadius,
      })
    }
    align()
    const observer = new ResizeObserver(align)
    observer.observe(target)
    observer.observe(frame.parentElement)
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
  const [visiblePath, setVisiblePath] = useState(null)
  const index = stops.findIndex((stop) => stop.path === location.pathname)
  const stop = stops[index]
  const next = stops[index + 1]

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    const timer = window.setTimeout(() => setVisiblePath(location.pathname), SCENE_PREVIEW_MS)
    return () => window.clearTimeout(timer)
  }, [location.pathname])

  function visit(destination, guideSentence = 0) {
    navigate(destination.path, { replace: true, state: { ...location.state, guideSentence } })
  }

  if (!stop) return <Navigate to={location.pathname === '/me' ? '/diary' : '/'} replace state={location.state} />
  const savedSentence = location.state?.guideSentence
  const sentenceIndex = Number.isInteger(savedSentence) && stop.sentences[savedSentence] ? savedSentence : 0
  const lastSentence = sentenceIndex === stop.sentences.length - 1
  const nextScreen = next ? () => visit(next) : onFinish
  const visible = visiblePath === location.pathname
  const highlight = stop.highlight !== false

  function previous() {
    if (sentenceIndex > 0) visit(stop, sentenceIndex - 1)
    else {
      const previousStop = stops[index - 1]
      visit(previousStop, previousStop.sentences.length - 1)
    }
  }

  const speaker = (
    <div className="flex items-center gap-2">
      <Icon name="hoyaFace" size={41} className="park-guide-avatar absolute -left-[49px] top-1" />
      <span className="font-jua text-lg leading-6 text-forest">호야</span>
      <span className="ml-auto text-xs font-bold text-moss">{stop.name}</span>
      <span className="rounded-full bg-mint px-2 py-0.5 font-num text-xs font-extrabold text-forest">{index + 1} / {stops.length}</span>
    </div>
  )

  return (
    <GameModal label="호야의 탐험 가이드" descriptionId="park-guide-description" position="top"
      backdropClassName={highlight ? 'park-guide-backdrop' : 'park-guide-backdrop park-guide-dim'}
      visible={visible} dismissOnBackdrop={false} onClose={onClose} className={bubbleStyle}
      overlay={<>
        <GamePanel aria-hidden="true" className={`${bubbleStyle} invisible pointer-events-none`}>
          {speaker}
          <div className={`grid ${sentenceStyle}`}>
            {stop.sentences.map((line) => <span key={line} className="[grid-area:1/1]">{line}</span>)}
          </div>
          <div className="mt-2 min-h-11" />
        </GamePanel>
        {visible && <GuideTarget key={stop.path} action={stop.action} highlight={highlight} onAdvance={nextScreen} />}
      </>}>
      <span aria-hidden="true" className="park-guide-tail absolute -left-[6px] top-4 size-2.5 rotate-45 border-b-2 border-l-2 border-line bg-white" />
      <div id="park-guide-description">
        {speaker}
        <GuideSentence sentence={stop.sentences[sentenceIndex]} />
      </div>
      <div className="mt-2 flex items-center justify-end gap-1">
        {onClose && <button type="button" onClick={onClose} className="min-h-11 px-1 text-sm font-bold text-moss">닫기</button>}
        <span className="mr-auto flex items-center gap-1">
          <span className="sr-only">{sentenceIndex + 1}번째 문장, 전체 {stop.sentences.length}문장</span>
          {stop.sentences.map((line, i) => (
            <span key={line} aria-hidden="true" className={`h-1.5 rounded-full ${i === sentenceIndex ? 'w-3 bg-forest' : 'w-1.5 bg-divider'}`} />
          ))}
        </span>
        {(index > 0 || sentenceIndex > 0) && (
          <button type="button" onClick={previous} className="min-h-11 min-w-11 shrink-0 whitespace-nowrap rounded-game font-jua text-base text-forest">
            이전
          </button>
        )}
        <button type="button" onClick={lastSentence ? nextScreen : () => visit(stop, sentenceIndex + 1)}
          className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-game border-2 border-line bg-cta px-2.5 font-jua text-base shadow-card active:translate-y-0.5 active:shadow-none min-[380px]:px-4 min-[380px]:text-lg">
          {lastSentence && !next ? '가이드 마치기' : '다음으로'}<Icon name="arrow" size={16} />
        </button>
      </div>
    </GameModal>
  )
}
