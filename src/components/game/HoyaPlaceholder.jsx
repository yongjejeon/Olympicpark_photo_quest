// 마스코트 호야 자리 표시 (2026-11-25 결정: 최종 그림을 받기 전까지 그림 없이 자리만 잡는다).
// 크기는 Figma 시안에서 호야가 차지하는 크기 (docs/ui-figma.md 7장).
// 그림을 받으면 이 부품 안에서 <img src={hoya…}>로 바꾸면 쓰는 쪽은 고칠 필요가 없다.
const POSES = {
  default: { width: 168, height: 195, label: '호야' },   // 기본 포즈: 게임 홈, 꾸미기, 마이페이지
  happy: { width: 88, height: 99, label: '신남' },       // 미션 성공
  sad: { width: 88, height: 99, label: '아쉬움' },       // 미션 실패, 오류
  curious: { width: 88, height: 99, label: '갸웃' },     // 미션 제시
  shooting: { width: 58, height: 78, label: '찰칵' },    // 사진 미션, 판정 중
  face: { width: 34, height: 34, label: '' },            // 탐험가 칩, 탭바
}

/**
 * @param {{ pose?: keyof typeof POSES, size?: number, className?: string }} props
 *   size: 얼굴(face)처럼 정사각형일 때 크기를 바꾼다
 */
export default function HoyaPlaceholder({ pose = 'default', size, className = '' }) {
  const p = POSES[pose] ?? POSES.default
  const width = size ?? p.width
  const height = size ?? p.height
  const round = pose === 'face' ? 'rounded-full' : 'rounded-[28%]'

  return (
    <div
      aria-hidden="true"
      style={{ width, height }}
      className={`flex shrink-0 items-center justify-center border-2 border-dashed border-[#f29a4a] bg-[#fff3e0]/85 ${round} ${className}`}
    >
      {p.label && <span className="font-jua text-xs text-[#c9772f]">{p.label}</span>}
    </div>
  )
}
