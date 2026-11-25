import PillButton from './PillButton.jsx'

/**
 * 힌트 열기·접기 버튼 (Figma '단서 열기', 94 × 33).
 * @param {{ open?: boolean, onClick?: () => void, controls?: string }} props  controls: 열고 닫는 힌트 영역의 id
 */
export default function HintToggle({ open = false, onClick, controls }) {
  return (
    <PillButton onClick={onClick} aria-expanded={open} aria-controls={controls}>
      {open ? '힌트 접기' : '힌트 열기'}
    </PillButton>
  )
}
