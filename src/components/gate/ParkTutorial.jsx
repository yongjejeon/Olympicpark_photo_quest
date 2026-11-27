import { useLayoutEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import GameModal from '../game/GameModal.jsx'
import Icon from '../game/Icon.jsx'

const stops = [
  { path: '/', name: '홈', position: 'top',
    message: '안녕, 난 호야야! ‘탐험 시작’을 누르고 나랑 올림픽공원의 옛 사진 속 장소를 찾으러 가자.' },
  { path: '/game', name: '미션', position: 'bottom',
    message: '사진 속 장소를 찾아 같은 구도로 찍어 봐. 길이 헷갈리면 ‘힌트 보기’에서 지도를 열어 봐!' },
  { path: '/decorate', name: '꾸미기', position: 'top',
    message: '내 옷을 고르고 장식을 끌어다 놓아 봐. 다 꾸몄으면 위에서 ‘저장’을 눌러!' },
  { path: '/shop', name: '상점', position: 'top',
    message: '미션에서 모은 코인으로 내 옷과 공원 장식, 계절 배경을 살 수 있어!' },
  { path: '/me', name: '마이페이지', position: 'bottom',
    message: '우리가 찾은 장소와 찍은 사진이 모이는 곳이야. 달력에서 날짜를 골라 그날의 기록을 꺼내 봐!' },
]

export default function ParkTutorial({ onFinish, onClose }) {
  const location = useLocation()
  const navigate = useNavigate()
  const index = stops.findIndex((stop) => stop.path === location.pathname)
  const stop = stops[index]
  const next = stops[index + 1]

  useLayoutEffect(() => { window.scrollTo(0, 0) }, [location.pathname])

  function visit(destination) {
    navigate(destination.path, { replace: true, state: location.state })
  }

  return (
    <GameModal label="호야의 탐험 가이드" position={stop.position} dimBackground={false}
      dismissOnBackdrop={false} onClose={onClose} className="relative ml-12 bg-white! p-3!">
      <Icon name="hoyaFace" size={41} className="absolute -left-[49px] top-1" />
      <span aria-hidden="true" className="absolute -left-[6px] top-4 size-2.5 rotate-45 border-b-2 border-l-2 border-line bg-white" />
      <div aria-live="polite" aria-atomic="true">
        <div className="flex items-center gap-2">
          <span className="font-jua text-lg leading-6 text-forest">호야</span>
          <span className="ml-auto text-xs font-bold text-moss">{stop.name}</span>
          <span className="rounded-full bg-mint px-2 py-0.5 font-num text-xs font-extrabold text-forest">{index + 1} / {stops.length}</span>
        </div>
        <p key={stop.path} className="mt-1 text-sm leading-[1.55] text-ink motion-safe:animate-rise-in">{stop.message}</p>
      </div>
      <div className="mt-2 flex items-center justify-end gap-1">
        {onClose && <button type="button" onClick={onClose} className="mr-auto min-h-11 px-1 text-sm font-bold text-moss">닫기</button>}
        {index > 0 && (
          <button type="button" onClick={() => visit(stops[index - 1])} className="min-h-11 min-w-11 shrink-0 whitespace-nowrap rounded-game font-jua text-base text-forest">
            이전
          </button>
        )}
        <button type="button" onClick={next ? () => visit(next) : onFinish}
          className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-game border-2 border-line bg-cta px-2.5 font-jua text-base shadow-card active:translate-y-0.5 active:shadow-none min-[380px]:px-4 min-[380px]:text-lg">
          {next ? `${next.name} 보기` : '가이드 마치기'}<Icon name="arrow" size={16} />
        </button>
      </div>
    </GameModal>
  )
}
