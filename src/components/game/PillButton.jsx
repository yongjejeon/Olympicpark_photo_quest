/**
 * 작은 알약 버튼 (Figma '단서 열기'와 같은 모양, 높이 33). 힌트 열기, 다른 사진 등.
 * 나머지 props(onClick, disabled, aria-…)는 그대로 전달된다.
 */
export default function PillButton({ className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`inline-flex h-[33px] items-center rounded-[15px] border-2 border-line bg-mint px-3 font-jua text-[16px] leading-none text-forest shadow-game transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none disabled:pointer-events-none disabled:opacity-50 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
