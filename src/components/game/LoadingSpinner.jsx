import Icon from './Icon.jsx'

/**
 * 돌아가는 로딩 표시 + 안내 문구 (#56). 판정 중 화면(JudgingOverlay)과 같은 초록 고리, 가운데 호야 얼굴.
 * '동작 줄이기' 설정이면 고리가 돌지 않는다.
 * @param {{ children: React.ReactNode, className?: string }} props  children: 안내 문구
 */
export default function LoadingSpinner({ children, className = '' }) {
  return (
    <div role="status" className={`flex flex-col items-center gap-2 py-4 text-center ${className}`}>
      <div className="relative flex h-16 w-16 items-center justify-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full motion-safe:animate-spin [animation-duration:1.2s]" aria-hidden="true">
          <circle cx="50" cy="50" r="42" fill="none" className="stroke-mint" strokeWidth="10" />
          <circle cx="50" cy="50" r="42" fill="none" className="stroke-cta" strokeWidth="10" strokeLinecap="round" strokeDasharray="70 200" />
        </svg>
        <Icon name="hoyaFace" size={30} />
      </div>
      <p className="font-jua text-[16px] text-forest">{children}</p>
    </div>
  )
}
