import { useLayoutEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { MISSION_REWARD } from '../../lib/coins.js'
import GameModal from '../game/GameModal.jsx'
import Icon from '../game/Icon.jsx'

const SCENE_PREVIEW_MS = 600

const stops = [
  { path: '/', name: '홈',
    message: '안녕, 난 호야야!\n‘다음으로’를 눌러 먼저 둘러보자.\n안내가 끝나면 홈의 ‘탐험 시작’을 눌러 옛 사진 속 올림픽공원 명소를 찾아봐.' },
  { path: '/game', name: '미션',
    message: '‘힌트 보기’로 장소를 찾아 ‘촬영하러 가기’에서 같은 구도로 찍어 봐.\n성공하면 사진일기에 자동 저장돼.\n다른 탐험가와 나누고 싶을 때만 시민 기록에 올려.' },
  { path: '/decorate', name: '꾸미기',
    message: '상점에서 산 옷과 장식이 여기에 모여.\n옷은 눌러 입히고, 장식은 원하는 곳에 끌어 놓은 뒤 ‘저장’을 눌러.' },
  { path: '/shop', name: '상점',
    message: `사진 미션마다 처음 성공하면 ${MISSION_REWARD}코인을 받아.\n옷이나 공원 장식, 계절 배경을 누르면 미리 보고 살 수 있어.` },
  { path: '/me', name: '마이페이지',
    message: '여기엔 찾은 장소 수와 최고 점수가 나와.\n‘탐험 달력’에서 날짜를 누르면 그날 찍은 사진을 볼 수 있어.\n‘사진일기’ 탭에는 같은 장소의 사진이 모여.' },
]

export default function ParkTutorial({ onFinish, onClose }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [bubbleLocationKey, setBubbleLocationKey] = useState(null)
  const index = stops.findIndex((stop) => stop.path === location.pathname)
  const stop = stops[index]
  const next = stops[index + 1]

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    const timer = window.setTimeout(() => setBubbleLocationKey(location.key), SCENE_PREVIEW_MS)
    return () => window.clearTimeout(timer)
  }, [location.key])

  function visit(destination) {
    navigate(destination.path, { replace: true, state: location.state })
  }

  if (bubbleLocationKey !== location.key) return null
  return (
    <GameModal label="호야의 탐험 가이드" descriptionId="park-guide-description" position="top" backdropClassName="park-guide-backdrop"
      dismissOnBackdrop={false} onClose={onClose} className="relative ml-12 bg-white! p-3!">
      <Icon name="hoyaFace" size={41} className="absolute -left-[49px] top-1" />
      <span aria-hidden="true" className="absolute -left-[6px] top-4 size-2.5 rotate-45 border-b-2 border-l-2 border-line bg-white" />
      <div id="park-guide-description">
        <div className="flex items-center gap-2">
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
        <button type="button" onClick={next ? () => visit(next) : onFinish}
          className="inline-flex min-h-11 items-center gap-1 whitespace-nowrap rounded-game border-2 border-line bg-cta px-2.5 font-jua text-base shadow-card active:translate-y-0.5 active:shadow-none min-[380px]:px-4 min-[380px]:text-lg">
          {next ? '다음으로' : '가이드 마치기'}<Icon name="arrow" size={16} />
        </button>
      </div>
    </GameModal>
  )
}
