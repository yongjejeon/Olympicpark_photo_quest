import { useLocation } from 'react-router-dom'
import HoyaPlaceholder from './game/HoyaPlaceholder.jsx'

// 가로로 쓸 수 있는 화면: 미션 카메라 (원본 사진이 대부분 가로라서, #58)
const LANDSCAPE_PATHS = ['/game/shoot']

/**
 * 휴대폰을 옆으로 돌리면 앱 위를 덮는 "세로로 돌려 주세요" 화면 (#58).
 * 안드로이드는 START·탐험 시작에서 세로로 고정되므로 보통 안 보인다. 아이폰처럼 고정이 안 되는 곳에서 보인다.
 * 보이는 조건은 CSS(phone-landscape: 손가락 기기 + 가로 + 높이 500px 이하)라서 PC 브라우저에는 나오지 않는다.
 */
export default function RotateNotice() {
  const { pathname } = useLocation()
  if (LANDSCAPE_PATHS.includes(pathname)) return null
  return (
    <div
      role="status"
      className="fixed inset-0 z-[1000] hidden items-center justify-center gap-8 bg-cream px-8 text-ink phone-landscape:flex"
    >
      <HoyaPlaceholder scale={0.85} />
      <div className="max-w-[360px]">
        {/* 옆으로 누운 휴대폰이 세로로 일어서는 그림 */}
        <span aria-hidden="true" className="mb-4 block h-[52px] w-[30px] rounded-[7px] border-[3px] border-line bg-mint motion-safe:animate-stand-up" />
        <p className="font-jua text-[28px] leading-tight">휴대폰을 세로로 돌려 주세요</p>
        <p className="mt-2 text-sm leading-6 text-moss">사진을 찍을 때만 가로로 돌려서 찍을 수 있어요.</p>
      </div>
    </div>
  )
}
