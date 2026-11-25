/**
 * 힌트 열기·접기 버튼 (Figma '단서 열기', 94 × 33).
 * @param {{ open?: boolean, onClick?: () => void, controls?: string }} props  controls: 열고 닫는 힌트 영역의 id
 */
export default function HintToggle({ open = false, onClick, controls }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-controls={controls}
      className="inline-flex h-[33px] items-center rounded-[15px] border-2 border-line bg-mint px-3 font-jua text-[16px] leading-none text-forest shadow-game transition-[transform,box-shadow] duration-75 active:translate-y-[3px] active:shadow-none"
    >
      {open ? '힌트 접기' : '힌트 열기'}
    </button>
  )
}
