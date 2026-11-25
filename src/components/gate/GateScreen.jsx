import bgPark from '../../assets/images/bg-park.jpg'

/** 공원 배경 화면 틀 (시작·동의 화면). 탭바가 없는 화면이라 ParkScreen 대신 쓴다 */
export default function GateScreen({ className = '', children }) {
  return (
    <div
      className={`mx-auto flex min-h-dvh max-w-md flex-col bg-cover bg-center px-[13px] pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))] text-ink ${className}`}
      style={{ backgroundImage: `url(${bgPark})` }}
    >
      {children}
    </div>
  )
}
