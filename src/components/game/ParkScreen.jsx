import bgPark from '../../assets/images/bg-park.jpg'

/**
 * 공원 배경이 깔린 화면 틀 (Figma '올림픽공원 / 필드', 390 × 844).
 * 모든 게임 화면의 바탕. 아래는 탭바 높이만큼 비워 둔다.
 */
export default function ParkScreen({ className = '', children }) {
  return (
    <div
      className={`relative min-h-dvh bg-cover bg-center px-[13px] [--park-bottom:104px] pb-(--park-bottom) pt-[18px] text-ink ${className}`}
      style={{ backgroundImage: `url(${bgPark})` }}
    >
      {children}
    </div>
  )
}
